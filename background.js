// 页面导出 PDF - Service Worker
// 流程:
//   整页:  chrome.debugger 附加 -> Page.getLayoutMetrics 取页面尺寸 -> Page.printToPDF(单页长图)
//   元素:  注入选择器 -> 用户点击 -> 隔离该元素(隐藏其他节点) -> Page.printToPDF(元素尺寸) -> 还原

const DEBUGGER_VERSION = '1.3';
// Chrome 打印纸张上限为 200 英寸 = 200 * 96 CSS px
const MAX_PAPER_PX = 200 * 96;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'start') {
    // 先回 ack, 让 popup 可以立即关闭; 真正的工作异步进行
    sendResponse({ ok: true });
    handleStart(msg.mode);
    return false;
  }

  if (msg?.type === 'element-picked') {
    if (sender.tab) exportTab(sender.tab, 'element', { width: msg.width, height: msg.height });
    return false;
  }

  if (msg?.type === 'element-cancelled') {
    clearBadge();
    return false;
  }

  return false;
});

async function handleStart(mode) {
  const tab = await getActiveTab();
  if (!tab?.id) {
    setBadge('×', '#d93025', '没有找到当前标签页');
    return;
  }
  if (!/^(https?|file):/.test(tab.url || '')) {
    setBadge('×', '#d93025', '此页面不支持导出（仅支持 http / https / file 页面）');
    return;
  }

  if (mode === 'fullpage') {
    await exportTab(tab, 'fullpage');
    return;
  }

  // 页面元素: 注入选择器, 结果通过 element-picked / element-cancelled 消息返回
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: startElementPicker,
    });
    setBadge('选', '#f9ab00', '请在页面上点击要导出的元素（Esc 取消）');
  } catch (e) {
    setBadge('×', '#d93025', `无法在此页面选择元素：${e.message}`);
  }
}

async function exportTab(tab, mode, size) {
  setBadge('…', '#5f6368', '正在生成 PDF');
  try {
    const { data, truncated } = await printToPdf(tab.id, mode, size);
    const filename = makeFilename(tab.title, mode);
    await saveBase64Pdf(data, filename);
    if (truncated) {
      setBadge('!', '#f9ab00', 'PDF 已保存，但页面超过 Chrome 200 英寸上限，底部内容已截断');
    } else {
      setBadge('✓', '#188038', 'PDF 已保存');
    }
  } catch (e) {
    console.error('[pdf-export]', e);
    setBadge('×', '#d93025', `导出失败：${e.message}`);
  }
}

// ---------- 打印 ----------

async function printToPdf(tabId, mode, size) {
  const target = { tabId };
  await chrome.debugger.attach(target, DEBUGGER_VERSION);

  try {
    await send(target, 'Page.enable');

    let width;
    let height;

    if (mode === 'element') {
      await chrome.scripting.executeScript({
        target,
        func: isolateTarget,
        args: [Math.ceil(size.width), Math.ceil(size.height)],
      });
      width = size.width;
      height = size.height;
    } else {
      const metrics = await send(target, 'Page.getLayoutMetrics');
      const s = metrics.cssContentSize || metrics.contentSize;
      width = s.width;
      height = s.height;
    }

    const truncated = Math.ceil(height) > MAX_PAPER_PX;
    width = Math.min(Math.ceil(width), MAX_PAPER_PX);
    height = Math.min(Math.ceil(height), MAX_PAPER_PX);

    const { data } = await send(target, 'Page.printToPDF', {
      landscape: false,
      displayHeaderFooter: false,
      printBackground: true,
      preferCSSPageSize: false,
      scale: 1,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
      paperWidth: width / 96,
      paperHeight: height / 96,
    });

    return { data, truncated };
  } finally {
    if (mode === 'element') {
      await chrome.scripting
        .executeScript({ target, func: restoreTarget })
        .catch(() => {});
    }
    await chrome.debugger.detach(target).catch(() => {});
  }
}

function send(target, method, params = {}) {
  return chrome.debugger.sendCommand(target, method, params);
}

// ---------- 保存 ----------

let offscreenCreating = null;

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
  });
  if (contexts.length) return;

  if (!offscreenCreating) {
    offscreenCreating = chrome.offscreen
      .createDocument({
        url: 'offscreen.html',
        reasons: ['BLOBS'],
        justification: '为生成的 PDF 创建 blob URL 以便下载',
      })
      .finally(() => {
        offscreenCreating = null;
      });
  }
  await offscreenCreating;
}

async function saveBase64Pdf(base64, filename) {
  await ensureOffscreen();
  const res = await chrome.runtime.sendMessage({ type: 'make-blob-url', base64 });
  if (!res?.url) throw new Error('生成下载地址失败');
  await chrome.downloads.download({ url: res.url, filename, saveAs: false });
}

function makeFilename(title, mode) {
  const safe =
    (title || 'page')
      .replace(/[\\/:*?"<>|\r\n]+/g, '_')
      .trim()
      .slice(0, 80) || 'page';
  const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `${safe}_${mode === 'fullpage' ? '整页' : '元素'}_${ts}.pdf`;
}

// ---------- 工具 ----------

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

function setBadge(text, color, title) {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
  chrome.action.setTitle({ title: title || 'web to PDF for free' });
}

function clearBadge() {
  chrome.action.setBadgeText({ text: '' });
  chrome.action.setTitle({ title: 'web to PDF for free' });
}

// ---------- 以下函数通过 chrome.scripting 注入页面, 必须自包含 ----------

// 1. 元素选择器: 悬停高亮, 点击选中, Esc 取消
function startElementPicker() {
  if (window.__pdfPickerActive) return;
  window.__pdfPickerActive = true;

  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;pointer-events:none;z-index:2147483647;' +
    'border:2px solid #1a73e8;background:rgba(26,115,232,.15);' +
    'box-sizing:border-box;display:none;';

  const tip = document.createElement('div');
  tip.textContent = '点击选择要导出的元素，按 Esc 取消';
  tip.style.cssText =
    'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
    'pointer-events:none;background:#202124;color:#fff;padding:6px 12px;' +
    'border-radius:6px;font:13px/1.4 sans-serif;';

  document.documentElement.append(box, tip);

  let hovered = null;

  const done = (payload) => {
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    box.remove();
    tip.remove();
    window.__pdfPickerActive = false;
    chrome.runtime.sendMessage(payload).catch(() => {});
  };

  const onMove = (e) => {
    const el = e.target;
    if (!(el instanceof Element)) return;
    hovered = el;
    const r = el.getBoundingClientRect();
    box.style.display = 'block';
    box.style.left = r.left + 'px';
    box.style.top = r.top + 'px';
    box.style.width = r.width + 'px';
    box.style.height = r.height + 'px';
  };

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const el = hovered || e.target;
    if (!(el instanceof Element)) return done({ type: 'element-cancelled' });
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return done({ type: 'element-cancelled' });
    el.setAttribute('data-pdf-target', '');
    done({ type: 'element-picked', width: r.width, height: r.height });
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      done({ type: 'element-cancelled' });
    }
  };

  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
}

// 2. 隔离目标元素: 祖先链保留但高度为 0, 其他兄弟节点 display:none,
//    目标元素 fixed 到左上角并固定尺寸, 这样打印出来的第一页只包含该元素
function isolateTarget(width, height) {
  const target = document.querySelector('[data-pdf-target]');
  if (!target) throw new Error('未找到选中的元素');

  const chain = new Set();
  for (let n = target; n; n = n.parentElement) chain.add(n);

  for (const anc of chain) {
    if (anc === target) continue;
    anc.setAttribute('data-pdf-chain', '');
    for (const child of anc.children) {
      if (!chain.has(child)) child.setAttribute('data-pdf-hidden', '');
    }
  }

  const style = document.createElement('style');
  style.id = '__pdf_isolate_style__';
  style.textContent = `
    html, body {
      background: #fff !important;
      margin: 0 !important;
      padding: 0 !important;
      overflow: visible !important;
    }
    [data-pdf-chain] {
      position: static !important;
      background: none !important;
      border: 0 !important;
      box-shadow: none !important;
      padding: 0 !important;
      margin: 0 !important;
      width: auto !important;
      height: 0 !important;
      min-height: 0 !important;
      max-height: none !important;
      overflow: visible !important;
      transform: none !important;
    }
    [data-pdf-hidden] {
      display: none !important;
    }
    [data-pdf-target] {
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      right: auto !important;
      bottom: auto !important;
      margin: 0 !important;
      box-sizing: border-box !important;
      width: ${width}px !important;
      height: ${height}px !important;
      min-width: 0 !important;
      min-height: 0 !important;
      max-width: none !important;
      max-height: none !important;
      transform: none !important;
      z-index: 2147483647 !important;
    }
  `;
  document.head.appendChild(style);
}

// 3. 还原页面
function restoreTarget() {
  document.getElementById('__pdf_isolate_style__')?.remove();
  for (const el of document.querySelectorAll(
    '[data-pdf-target],[data-pdf-chain],[data-pdf-hidden]'
  )) {
    el.removeAttribute('data-pdf-target');
    el.removeAttribute('data-pdf-chain');
    el.removeAttribute('data-pdf-hidden');
  }
}

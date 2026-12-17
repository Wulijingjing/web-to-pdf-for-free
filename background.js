// web to PDF for free - Service Worker
// Flow:
//   full page: in-page scan animation -> print PDF + capture PNG -> save local preview -> open viewer
//   element:   pick element -> scan animation -> isolate element -> print PDF + capture PNG -> restore -> viewer

const DEBUGGER_VERSION = '1.3';
// Chrome print paper height limit: 200 inches = 200 * 96 CSS px.
const MAX_PAPER_PX = 200 * 96;
const PREVIEW_DB_NAME = 'web-to-pdf-for-free-previews';
const PREVIEW_STORE_NAME = 'previews';
const PREVIEW_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_PREVIEWS = 10;
const pendingScans = new Map();

// Keep the toolbar icon unobstructed and clear any badge left by an older version.
clearBadge();
chrome.runtime.onInstalled.addListener(clearBadge);
chrome.runtime.onStartup.addListener(clearBadge);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'start') {
    // Acknowledge first so the popup can close immediately.
    sendResponse({ ok: true });
    handleStart(msg.mode).catch((error) => {
      console.error('[pdf-export]', error);
      setBadge('×', '#d93025', `导出失败：${error.message}`);
    });
    return false;
  }

  if (msg?.type === 'scan-finished' || msg?.type === 'scan-skipped') {
    const finish = pendingScans.get(sender.tab?.id);
    if (finish) finish();
    return false;
  }

  if (msg?.type === 'element-picked') {
    if (sender.tab) {
      exportTab(sender.tab, 'element', { width: msg.width, height: msg.height }).catch((error) => {
        console.error('[pdf-export]', error);
        setBadge('×', '#d93025', `导出失败：${error.message}`);
      });
    }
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

  // Element mode: inject the picker. The selected result arrives through runtime messages.
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: startElementPicker,
    });
    setBadge('选', '#f9ab00', '请在页面上点击要导出的元素（Esc 取消）');
  } catch (error) {
    setBadge('×', '#d93025', `无法在此页面选择元素：${error.message}`);
  }
}

async function exportTab(tab, mode, size) {
  setBadge('…', '#5f6368', mode === 'element' ? '正在扫描选中的元素' : '正在扫描页面');
  try {
    await waitForScan(tab.id, mode);
    setBadge('…', '#0b57d0', '正在生成 PDF 和预览');

    const result = await renderDocument(tab.id, mode, size);
    const createdAt = Date.now();
    const filename = makeFilename(tab.title, mode, createdAt);
    const record = {
      id: crypto.randomUUID(),
      title: tab.title || '未命名页面',
      mode,
      filename,
      pngFilename: filename.replace(/\.pdf$/i, '.png'),
      createdAt,
      width: result.width,
      height: result.height,
      truncated: result.truncated,
      pdfBlob: base64ToBlob(result.data, 'application/pdf'),
      pngBlob: result.pngBase64 ? base64ToBlob(result.pngBase64, 'image/png') : null,
    };

    try {
      await storePreview(record);
      await openPreview(record.id);
      if (result.truncated) {
        setBadge('!', '#f9ab00', '预览已打开，但页面超过 Chrome 200 英寸上限，底部内容已截断');
      } else {
        setBadge('✓', '#188038', 'PDF 预览已打开');
      }
    } catch (previewError) {
      // Keep a safe fallback: if local preview storage is unavailable, download the PDF directly.
      console.warn('[pdf-preview-fallback]', previewError);
      await saveBase64Pdf(result.data, filename);
      setBadge('✓', '#188038', '预览不可用，PDF 已直接下载');
    }
  } catch (error) {
    console.error('[pdf-export]', error);
    setBadge('×', '#d93025', `导出失败：${error.message}`);
  }
}

// ---------- Scanning overlay ----------

function waitForScan(tabId, mode) {
  return new Promise((resolve) => {
    const previousFinish = pendingScans.get(tabId);
    if (previousFinish) previousFinish();

    let settled = false;
    let timer = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (pendingScans.get(tabId) === finish) pendingScans.delete(tabId);
      resolve();
    };

    pendingScans.set(tabId, finish);
    chrome.scripting
      .executeScript({
        target: { tabId },
        func: runScanOverlay,
        args: [mode, 2600],
      })
      .catch((error) => {
        console.warn('[scan-overlay]', error);
        finish();
      });

    timer = setTimeout(() => {
      chrome.scripting.executeScript({ target: { tabId }, func: removeScanOverlay }).catch(() => {});
      finish();
    }, 9000);
  });
}

// ---------- Rendering ----------

async function renderDocument(tabId, mode, size) {
  const target = { tabId };
  await chrome.debugger.attach(target, DEBUGGER_VERSION);

  try {
    await send(target, 'Page.enable');

    let pageWidth;
    let pageHeight;

    if (mode === 'element') {
      pageWidth = Math.max(1, Math.ceil(size.width));
      pageHeight = Math.max(1, Math.ceil(size.height));
      await chrome.scripting.executeScript({
        target,
        func: isolateTarget,
        args: [pageWidth, pageHeight],
      });
    } else {
      const metrics = await send(target, 'Page.getLayoutMetrics');
      const contentSize = metrics.cssContentSize || metrics.contentSize;
      pageWidth = Math.max(1, Math.ceil(contentSize.width));
      pageHeight = Math.max(1, Math.ceil(contentSize.height));
    }

    const truncated = pageHeight > MAX_PAPER_PX;
    const paperWidth = Math.min(pageWidth, MAX_PAPER_PX);
    const paperHeight = Math.min(pageHeight, MAX_PAPER_PX);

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
      paperWidth: paperWidth / 96,
      paperHeight: paperHeight / 96,
    });

    let pngBase64 = null;
    try {
      const screenshot = await send(target, 'Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        captureBeyondViewport: true,
        clip: {
          x: 0,
          y: 0,
          width: pageWidth,
          height: pageHeight,
          scale: 1,
        },
      });
      pngBase64 = screenshot.data || null;
    } catch (screenshotError) {
      // Some very large pages cannot be captured as one PNG. PDF preview and downloads still work.
      console.warn('[pdf-png]', screenshotError);
    }

    return { data, pngBase64, truncated, width: pageWidth, height: pageHeight };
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

// ---------- Local preview storage ----------

function base64ToBlob(base64, type) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

function openPreviewDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PREVIEW_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PREVIEW_STORE_NAME)) {
        db.createObjectStore(PREVIEW_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('无法打开本地预览存储'));
  });
}

async function storePreview(record) {
  const db = await openPreviewDb();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PREVIEW_STORE_NAME, 'readwrite');
      const store = tx.objectStore(PREVIEW_STORE_NAME);
      store.put(record);

      const allRequest = store.getAll();
      allRequest.onsuccess = () => {
        const cutoff = Date.now() - PREVIEW_TTL_MS;
        const entries = allRequest.result.sort((a, b) => b.createdAt - a.createdAt);
        entries.forEach((entry, index) => {
          if (entry.id !== record.id && (index >= MAX_PREVIEWS || entry.createdAt < cutoff)) {
            store.delete(entry.id);
          }
        });
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('无法保存本地预览'));
      tx.onabort = () => reject(tx.error || new Error('无法保存本地预览'));
    });
  } finally {
    db.close();
  }
}

async function openPreview(id) {
  const url = chrome.runtime.getURL(`viewer.html?id=${encodeURIComponent(id)}`);
  await chrome.tabs.create({ url });
}

// Direct download fallback when preview storage cannot be used.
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
        justification: '为生成的 PDF 创建临时下载地址',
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

function makeFilename(title, mode, timestamp = Date.now()) {
  const safe =
    (title || 'page')
      .replace(/[\\/:*?"<>|\r\n]+/g, '_')
      .trim()
      .slice(0, 80) || 'page';
  const ts = new Date(timestamp).toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `${safe}_${mode === 'fullpage' ? '整页' : '元素'}_${ts}.pdf`;
}

// ---------- Utilities ----------

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

function setBadge(_text, _color, title) {
  // Status stays in the tooltip only; never cover the toolbar icon with badge text.
  chrome.action.setBadgeText({ text: '' });
  chrome.action.setTitle({ title: title || 'web to PDF for free' });
}

function clearBadge() {
  chrome.action.setBadgeText({ text: '' });
  chrome.action.setTitle({ title: 'web to PDF for free' });
}

// ---------- Functions below are injected with chrome.scripting; keep them self-contained ----------

// 1. Element picker: hover to highlight, click to select, Esc to cancel.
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

  const onMove = (event) => {
    const el = event.target;
    if (!(el instanceof Element)) return;
    hovered = el;
    const rect = el.getBoundingClientRect();
    box.style.display = 'block';
    box.style.left = rect.left + 'px';
    box.style.top = rect.top + 'px';
    box.style.width = rect.width + 'px';
    box.style.height = rect.height + 'px';
  };

  const onClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const el = hovered || event.target;
    if (!(el instanceof Element)) return done({ type: 'element-cancelled' });
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return done({ type: 'element-cancelled' });
    el.setAttribute('data-pdf-target', '');
    done({ type: 'element-picked', width: rect.width, height: rect.height });
  };

  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      done({ type: 'element-cancelled' });
    }
  };

  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
}

// 2. Scan overlay shown in the page while the extension "scans" from top to bottom.
function runScanOverlay(mode, maxDuration) {
  if (typeof window.__webToPdfScanCancel === 'function') window.__webToPdfScanCancel();
  document.getElementById('__web_to_pdf_scan_host__')?.remove();

  const originalX = window.scrollX;
  const originalY = window.scrollY;
  const maxScroll = Math.max(
    0,
    Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0) - window.innerHeight
  );
  const duration = Math.max(
    900,
    Math.min(maxDuration, 900 + (maxScroll / Math.max(1, window.innerHeight)) * 180)
  );

  const host = document.createElement('div');
  host.id = '__web_to_pdf_scan_host__';
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .backdrop {
      position: fixed; inset: 0; display: grid; place-items: center;
      background: rgba(15, 23, 42, .48); pointer-events: auto;
      font-family: "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
    }
    .panel {
      width: min(360px, calc(100vw - 32px)); padding: 22px 24px 20px;
      border-radius: 18px; background: #fff; color: #111827; text-align: center;
      box-shadow: 0 24px 70px rgba(15, 23, 42, .36); box-sizing: border-box;
    }
    .spinner {
      width: 42px; height: 42px; margin: 0 auto 12px; border-radius: 50%;
      border: 4px solid #dbeafe; border-top-color: #2563eb;
      animation: wtp-spin .85s linear infinite;
    }
    h2 { margin: 0 0 5px; font-size: 19px; line-height: 1.35; font-weight: 800; }
    .subtitle { margin: 0 0 14px; color: #64748b; font-size: 12px; line-height: 1.5; }
    .track { height: 6px; overflow: hidden; border-radius: 99px; background: #e5e7eb; }
    .bar { width: 0%; height: 100%; border-radius: inherit; background: #2563eb; }
    .skip {
      width: 100%; height: 42px; margin-top: 16px; border: 0; border-radius: 10px;
      background: #111827; color: #fff; cursor: pointer;
      font: 700 14px/1 "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
    }
    .skip:hover { background: #030712; }
    @keyframes wtp-spin { to { transform: rotate(360deg); } }
  `;

  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', '正在扫描页面');
  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  const title = document.createElement('h2');
  title.textContent = '正在扫描页面。请稍候...';
  const subtitle = document.createElement('p');
  subtitle.className = 'subtitle';
  subtitle.textContent =
    mode === 'element' ? '正在准备选中的页面元素' : '正在滚动页面并生成高质量预览';
  const track = document.createElement('div');
  track.className = 'track';
  const bar = document.createElement('div');
  bar.className = 'bar';
  track.append(bar);
  const skip = document.createElement('button');
  skip.className = 'skip';
  skip.type = 'button';
  skip.textContent = '跳过滚动，立即保存';
  panel.append(spinner, title, subtitle, track, skip);
  backdrop.append(panel);
  shadow.append(style, backdrop);
  document.documentElement.append(host);

  let stopped = false;
  let animationFrame = 0;

  const cancel = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(animationFrame);
    document.removeEventListener('keydown', onKey, true);
    skip.removeEventListener('click', onSkip);
    window.scrollTo(originalX, originalY);
    host.remove();
    delete window.__webToPdfScanCancel;
  };

  const finish = (skipped) => {
    if (stopped) return;
    cancel();
    chrome.runtime.sendMessage({ type: skipped ? 'scan-skipped' : 'scan-finished' }).catch(() => {});
  };

  const onSkip = () => finish(true);
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finish(true);
    }
  };

  window.__webToPdfScanCancel = cancel;
  skip.addEventListener('click', onSkip);
  document.addEventListener('keydown', onKey, true);
  skip.focus({ preventScroll: true });

  window.scrollTo(originalX, 0);
  const startTime = performance.now();

  const tick = (now) => {
    if (stopped) return;
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = progress * progress * (3 - 2 * progress);
    window.scrollTo(0, Math.round(maxScroll * eased));
    bar.style.width = `${Math.round(progress * 100)}%`;
    if (progress >= 1) finish(false);
    else animationFrame = requestAnimationFrame(tick);
  };

  animationFrame = requestAnimationFrame(tick);
}

function removeScanOverlay() {
  try {
    if (typeof window.__webToPdfScanCancel === 'function') window.__webToPdfScanCancel();
  } catch (_) {}
  document.getElementById('__web_to_pdf_scan_host__')?.remove();
}

// 3. Isolate the selected element: preserve its ancestor chain at zero height, hide siblings,
//    and pin the target at the top-left so both PDF and PNG contain only the selected element.
function isolateTarget(width, height) {
  const target = document.querySelector('[data-pdf-target]');
  if (!target) throw new Error('未找到选中的元素');

  const chain = new Set();
  for (let node = target; node; node = node.parentElement) chain.add(node);

  for (const ancestor of chain) {
    if (ancestor === target) continue;
    ancestor.setAttribute('data-pdf-chain', '');
    for (const child of ancestor.children) {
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
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
}

// 4. Restore the page after an element export.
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

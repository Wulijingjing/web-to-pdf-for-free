const PREVIEW_DB_NAME = 'web-to-pdf-for-free-previews';
const PREVIEW_STORE_NAME = 'previews';

const elements = {
  brandSubtitle: document.getElementById('brand-subtitle'),
  pdfFrame: document.getElementById('pdf-frame'),
  viewerLoading: document.getElementById('viewer-loading'),
  downloadPdf: document.getElementById('download-pdf'),
  downloadPng: document.getElementById('download-png'),
  printPdf: document.getElementById('print-pdf'),
  optionsButton: document.getElementById('options-button'),
  optionsDialog: document.getElementById('options-dialog'),
  closeOptionsIcon: document.getElementById('close-options-icon'),
  closeOptionsButton: document.getElementById('close-options-button'),
  infoMode: document.getElementById('info-mode'),
  infoTime: document.getElementById('info-time'),
  infoTitle: document.getElementById('info-title'),
  infoPdf: document.getElementById('info-pdf'),
  infoPng: document.getElementById('info-png'),
  infoSize: document.getElementById('info-size'),
  repoLink: document.getElementById('repo-link'),
  toast: document.getElementById('toast'),
};

const state = {
  record: null,
  pdfUrl: null,
  pngUrl: null,
  toastTimer: null,
};

function getPreviewId() {
  return new URLSearchParams(location.search).get('id');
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
    request.onerror = () => reject(request.error || new Error('无法读取本地预览存储'));
  });
}

async function loadPreview(id) {
  const db = await openPreviewDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PREVIEW_STORE_NAME, 'readonly');
      const request = tx.objectStore(PREVIEW_STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('无法读取预览'));
    });
  } finally {
    db.close();
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatTime(timestamp) {
  if (!Number.isFinite(timestamp)) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(timestamp));
}

function modeLabel(mode) {
  return mode === 'element' ? '页面元素' : '整页';
}

function showToast(message) {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  state.toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2200);
}

function showError(message) {
  elements.viewerLoading.hidden = false;
  elements.viewerLoading.classList.add('error');
  elements.viewerLoading.textContent = message;
  elements.brandSubtitle.textContent = '预览不可用';
  elements.downloadPdf.disabled = true;
  elements.downloadPng.disabled = true;
  elements.printPdf.disabled = true;
}

function populateOptions(record) {
  elements.infoMode.textContent = modeLabel(record.mode);
  elements.infoTime.textContent = formatTime(record.createdAt);
  elements.infoTitle.textContent = record.title || '未命名页面';
  elements.infoPdf.textContent = `${record.filename} · ${formatBytes(record.pdfBlob?.size)}`;
  if (record.pngBlob) {
    elements.infoPng.textContent = `${record.pngFilename} · ${formatBytes(record.pngBlob.size)}`;
  } else {
    elements.infoPng.textContent = '未生成（页面过大或截图失败），PDF 仍可正常使用';
  }
  const suffix = record.truncated ? '（高度超过 Chrome 200 英寸上限，底部已截断）' : '';
  elements.infoSize.textContent = `${record.width} × ${record.height} px${suffix}`;
}

function renderRecord(record) {
  state.record = record;
  state.pdfUrl = URL.createObjectURL(record.pdfBlob);
  if (record.pngBlob) state.pngUrl = URL.createObjectURL(record.pngBlob);

  elements.brandSubtitle.textContent = `${modeLabel(record.mode)} · ${record.filename}`;
  document.title = `${record.title || 'PDF 预览'} - web to PDF for free`;
  populateOptions(record);

  elements.pdfFrame.src = `${state.pdfUrl}#toolbar=0&navpanes=0&view=FitH`;
  const hideLoading = () => {
    elements.viewerLoading.hidden = true;
  };
  elements.pdfFrame.addEventListener('load', hideLoading, { once: true });
  setTimeout(hideLoading, 1200);

  elements.downloadPdf.disabled = false;
  elements.printPdf.disabled = false;
  elements.downloadPng.disabled = !record.pngBlob;
  elements.downloadPng.title = record.pngBlob ? '' : '此页面未能生成 PNG';
}

async function downloadUrl(url, filename) {
  if (!url) return;
  if (globalThis.chrome?.downloads?.download) {
    try {
      await chrome.downloads.download({ url, filename, saveAs: false });
      return;
    } catch (error) {
      console.warn('[viewer-download]', error);
    }
  }
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function printPdf() {
  if (!state.pdfUrl) return;
  try {
    elements.pdfFrame.contentWindow.focus();
    elements.pdfFrame.contentWindow.print();
  } catch (error) {
    console.warn('[viewer-print]', error);
    showToast('无法调用打印，请使用 PDF 预览区域中的打印按钮');
  }
}

function openOptions() {
  if (typeof elements.optionsDialog.showModal === 'function') {
    elements.optionsDialog.showModal();
  } else {
    elements.optionsDialog.setAttribute('open', '');
  }
}

function closeOptions() {
  if (typeof elements.optionsDialog.close === 'function') elements.optionsDialog.close();
  else elements.optionsDialog.removeAttribute('open');
}

function bindEvents() {
  elements.downloadPdf.addEventListener('click', async () => {
    if (!state.record || !state.pdfUrl) return;
    await downloadUrl(state.pdfUrl, state.record.filename);
    showToast('PDF 已开始下载');
  });

  elements.downloadPng.addEventListener('click', async () => {
    if (!state.record || !state.pngUrl) return;
    await downloadUrl(state.pngUrl, state.record.pngFilename);
    showToast('PNG 已开始下载');
  });

  elements.printPdf.addEventListener('click', printPdf);
  elements.optionsButton.addEventListener('click', openOptions);
  elements.closeOptionsIcon.addEventListener('click', closeOptions);
  elements.closeOptionsButton.addEventListener('click', closeOptions);
  elements.optionsDialog.addEventListener('click', (event) => {
    if (event.target === elements.optionsDialog) closeOptions();
  });

  const projectUrl = globalThis.WEB_TO_PDF_CONFIG?.projectUrl;
  if (projectUrl) elements.repoLink.href = projectUrl;
}

async function init() {
  bindEvents();
  const id = getPreviewId();
  if (!id) {
    showError('缺少预览编号，请重新从扩展导出页面。');
    return;
  }

  try {
    const record = await loadPreview(id);
    if (!record?.pdfBlob) {
      showError('这个预览已过期或不存在，请重新导出页面。');
      return;
    }
    renderRecord(record);
  } catch (error) {
    console.error('[viewer]', error);
    showError('读取本地预览失败，请重新导出页面。');
  }
}

window.addEventListener('beforeunload', () => {
  if (state.pdfUrl) URL.revokeObjectURL(state.pdfUrl);
  if (state.pngUrl) URL.revokeObjectURL(state.pngUrl);
});

init();

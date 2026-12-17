const PREVIEW_DB_NAME = 'web-to-pdf-for-free-previews';
const PREVIEW_STORE_NAME = 'previews';
const LANGUAGE_STORAGE_KEY = 'web-to-pdf-viewer-language';

const translations = {
  'zh-CN': {
    downloadPdf: '下载 PDF',
    downloadPng: '下载 PNG',
    print: '打印',
    donate: '捐赠',
    options: '选项',
    optionsEyebrow: '预览选项',
    optionsTitle: '导出内容与文件信息',
    scope: '导出范围',
    generatedAt: '生成时间',
    pageTitle: '页面标题',
    pdfFile: 'PDF 文件',
    pngFile: 'PNG 图片',
    pageSize: '页面尺寸',
    languageTitle: '界面语言',
    languageHelp: '切换预览页与选项弹窗的显示语言。',
    noteTitle: '操作说明',
    noteBody: '下载 PDF、下载 PNG 和打印都在顶部工具栏直接完成；此选项信息只在当前弹窗中显示，不会跳转到新的设置页面。',
    donateAction: '🥤 请喝杯可乐',
    donateEyebrow: '请作者喝一杯',
    donateTitle: '🥤 请作者喝杯可乐',
    donateLead: '如果它帮你省了点时间，欢迎扫码随意支持。',
    donateNote: '所有功能保持免费，捐赠完全自愿；不捐也能照常使用。',
    qrAlt: '支付宝收款码',
    closeDonateLabel: '关闭捐赠弹窗',
    repoAction: 'GitHub 开源仓库',
    closeLabel: '关闭',
    closeIconLabel: '关闭选项',
    loading: '正在加载本地预览…',
    pdfFrameTitle: 'PDF 预览',
    previewAlt: '页面预览',
    previewTitle: 'PDF 预览',
    unavailable: '预览不可用',
    modeFullpage: '整页',
    modeElement: '页面元素',
    pdfDownloaded: 'PDF 已开始下载',
    pngDownloaded: 'PNG 已开始下载',
    printFailed: '无法调用打印，请使用 PDF 预览区域中的打印按钮',
    pngMissing: '未生成（页面过大或截图失败），PDF 仍可正常使用',
    truncatedSuffix: '（高度超过 Chrome 200 英寸上限，底部已截断）',
    missingId: '缺少预览编号，请重新从扩展导出页面。',
    expired: '这个预览已过期或不存在，请重新导出页面。',
    loadFailed: '读取本地预览失败，请重新导出页面。',
  },
  en: {
    downloadPdf: 'Download PDF',
    downloadPng: 'Download PNG',
    print: 'Print',
    donate: 'Donate',
    options: 'Options',
    optionsEyebrow: 'PREVIEW OPTIONS',
    optionsTitle: 'Export details and file information',
    scope: 'Export scope',
    generatedAt: 'Created at',
    pageTitle: 'Page title',
    pdfFile: 'PDF file',
    pngFile: 'PNG image',
    pageSize: 'Page size',
    languageTitle: 'Interface language',
    languageHelp: 'Change the language used by the preview page and options dialog.',
    noteTitle: 'How it works',
    noteBody: 'Download PDF, Download PNG and Print are available directly in the top toolbar. These options are shown only in this dialog and do not open another settings page.',
    donateAction: '🥤 Buy me a cola',
    donateEyebrow: 'BUY ME A COLA',
    donateTitle: '🥤 Buy the author a cold cola',
    donateLead: 'If this tool saved you a few minutes, feel free to scan and support the project.',
    donateNote: 'All features stay free and donations are completely optional. You can keep using everything without donating.',
    qrAlt: 'Alipay donation QR code',
    closeDonateLabel: 'Close donation dialog',
    repoAction: 'GitHub repository',
    closeLabel: 'Close',
    closeIconLabel: 'Close options',
    loading: 'Loading local preview…',
    pdfFrameTitle: 'PDF preview',
    previewAlt: 'Page preview',
    previewTitle: 'PDF preview',
    unavailable: 'Preview unavailable',
    modeFullpage: 'Full page',
    modeElement: 'Page element',
    pdfDownloaded: 'PDF download started',
    pngDownloaded: 'PNG download started',
    printFailed: 'Could not open Print. Use the print control in the PDF preview area instead.',
    pngMissing: 'Not generated (page too large or screenshot failed). The PDF is still available.',
    truncatedSuffix: ' (height exceeded Chrome’s 200-inch limit; the bottom was truncated)',
    missingId: 'The preview ID is missing. Export the page again from the extension.',
    expired: 'This preview has expired or no longer exists. Export the page again.',
    loadFailed: 'Could not read the local preview. Export the page again.',
  },
};

const elements = {
  brandSubtitle: document.getElementById('brand-subtitle'),
  previewScroll: document.getElementById('preview-scroll'),
  imagePreview: document.getElementById('image-preview'),
  pdfFrame: document.getElementById('pdf-frame'),
  viewerLoading: document.getElementById('viewer-loading'),
  downloadPdf: document.getElementById('download-pdf'),
  downloadPng: document.getElementById('download-png'),
  printPdf: document.getElementById('print-pdf'),
  optionsButton: document.getElementById('options-button'),
  optionsDialog: document.getElementById('options-dialog'),
  closeOptionsIcon: document.getElementById('close-options-icon'),
  closeOptionsButton: document.getElementById('close-options-button'),
  topDonateButton: document.getElementById('top-donate-button'),
  optionsDonateButton: document.getElementById('options-donate-button'),
  donateDialog: document.getElementById('donate-dialog'),
  closeDonateIcon: document.getElementById('close-donate-icon'),
  closeDonateButton: document.getElementById('close-donate-button'),
  donateQr: document.getElementById('donate-qr'),
  infoMode: document.getElementById('info-mode'),
  infoTime: document.getElementById('info-time'),
  infoTitle: document.getElementById('info-title'),
  infoPdf: document.getElementById('info-pdf'),
  infoPng: document.getElementById('info-png'),
  infoSize: document.getElementById('info-size'),
  repoLink: document.getElementById('repo-link'),
  toast: document.getElementById('toast'),
  languageButtons: [...document.querySelectorAll('[data-language]')],
};

const state = {
  language: 'zh-CN',
  record: null,
  pdfUrl: null,
  pngUrl: null,
  toastTimer: null,
  toastKey: null,
  errorKey: null,
};

function t(key) {
  return translations[state.language]?.[key] || translations['zh-CN'][key] || key;
}

function getInitialLanguage() {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored && translations[stored]) return stored;
  } catch (_) {}
  let browserLanguage = '';
  try {
    browserLanguage = globalThis.chrome?.i18n?.getUILanguage?.() || '';
  } catch (_) {}
  browserLanguage = browserLanguage || navigator.language || navigator.languages?.[0] || 'en';
  return /^zh(?:\b|[-_])/i.test(browserLanguage) ? 'zh-CN' : 'en';
}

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
    request.onerror = () => reject(request.error || new Error('Could not open local preview storage'));
  });
}

async function loadPreview(id) {
  const db = await openPreviewDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PREVIEW_STORE_NAME, 'readonly');
      const request = tx.objectStore(PREVIEW_STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Could not read preview'));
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
  return new Intl.DateTimeFormat(state.language === 'en' ? 'en-US' : 'zh-CN', {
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
  return mode === 'element' ? t('modeElement') : t('modeFullpage');
}

function populateOptions(record) {
  elements.infoMode.textContent = modeLabel(record.mode);
  elements.infoTime.textContent = formatTime(record.createdAt);
  elements.infoTitle.textContent = record.title || '—';
  elements.infoPdf.textContent = `${record.filename} · ${formatBytes(record.pdfBlob?.size)}`;
  elements.infoPng.textContent = record.pngBlob
    ? `${record.pngFilename} · ${formatBytes(record.pngBlob.size)}`
    : t('pngMissing');
  elements.infoSize.textContent = `${record.width} × ${record.height} px${record.truncated ? t('truncatedSuffix') : ''}`;
}

function updateDynamicText() {
  if (!state.record) return;
  elements.brandSubtitle.textContent = `${modeLabel(state.record.mode)} · ${state.record.filename}`;
  document.title = `${state.record.title || t('previewTitle')} - web to PDF for free`;
  populateOptions(state.record);
  elements.downloadPng.title = state.record.pngBlob ? '' : t('pngMissing');
}

function applyLanguage(language) {
  state.language = translations[language] ? language : 'zh-CN';
  document.documentElement.lang = state.language;

  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
    element.setAttribute('aria-label', t(element.dataset.i18nAria));
  });
  document.querySelectorAll('[data-i18n-title]').forEach((element) => {
    element.setAttribute('title', t(element.dataset.i18nTitle));
  });

  elements.imagePreview.alt = t('previewAlt');
  elements.donateQr.alt = t('qrAlt');
  elements.languageButtons.forEach((button) => {
    const active = button.dataset.language === state.language;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  if (state.record) updateDynamicText();
  else if (state.errorKey) elements.viewerLoading.textContent = t(state.errorKey);
  else elements.brandSubtitle.textContent = t('loading');
  if (state.toastKey) elements.toast.textContent = t(state.toastKey);
}

function showToast(key) {
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastKey = key;
  elements.toast.textContent = t(key);
  elements.toast.classList.add('show');
  state.toastTimer = setTimeout(() => {
    elements.toast.classList.remove('show');
    state.toastKey = null;
  }, 2200);
}

function showError(key) {
  state.errorKey = key;
  elements.viewerLoading.hidden = false;
  elements.viewerLoading.classList.add('error');
  elements.viewerLoading.textContent = t(key);
  elements.brandSubtitle.textContent = t('unavailable');
  elements.downloadPdf.disabled = true;
  elements.downloadPng.disabled = true;
  elements.printPdf.disabled = true;
}

function hideLoading() {
  elements.viewerLoading.hidden = true;
}

function revealRecord(record) {
  state.record = record;
  state.pdfUrl = URL.createObjectURL(record.pdfBlob);
  if (record.pngBlob) state.pngUrl = URL.createObjectURL(record.pngBlob);

  elements.previewScroll.scrollTop = 0;
  elements.pdfFrame.src = `${state.pdfUrl}#toolbar=0&navpanes=0&view=FitH`;
  elements.pdfFrame.addEventListener(
    'load',
    () => {
      elements.printPdf.disabled = false;
      if (!record.pngBlob) hideLoading();
    },
    { once: true }
  );

  if (record.pngBlob && state.pngUrl) {
    elements.imagePreview.hidden = false;
    elements.imagePreview.style.width = `${record.width}px`;
    elements.imagePreview.style.height = `${record.height}px`;
    elements.imagePreview.src = state.pngUrl;
    elements.pdfFrame.classList.remove('as-main-view');
    elements.imagePreview
      .decode()
      .then(hideLoading)
      .catch(() => setTimeout(hideLoading, 700));
  } else {
    elements.imagePreview.hidden = true;
    elements.imagePreview.style.width = '';
    elements.imagePreview.style.height = '';
    elements.pdfFrame.classList.add('as-main-view');
  }

  elements.downloadPdf.disabled = false;
  elements.downloadPng.disabled = !record.pngBlob;
  elements.downloadPng.title = record.pngBlob ? '' : t('pngMissing');
  elements.printPdf.disabled = true;
  setTimeout(() => {
    elements.printPdf.disabled = false;
    hideLoading();
  }, 1500);

  updateDynamicText();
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
    showToast('printFailed');
  }
}

function openOptions() {
  if (typeof elements.optionsDialog.showModal === 'function') elements.optionsDialog.showModal();
  else elements.optionsDialog.setAttribute('open', '');
}

function closeOptions() {
  if (typeof elements.optionsDialog.close === 'function') elements.optionsDialog.close();
  else elements.optionsDialog.removeAttribute('open');
}

function openDonateDialog() {
  if (elements.optionsDialog.open) closeOptions();
  if (typeof elements.donateDialog.showModal === 'function') elements.donateDialog.showModal();
  else elements.donateDialog.setAttribute('open', '');
}

function closeDonateDialog() {
  if (typeof elements.donateDialog.close === 'function') elements.donateDialog.close();
  else elements.donateDialog.removeAttribute('open');
}

function bindEvents() {
  elements.downloadPdf.addEventListener('click', async () => {
    if (!state.record || !state.pdfUrl) return;
    await downloadUrl(state.pdfUrl, state.record.filename);
    showToast('pdfDownloaded');
  });

  elements.downloadPng.addEventListener('click', async () => {
    if (!state.record || !state.pngUrl) return;
    await downloadUrl(state.pngUrl, state.record.pngFilename);
    showToast('pngDownloaded');
  });

  elements.printPdf.addEventListener('click', printPdf);
  elements.optionsButton.addEventListener('click', openOptions);
  elements.topDonateButton.addEventListener('click', openDonateDialog);
  elements.optionsDonateButton.addEventListener('click', openDonateDialog);
  elements.closeOptionsIcon.addEventListener('click', closeOptions);
  elements.closeOptionsButton.addEventListener('click', closeOptions);
  elements.closeDonateIcon.addEventListener('click', closeDonateDialog);
  elements.closeDonateButton.addEventListener('click', closeDonateDialog);
  elements.optionsDialog.addEventListener('click', (event) => {
    if (event.target === elements.optionsDialog) closeOptions();
  });
  elements.donateDialog.addEventListener('click', (event) => {
    if (event.target === elements.donateDialog) closeDonateDialog();
  });

  elements.languageButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const language = button.dataset.language;
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      } catch (_) {}
      applyLanguage(language);
    });
  });

  const projectUrl = globalThis.WEB_TO_PDF_CONFIG?.projectUrl;
  if (projectUrl) elements.repoLink.href = projectUrl;
}

async function init() {
  applyLanguage(getInitialLanguage());
  bindEvents();
  const id = getPreviewId();
  if (!id) {
    showError('missingId');
    return;
  }

  try {
    const record = await loadPreview(id);
    if (!record?.pdfBlob) {
      showError('expired');
      return;
    }
    revealRecord(record);
  } catch (error) {
    console.error('[viewer]', error);
    showError('loadFailed');
  }
}

window.addEventListener('beforeunload', () => {
  if (state.pdfUrl) URL.revokeObjectURL(state.pdfUrl);
  if (state.pngUrl) URL.revokeObjectURL(state.pngUrl);
});

init();

document.querySelectorAll('button[data-mode]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    // background 会先返回 ack，再异步执行导出流程
    await chrome.runtime.sendMessage({ type: 'start', mode: btn.dataset.mode });
    window.close();
  });
});

function openExternalPage(url) {
  if (typeof url !== 'string' || !/^https:\/\//.test(url)) return;
  chrome.tabs.create({ url });
  window.close();
}

const publicConfig = globalThis.WEB_TO_PDF_CONFIG || {};

document.getElementById('donate-button')?.addEventListener('click', () => {
  openExternalPage(publicConfig.donationUrl);
});

document.getElementById('source-button')?.addEventListener('click', () => {
  openExternalPage(publicConfig.projectUrl);
});

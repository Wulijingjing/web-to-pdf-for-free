document.querySelectorAll('button[data-mode]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    // background 会先返回 ack，再异步执行导出流程
    await chrome.runtime.sendMessage({ type: 'start', mode: btn.dataset.mode });
    window.close();
  });
});

function openProjectPage(target) {
  let url;
  if (target === 'donate.html') {
    url = chrome.runtime.getURL(target);
  } else if (typeof target === 'string' && /^https:\/\//.test(target)) {
    url = target;
  } else {
    return;
  }
  chrome.tabs.create({ url });
  window.close();
}

const publicConfig = globalThis.WEB_TO_PDF_CONFIG || {};

document.getElementById('donate-button')?.addEventListener('click', () => {
  openProjectPage(publicConfig.donationPage);
});

document.getElementById('source-button')?.addEventListener('click', () => {
  openProjectPage(publicConfig.projectUrl);
});

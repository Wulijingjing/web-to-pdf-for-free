document.querySelectorAll('button[data-mode]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    // background 会先返回 ack，再异步执行导出流程
    await chrome.runtime.sendMessage({ type: 'start', mode: btn.dataset.mode });
    window.close();
  });
});

const publicConfig = globalThis.WEB_TO_PDF_CONFIG || {};
const donateModal = document.getElementById('donate-modal');

document.getElementById('donate-button')?.addEventListener('click', () => {
  donateModal.hidden = false;
  document.getElementById('close-donate-button')?.focus();
});

document.getElementById('source-button')?.addEventListener('click', () => {
  if (typeof publicConfig.projectUrl === 'string' && /^https:\/\//.test(publicConfig.projectUrl)) {
    chrome.tabs.create({ url: publicConfig.projectUrl });
    window.close();
  }
});

function closeDonateModal() {
  donateModal.hidden = true;
}

document.getElementById('close-donate-button')?.addEventListener('click', closeDonateModal);
donateModal?.addEventListener('click', (event) => {
  if (event.target === donateModal) closeDonateModal();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !donateModal.hidden) closeDonateModal();
});

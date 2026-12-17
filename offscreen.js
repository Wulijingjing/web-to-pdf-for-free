// Service worker 无法创建 Blob URL，这里用 offscreen 文档生成 blob: 地址供 chrome.downloads 使用
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'make-blob-url') return false;

  const bytes = Uint8Array.from(atob(msg.base64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  // 下载开始后即可释放，留出 60 秒余量
  setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);

  sendResponse({ url });
  return false;
});

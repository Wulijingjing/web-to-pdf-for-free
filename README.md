# web to PDF for free

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Chrome Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-2563eb.svg)](manifest.json)
[![Free](https://img.shields.io/badge/Price-Free-16a34a.svg)](#捐赠)
[![Donate with Alipay](https://img.shields.io/badge/Donate-Alipay-1677ff.svg)](DONATE.md)

一个免费、轻量的 Chrome 扩展：扫描当前网页整页或指定页面元素，在本地生成 PDF/PNG 并打开预览，可下载 PDF、下载 PNG 或直接打印。所有处理都在本地 Chrome 中完成，不上传页面内容。

A free Chrome extension that scans a full web page or selected element, then opens a local PDF/PNG preview with download and print actions. All features stay free; donations are optional.

## 功能

- **整页导出**：将当前网页从上到下保存为一页长 PDF。
- **元素导出**：鼠标悬停高亮页面元素，点击后只导出该元素。
- **扫描动画**：开始导出后，页面会显示扫描进度和“跳过滚动，立即保存”按钮。
- **全宽预览**：预览容器铺满整个页面、滚动条固定在最右侧；页面内容按导出时的原始 CSS 尺寸显示，不再被拉伸放大。
- **顶部操作**：预览页顶部提供“下载 PDF”“下载 PNG”“打印”三个操作。
- **捐赠与选项**：预览页右上角和扩展弹窗都可在当前页面内弹出支付宝收款码；选项弹窗显示文件信息，并支持简体中文/English。首次打开会按浏览器语言自动选择，手动切换后会记住选择。
- **本地处理**：使用 Chrome 的打印能力生成 PDF，不经过服务器。
- **免费开源**：不设付费墙，完整源码采用 MIT 许可证。
- **自愿捐赠**：捐赠入口不会解锁或限制任何功能。

## 安装（开发版）

1. 打开 Chrome，访问 `chrome://extensions/`。
2. 开启右上角的“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择本项目目录 `pdf-capture-extension`。
5. 将 **web to PDF for free** 固定到工具栏。

## 使用

1. 打开一个普通的 `http` 或 `https` 网页。
2. 点击工具栏中的 **web to PDF for free** 图标。
3. 选择：
   - **整页**：扫描完整网页并准备预览。
   - **页面元素**：在页面中悬停并点击要导出的元素；按 `Esc` 取消。
4. 在扫描遮罩中点击“跳过滚动，立即保存”，或等待扫描完成。
5. 预览页打开后，可在顶部下载 PDF、下载 PNG 或打印；右侧“选项”会在当前页内弹出文件信息。

## 权限与隐私

本扩展不收集、不上传、不出售用户数据。只有在导出期间才会临时附加到当前标签页，并在完成或失败后立即取消附加。导出过程不联网；捐赠入口只在当前页面内弹窗显示本地收款码，不会打开新标签页。只有主动点击 GitHub 链接时才会打开外部网页。

| 权限 | 用途 |
| --- | --- |
| `activeTab` | 用户点击扩展后识别当前标签页 |
| `debugger` | 临时调用 Chrome 的页面打印与截图能力生成 PDF/PNG |
| `scripting` | 显示扫描遮罩、运行元素选择器并临时隔离/还原目标元素 |
| `downloads` | 从预览页下载 PDF/PNG，或在预览不可用时直接保存 PDF |
| `offscreen` | 在预览存储不可用时，把 PDF 数据转换为临时下载地址 |

完整说明见 [PRIVACY.md](PRIVACY.md)。

## 已知限制

- 不支持 `chrome://` 等 Chrome 内置页面及部分受保护页面。
- Chrome 单页打印高度上限为 200 英寸；超长页面底部可能被截断，扩展会显示提示。
- 需要 Chrome 116 或更高版本。

## 捐赠

如果这个小工具帮你省下了几分钟，欢迎请作者喝杯冰可乐 🥤。

<p align="center">
  <img src="assets/alipay-qr.jpg" alt="支付宝收款码" width="360">
</p>

**所有功能保持免费，捐赠完全自愿。** 不捐也完全没关系，全部功能照常使用；捐了也不会解锁隐藏功能，只会让作者开心很久。感谢你的支持！

## 目录结构

```text
.
├── background.js      # Service Worker、PDF 导出流程
├── assets/            # 支付宝收款码等静态资源
├── config.js          # 项目与捐赠页面配置
├── donate.html        # 本地捐赠页面
├── DONATE.md          # GitHub 捐赠说明
├── manifest.json      # Manifest V3
├── offscreen.html     # 直接下载回退用的 Blob URL 文档
├── offscreen.js
├── popup.html         # 扩展弹窗
├── popup.js
├── viewer.html        # PDF/PNG 预览页面与选项弹窗
├── viewer.js          # 预览加载、下载、打印和弹窗逻辑
└── icons/             # 16 / 32 / 48 / 128 px 图标
```

## 开发与贡献

项目没有构建步骤，修改源码后在 `chrome://extensions/` 点击扩展卡片上的刷新按钮即可测试。

欢迎提交问题和 Pull Request。参与前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。请不要在 Issue 中粘贴包含敏感信息的网页内容或生成的 PDF。

## 许可证

[MIT](LICENSE) © 2026 Wulijingjing

## English summary

**web to PDF for free** is a Manifest V3 Chrome extension that scans the current page—or just a selected element—then opens a local preview with Download PDF, Download PNG and Print actions. A right-side Options button opens an in-page modal with file information. Processing happens locally in Chrome, with no data collection or network requests during export. The project is released under the MIT License.

If this little tool saves you a few minutes, feel free to buy the author a cold cola 🥤 via the Alipay QR code above. All features stay free, and donations never unlock hidden features. Thank you for your support!

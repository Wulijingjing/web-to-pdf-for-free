# web to PDF for free

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Chrome Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-2563eb.svg)](manifest.json)
[![Free](https://img.shields.io/badge/Price-Free-16a34a.svg)](#捐赠)
[![Donate with Alipay](https://img.shields.io/badge/Donate-Alipay-1677ff.svg)](DONATE.md)

一个免费、轻量的 Chrome 扩展：将当前网页整页或指定页面元素直接导出为 PDF。所有处理都在本地 Chrome 中完成，不上传页面内容。

A free Chrome extension that exports a full web page or a selected element to PDF locally in Chrome. All features stay free; donations are optional.

## 功能

- **整页导出**：将当前网页从上到下保存为一页长 PDF。
- **元素导出**：鼠标悬停高亮页面元素，点击后只导出该元素。
- **本地处理**：使用 Chrome 的打印能力生成 PDF，不经过服务器。
- **直接下载**：PDF 自动保存到浏览器默认下载目录。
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
   - **整页**：保存完整网页。
   - **页面元素**：在页面中悬停并点击要导出的元素；按 `Esc` 取消。
4. PDF 会自动下载到默认下载目录。

## 权限与隐私

本扩展不收集、不上传、不出售用户数据。只有在导出期间才会临时附加到当前标签页，并在完成或失败后立即取消附加。导出过程不联网；只有你主动点击捐赠或 GitHub 链接时，才会打开对应页面。

| 权限 | 用途 |
| --- | --- |
| `activeTab` | 用户点击扩展后识别当前标签页 |
| `debugger` | 临时调用 Chrome 的 `Page.printToPDF` 生成 PDF |
| `scripting` | 运行元素选择器并临时隔离/还原目标元素 |
| `downloads` | 将本地生成的 PDF 保存到下载目录 |
| `offscreen` | 在本地把 PDF 数据转换为临时 Blob URL |

完整说明见 [PRIVACY.md](PRIVACY.md)。

## 已知限制

- 不支持 `chrome://` 等 Chrome 内置页面及部分受保护页面。
- Chrome 单页打印高度上限为 200 英寸；超长页面底部可能被截断，扩展会显示提示。
- 需要 Chrome 116 或更高版本。

## 捐赠

如果这个项目对你有帮助，欢迎通过支付宝扫码自愿捐赠，支持项目继续维护和改进。

<p align="center">
  <img src="assets/alipay-qr.jpg" alt="支付宝收款码" width="360">
</p>

**所有功能保持免费，捐赠完全自愿。** 不捐赠也可以使用全部功能；捐赠不会解锁额外功能，也不会带来付费或优先支持承诺。感谢你的支持！

## 目录结构

```text
.
├── background.js      # Service Worker、PDF 导出流程
├── assets/            # 支付宝收款码等静态资源
├── config.js          # 项目与捐赠页面配置
├── donate.html        # 本地捐赠页面
├── DONATE.md          # GitHub 捐赠说明
├── manifest.json      # Manifest V3
├── offscreen.html     # 本地 Blob URL 文档
├── offscreen.js
├── popup.html         # 扩展弹窗
├── popup.js
└── icons/             # 16 / 32 / 48 / 128 px 图标
```

## 开发与贡献

项目没有构建步骤，修改源码后在 `chrome://extensions/` 点击扩展卡片上的刷新按钮即可测试。

欢迎提交问题和 Pull Request。参与前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。请不要在 Issue 中粘贴包含敏感信息的网页内容或生成的 PDF。

## 许可证

[MIT](LICENSE) © 2026 Wulijingjing

## English summary

**web to PDF for free** is a Manifest V3 Chrome extension that exports the current page—or just a selected element—to a PDF file. PDF generation happens locally with Chrome's print engine. The extension collects no data and makes no network requests during export. The project is released under the MIT License.

If this project helps you, optional donations are welcome via the Alipay QR code above. All features stay free, and donations never unlock additional features. Thank you for your support!

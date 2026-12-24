<div align="center">
    <img src="../../assets/icon/bocchi.webp" alt="CWBocchi" width="150" height="150">
    <h1>ChuwuBookmarks</h1>
    <h3><a href="README.zh-CN.md">简体中文</a> | <a href="../../README.md">English</a></h3>

[![zread](https://img.shields.io/badge/Ask_Zread-_.svg?style=flat&color=00b0aa&labelColor=000000&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB3aWR0aD0iMTYiIGhlaWdodD0iMTYiIHZpZXdCb3g9IjAgMCAxNiAxNiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTQuOTYxNTYgMS42MDAxSDIuMjQxNTZDMS44ODgxIDEuNjAwMSAxLjYwMTU2IDEuODg2NjQgMS42MDE1NiAyLjI0MDFWNC45NjAxQzEuNjAxNTYgNS4zMTM1NiAxLjg4ODEgNS42MDAxIDIuMjQxNTYgNS42MDAxSDQuOTYxNTZDNS4zMTUwMiA1LjYwMDEgNS42MDE1NiA1LjMxMzU2IDUuNjAxNTYgNC45NjAxVjIuMjQwMUM1LjYwMTU2IDEuODg2NjQgNS4zMTUwMiAxLjYwMDEgNC45NjE1NiAxLjYwMDFaIiBmaWxsPSIjZmZmIi8%2BCjxwYXRoIGQ9Ik00Ljk2MTU2IDEwLjM5OTlIMi4yNDE1NkMxLjg4ODEgMTAuMzk5OSAxLjYwMTU2IDEwLjY4NjQgMS42MDE1NiAxMS4wMzk5VjEzLjc1OTlDMS42MDE1NiAxNC4xMTM0IDEuODg4MSAxNC4zOTk5IDIuMjQxNTYgMTQuMzk5OUg0Ljk2MTU2QzUuMzE1MDIgMTQuMzk5OSA1LjYwMTU2IDE0LjExMzQgNS42MDE1NiAxMy43NTk5VjExLjAzOTlDNS42MDE1NiAxMC42ODY0IDUuMzE1MDIgMTAuMzk5OSA0Ljk2MTU2IDEwLjM5OTlaIiBmaWxsPSIjZmZmIi8%2BCjxwYXRoIGQ9Ik0xMy43NTg0IDEuNjAwMUgxMS4wMzg0QzEwLjY4NSAxLjYwMDEgMTAuMzk4NCAxLjg4NjY0IDEwLjM5ODQgMi4yNDAxVjQuOTYwMUMxMC4zOTg0IDUuMzEzNTYgMTAuNjg1IDUuNjAwMSAxMS4wMzg0IDUuNjAwMUgxMy43NTg0QzE0LjExMTkgNS42MDAxIDE0LjM5ODQgNS4zMTM1NiAxNC4zOTg0IDQuOTYwMVYyLjI0MDFDMTQuMzk4NCAxLjg4NjY0IDE0LjExMTkgMS42MDAxIDEzLjc1ODQgMS42MDAxWiIgZmlsbD0iI2ZmZiIvPgo8cGF0aCBkPSJNNCAxMkwxMiA0TDQgMTJaIiBmaWxsPSIjZmZmIi8%2BCjxwYXRoIGQ9Ik00IDEyTDEyIDQiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSIxLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgo8L3N2Zz4K&logoColor=ffffff)](https://zread.ai/ChuwuYo/ChuwuBookmarks)

</div>

---

## 项目概述

这是一个零构建的静态书签导航网页模板，可将导出的浏览器书签 JSON 转换为支持多级文件夹、实时搜索与面包屑导航的网页应用（仅用于展示与导航，不提供书签管理功能）。

示例部署：[初五的书签回廊](https://tabs.chuwu.top/)  
镜像站点：[Cloudflare Pages](https://chuwubookmarks.pages.dev/) · [Vercel](https://chuwubookmarks.vercel.app/) · [Netlify](https://chuwubookmarks.netlify.app/) · [GitHub Pages](https://chuwuyo.github.io/ChuwuBookmarks/)

---

## 快速开始

1. **获取项目**：Fork 或克隆本仓库到本地：

   ```bash
   git clone https://github.com/ChuwuYo/ChuwuBookmarks.git
   ```

2. **导出书签**：使用 [BookmarksPortal](https://github.com/ChuwuYo/BookmarksPortal) 导出书签数据文件和目录结构文件。
3. **放入文件**：将导出的书签文件重命名为 `bookmarks.json`，与 `structure.json` 一同放在仓库根目录。
4. **部署使用**：将仓库根目录部署到任意静态网站托管服务（如 GitHub Pages、Vercel、Netlify、Cloudflare Pages、EdgeOne 等）。
5. **自定义主页**（可选）：在 `site.config.js` 中修改主页标题和副标题后重新部署即可。
6. **SEO 与 PWA 配置**（可选）：按需修改 `index.html`、`sitemap.xml`、`robots.txt`、`manifest.json` 和 `structured-data.json`（各文件内均标注了必填和可选字段）。

---

## 界面截图

### PC

<div align="center">
    <img src="../screenshots/pc-light.png" alt="PC Light">
    <img src="../screenshots/pc-dark.png" alt="PC Dark">
</div>

### 移动端

<table>
    <tr>
        <td>
            <img src="../screenshots/mobile-light.png" alt="Mobile Light">
        </td>
        <td>
            <img src="../screenshots/mobile-dark.png" alt="Mobile Dark">
        </td>
    </tr>
</table>

---

## 核心功能

- **多级文件夹与面包屑导航**：支持侧边栏与主内容区的多级文件夹浏览，并通过面包屑快速返回上级。
- **实时搜索**：支持按标题或 URL 搜索书签与文件夹，结果分页展示，文件夹结果附带完整路径。
- **浅色 / 深色主题**：默认跟随系统主题，手动切换后跨标签页同步并避免首屏闪白；支持 View Transitions 时提供平滑过渡。
- **响应式布局**：适配移动端、平板与桌面端，窄屏下自动收起侧边栏。
- **键盘导航**：完整键盘焦点支持，支持 `Ctrl + K`（macOS 为 `⌘ + K`）快速聚焦搜索框。
- **零构建静态部署**：基于原生 ES Modules 与 Web Components，无需打包工具或框架，Fork 即可直接部署。

---

## 贡献者

<a href="https://github.com/ChuwuYo/ChuwuBookmarks/graphs/contributors" target="_blank">
  <img src="https://contrib.rocks/image?repo=ChuwuYo/ChuwuBookmarks" />
</a>

---

## 其他参考项目

- [Pintree](https://github.com/Pintree-io/pintree)（开源 + 付费模式 + 广告）
- [TabMark](https://github.com/Alanrk/TabMark-Bookmark-New-Tab)（开源浏览器扩展）

---

## 许可证

[MPL-2.0](../../LICENSE)

> **作者声明（No Claude）：** 为保持开源生态兼容性，本仓库代码仍采用标准 MPL-2.0 许可证，法律授权以许可证为准。鉴于现有开源协议尚未专门涵盖 AI 抓取与训练场景，在此明确作者个人意愿：不欢迎 Anthropic 及其旗下产品（包括 Claude、Claude Code 与 ClaudeBot）抓取、训练或使用本代码库。

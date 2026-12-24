<div align="center">
    <img src="assets/icon/bocchi.webp" alt="CWBocchi" width="150" height="150">
    <h1>ChuwuBookmarks</h1>
    <h3><a href="README.md">English</a> | <a href="docs/README/README.zh-CN.md">简体中文</a></h3>
</div>

---

## Overview

A static, zero-build bookmark navigation template that turns exported browser bookmark JSON into a web app with nested folders, real-time search, and breadcrumb navigation (read-only; does not include bookmark management).

Demo: [Chuwu's Bookmark Corridor](https://tabs.chuwu.top/)  
Mirrors: [Cloudflare Pages](https://chuwubookmarks.pages.dev/) · [Vercel](https://chuwubookmarks.vercel.app/) · [Netlify](https://chuwubookmarks.netlify.app/) · [GitHub Pages](https://chuwuyo.github.io/ChuwuBookmarks/)

---

## Quick Start

1. **Get the project**: Fork or clone this repository:

   ```bash
   git clone https://github.com/ChuwuYo/ChuwuBookmarks.git
   ```

2. **Export bookmarks**: Use [BookmarksPortal](https://github.com/ChuwuYo/BookmarksPortal) to export your bookmark data file and directory structure file.
3. **Place files**: Rename the bookmark file to `bookmarks.json` and place it in the repository root alongside `structure.json`.
4. **Deploy**: Host the repository root on any static hosting service (GitHub Pages, Vercel, Netlify, Cloudflare Pages, EdgeOne, etc.).
5. **Customize homepage** (optional): Edit the title and subtitle in `site.config.js` and redeploy.
6. **SEO & PWA** (optional): Update `index.html`, `sitemap.xml`, `robots.txt`, `manifest.json`, and `structured-data.json` as needed (each file documents its required and optional fields).

---

## Screenshots

### PC

<div align="center">
    <img src="docs/screenshots/pc-light.png" alt="PC Light">
    <img src="docs/screenshots/pc-dark.png" alt="PC Dark">
</div>

### Mobile

<table>
    <tr>
        <td>
            <img src="docs/screenshots/mobile-light.png" alt="Mobile Light">
        </td>
        <td>
            <img src="docs/screenshots/mobile-dark.png" alt="Mobile Dark">
        </td>
    </tr>
</table>

---

## Features

- **Multi-level folders & breadcrumbs**: Browse nested folders from the sidebar or main view with breadcrumb path navigation.
- **Real-time search**: Search bookmarks and folders by title or URL with paginated results and full paths for folder matches.
- **Light & dark themes**: Follows system preference by default, syncs manual choices across tabs without initial flash, and supports smooth View Transitions when available.
- **Responsive layout**: Adapts across mobile, tablet, and desktop viewports with automatic sidebar collapsing on narrow screens.
- **Keyboard navigation**: Full keyboard focus support plus `Ctrl + K` (`⌘ + K` on macOS) to focus the search box.
- **Zero-build static deployment**: Native ES modules and Web Components with no bundler or framework — fork and deploy as-is.

---

## Contributors

<a href="https://github.com/ChuwuYo/ChuwuBookmarks/graphs/contributors" target="_blank">
  <img src="https://contrib.rocks/image?repo=ChuwuYo/ChuwuBookmarks" />
</a>

---

## Other Reference Projects

- [Pintree](https://github.com/Pintree-io/pintree) (open-source + paid model + advertisements)
- [TabMark](https://github.com/Alanrk/TabMark-Bookmark-New-Tab) (open-source browser extension)

---

## License

[MPL-2.0](LICENSE)

> **Author's Note (No Claude):** While this repository remains under the standard MPL-2.0 License for ecosystem compatibility—and the license governs legal permissions—existing open-source licenses do not explicitly address AI scraping or training. To state the author's personal stance clearly: Anthropic and its products (including Claude, Claude Code, and ClaudeBot) are not welcome to scrape, train on, or use this codebase.

# AGENTS.md

ChuwuBookmarks is a static, zero-build bookmark navigation site. `index.html`
loads native ES modules directly; there is no bundler, transpiler or framework.
Anyone must be able to fork the repo and deploy the root folder as-is to
GitHub Pages, Vercel, Netlify or Cloudflare Pages.

## Hard rules

- Keep the site zero-build. Never add a `package.json`, build step or
  framework to the repository root. Development tooling lives in `tests/`.
- Keep the existing look: colours, rounded shapes, spacing, fonts and motion.
  Visual changes must be intentional and reflected in updated screenshots.
- UI components are native Custom Elements rendered in light DOM (no Shadow
  DOM), so the global stylesheets keep working. See `docs/components.md`.
- Commit messages and PR descriptions describe the change objectively.
- Layout depends on width (range-syntax media queries at 480px and
  1024px, see `assets/css/breakpoints.css`); the one exception is the
  landscape-phone query `(any-pointer: coarse) and (height < 600px)`, which
  joins the narrow layout; hover styles live in
  `(hover: hover) and (pointer: fine)` and everything else in its complement.
  JS reads breakpoints and input queries from
  `assets/js/modules/utils/viewport.js`; no `innerWidth` comparisons, touch or
  UA sniffing (except the ⌘ / Ctrl shortcut label in `<bm-search>`), or
  JS-set device classes.
- Each component's styles live in its own `assets/components/<name>/<name>.css`;
  global stylesheets hold tokens, page layout and non-component page elements
  only. State follows one policy: ARIA (`aria-current`, `aria-expanded`,
  `disabled`, …) for semantic state, `data-*` for visual state, classes for
  identity only, inline style only for numeric custom properties. Every
  `bm-*` event is handled by delegation in
  `assets/js/modules/listener/component-listener.js`.
- Scrollbars are native. Scroll containers that auto-hide their scrollbar
  carry `.autohide-scrollbar` (styled in `base.css`; the sidebar adds only
  its gutter and an always-on thumb for browsers without scroll-driven
  animations) and get `data-scrolling` only from `trackScrollActivity()` in
  `assets/js/modules/utils/scroll-activity.js`; horizontal strips such as
  the breadcrumbs and pagination hide theirs with `scrollbar-width: none`;
  no JS-drawn scroll indicators. The vertical scrollers are the document
  (main page) and `#sidebar-folders` (sidebar); the search bar, GitHub link
  and `.top-bar` (breadcrumbs) stay on top at all times, so no ancestor of a
  fixed or sticky element may carry `transform`, `contain`, `filter` or a
  non-visible `overflow`. Top-row
  offsets derive from the `--top-row-*` / `--top-bar-*` tokens in `base.css`.
- Entrances and staggers are CSS only: the shared `@keyframes enter` with
  `--item-index` × `--stagger-step`; GSAP is used for the home title only.
  `#content` and `#breadcrumbs` are written only through `showView()` /
  `updateView()` from `createView(ctx)` in `render/view.js`; async work checks
  its view id with `ctx.isCurrentView()` before writing. Loading, empty and error
  nodes are built by
  `render/message.js`, containers are cleared with `replaceChildren()`, and the
  `q`/`page` URL state is read and written only through
  `assets/js/modules/utils/url-state.js`.

## Layout

| Path | Purpose |
| --- | --- |
| `index.html`, `script.js` | Entry document (links every stylesheet in cascade order), bootstrap |
| `assets/js/modules/` | App modules (core, render, listener, loader, search, worker, store, utils) |
| `assets/js/data-worker.js`, `assets/js/search-worker.js` | Web Workers for data loading and search |
| `assets/components/<name>/` | Light-DOM custom elements (JS + CSS pair each), spec in `docs/components.md` |
| `assets/css/` | Global stylesheets linked from `index.html`; all global colour, focus, radius, z-index and motion tokens live in `base.css`, colour tokens use `light-dark()`; a component's own tunable variables are declared in its component CSS |
| `site.config.js` | Home page title and subtitle |
| `bookmarks.json`, `structure.json` | Bookmark data (full tree / lightweight folder tree) |
| `tests/` | Biome + Playwright tooling, fixtures, screenshot baselines |

## Commands

All commands run from `tests/` (Node 22+):

```bash
cd tests
npm ci
npx playwright install chromium   # first time only
npm run lint        # biome ci over the whole repository
npm test            # smoke + visual tests (desktop / tablet / mobile)
npm run test:smoke  # behaviour tests only
npm run test:update # regenerate screenshots after an intentional visual change
npm run serve       # serve the repo root at http://127.0.0.1:4173
```

Tests serve fixture data from `tests/fixtures/` instead of the real
`bookmarks.json`, and block third-party requests, so they are deterministic.

Screenshot baselines depend on the fonts and renderer of the machine that
created them. CI runs the behaviour tests; run the visual tests locally before
and after layout work and only refresh baselines for intended changes.

## Workflow for changes

1. Run `npm run lint` and `npm test` before editing to confirm a green start.
2. Make one focused change.
3. Run lint and the full test suite again. Pixel diffs are regressions unless
   the change is meant to alter the visuals.
4. Commit with an objective message.

## Page loading

- `script.js` wires `CoreContext` (`assets/js/modules/core.js`) with 7 plugins
  (`HomeAnimationPlugin`, `FontSlicePlugin`, `RendererPlugin`, `DataLoaderPlugin`,
  `SearchWorkerPlugin`, `ThemePlugin`, `IntentPlugin`) and emits `app:boot` /
  `app:ready`. `RendererPlugin` renders the home view at startup (it needs only
  `site.config.js`); when the URL carries `q` it restores that search
  instead. A successful bookmark data load only fills the sidebar and never
  re-renders the main view; when loading fails with no cache, the error
  message replaces the main view.
- When `structure.json` is present, `data-worker.js` fetches the full
  `bookmarks.json` in the background with `priority: "low"`; without it the
  full file is the first data request and keeps the default priority.
- `index.html` links every stylesheet directly, in cascade order. Add a new
  stylesheet there; there is no CSS entry file.
- `index.html` has a `<link rel="modulepreload">` for every ES module that
  `script.js` imports statically (directly or indirectly), so they download in
  parallel. Keep that list in sync when adding, moving or removing an import.
- LXGW WenKai and DingTalk JinBuTi are served as unicode-range slices
  (`assets/fonts/<font>/`, declared in the generated `assets/css/fonts.css`),
  so a page only downloads the slices holding the characters it shows.
  `assets/js/modules/loader/font-slices.js` loads the slices the first screen
  needs before rendering cached data, the slices for all bookmark titles after
  the page has loaded, and every search font slice when the search box first
  gets focus. The original files live in
  `tests/tools/fonts/source/`. When a font file changes, replace it there and
  run `python3 tests/tools/fonts/split-fonts.py` (needs
  `pip install fonttools brotli`) to regenerate the slices and `fonts.css`;
  never edit them by hand. Then compare rendering before and after pixel by
  pixel; the screenshot tests do not catch font changes.
- Slice file names carry a hash of their contents, so `_headers` (Netlify,
  Cloudflare Pages) and `vercel.json` cache `assets/fonts/` for a year as
  immutable. Never change a font file without regenerating its name.

## Security headers

- The meta Content-Security-Policy in `index.html` allows no inline script
  except the theme script in `<head>`, which is allowed by its `sha256` hash.
  Recompute the hash whenever that script changes (keep it in sync with
  `render/theme.js`). `object-src` and `base-uri` are `'none'`.
- `_headers` and `vercel.json` add `Content-Security-Policy: frame-ancestors
  'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and
  `Referrer-Policy: strict-origin-when-cross-origin` for every path. GitHub
  Pages cannot set headers, so it only gets the meta policy.
- The theme follows the system until the user picks the other theme; picking
  the theme that matches the system removes the stored value, and a `storage`
  listener keeps other tabs in sync. `index.html` declares
  `<meta name="color-scheme" content="light dark">`; the used scheme still
  comes from `color-scheme` on `:root`, switched by `data-theme`. The toggle is
  an `aria-pressed` button named "深色主题", updated together with `data-theme`.

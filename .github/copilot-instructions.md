See AGENTS.md in the repository root for rules, commands and the test workflow.

Project: ChuwuBookmarks (static SPA)

Purpose
- Guide AI agents to be productive in this ES-module, no-build, static web app.

Big picture
- Entry flow: index.html loads script.js (deferred ES module), which wires CoreContext (`assets/js/modules/core.js`) with 7 static plugins (`HomeAnimationPlugin`, `FontSlicePlugin`, `RendererPlugin`, `DataLoaderPlugin`, `SearchWorkerPlugin`, `ThemePlugin`, `IntentPlugin`) and emits `app:boot` then `app:ready`.
- Data pipeline: data-worker.js fetches structure.json first (lazy folder tree), then bookmarks.json in background; `DataLoaderPlugin` (`loader/index.js`) handles IndexedDB caching via store.js and feeds trees into `CoreContext.setTree()`, which indexes parent links and emits `data:loaded` for `RendererPlugin` and `FontSlicePlugin`.
- Search pipeline: `SearchWorkerPlugin` (`search/index.js`) posts the flattened title/url index once per data source to search-worker.js and emits `search:loading` / `search:results` through `CoreContext` for `RendererPlugin` (`render/search.js`).

Key files
- script.js: registers the 7 plugins on `CoreContext` and emits `app:boot` / `app:ready`.
- assets/js/modules/core.js: `CoreContext` microkernel (event bus, read-only tree & parent index, lazy-folder resolution, `viewId` concurrency guard).
- assets/js/modules/loader/index.js: `DataLoaderPlugin` for IndexedDB caching (via store.js) and background full-data hydration.
- assets/js/data-worker.js: structure.json -> bookmarks shape, full data fetch, FNV-1a hash.
- assets/js/modules/worker/index.js: singleton worker manager; add/remove listeners through wrappers.
- assets/js/modules/search/index.js + assets/js/search-worker.js: `SearchWorkerPlugin`, debounce, in-worker index matching.
- assets/js/modules/utils/url-state.js: the only reader/writer of the q/page URL state (`readSearchState()`, `writeSearchState()`).
- assets/js/modules/render/: `RendererPlugin` (`render/index.js`), `createView(ctx)` (`render/view.js`), `HomeAnimationPlugin` (`render/home.js`), `ThemePlugin` (`render/theme.js`), plus sidebar, content, search, message, reveal, and sidebar-state.
- assets/js/modules/listener/index.js: `IntentPlugin` for central DOM / `bm-*` delegation emitting `CoreContext` events with zero direct imports from `render/` or `search/`.

Project conventions
- ES modules with named exports; keep functions short and single-responsibility.
- Breakpoints and input: layout uses width media queries (range syntax, 480px / 1024px, documented in `assets/css/breakpoints.css`), plus the landscape-phone exception `(any-pointer: coarse) and (height < 600px)` that joins the narrow layout; hover styles go in `(hover: hover) and (pointer: fine)`, everything else in its complement. JS reads the same queries from `assets/js/modules/utils/viewport.js` (`isCompact()`, `isSidebarOverlay()`, `onChange()`); never compare `window.innerWidth`, sniff touch or the user agent (the only exception is the ⌘ / Ctrl shortcut label in `<bm-search>`), or set device classes.
- Scrollbars are native and auto-hiding scrollers are styled in `assets/css/base.css` (`.autohide-scrollbar`, registered `--scrollbar-thumb`, `(pointer: fine)` only); the sidebar adds only its gutter and an always-on thumb for browsers without scroll-driven animations, and horizontal strips (breadcrumbs, pagination) hide theirs with `scrollbar-width: none`. Scroll activity is exposed as `data-scrolling` on the scroller, set only by `trackScrollActivity()` from `assets/js/modules/utils/scroll-activity.js` (idle time from the `--scroll-idle` token); do not draw scroll indicators in JS or animate from scroll events.
- Use passive scroll listeners and requestAnimationFrame for any other scroll/resize UI updates.
- Colours, shadows, focus ring, radii and z-index are tokens in `assets/css/base.css`: colours use `light-dark()` (`color-scheme` follows `data-theme`), every control gets the global `:focus-visible` ring (`--focus-ring-*`), and rules use `--radius-*` / `--z-*` instead of literals.
- Motion durations and easings are tokens in `assets/css/base.css`; JS reads them (and `prefers-reduced-motion`) through `assets/js/modules/utils/motion.js` instead of hard-coding values.
- Entrances and staggers use the shared CSS `@keyframes enter` with `--item-index` (set via `style.setProperty`) × `--stagger-step`; GSAP is reserved for the home title. `#content` and `#breadcrumbs` are written only via `showView()` / `updateView()` from `createView(ctx)` in `render/view.js` (check `ctx.isCurrentView(view)` after every await); loading, empty and error nodes come from `render/message.js`; clear containers with `replaceChildren()`.
- Components (`assets/components/<name>/`, spec in `docs/components.md`) own their styles in `<name>.css`; global CSS keeps tokens and page layout. State is ARIA for semantics, `data-*` for visuals, classes for identity only, and inline style only for numeric custom properties. Render modules never attach listeners to components: every `bm-*` event is delegated in `listener/component-listener.js`.
- Accessibility: keep ARIA roles/labels on interactive elements (see components/bm-card).

Security
- index.html's meta CSP allows the inline theme script only by its sha256 hash (no 'unsafe-inline' in script-src); the CSP meta sits before that script so the policy covers it; recompute the hash whenever the script changes. Separately, the script's THEME_KEY / THEME_COLOR values must match render/theme.js. _headers and vercel.json send frame-ancestors 'none', X-Frame-Options, nosniff and Referrer-Policy.

Data/SEO workflow
- bookmarks.json and structure.json live in repo root; structure.json enables faster initial render.
- After editing structured-data.json, manually sync the inline JSON-LD block in index.html.

Formatting/linting
- Biome is configured in biome.json (tabs, double quotes); vendor files are excluded. Run `npm run lint` in tests/.

Common edit paths
- Add UI control: index.html markup -> listener/ wiring (bm-* events in component-listener.js -> CoreContext events) -> render/* subscribers.
- Change search behavior: update both modules/search/index.js and assets/js/search-worker.js.
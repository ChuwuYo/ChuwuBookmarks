# 架构重构方案：微内核与插件化

本文档记录 ChuwuBookmarks 从网状交叉引用 ES Modules 向“微内核底座 + 静态生命周期契约 + 7 个功能插件”演进的设计方案，作为本次重构的架构基准。

---

## 一、目标与边界

### 目标

- 在零构建前提下消除 `loader/`、`search/`、`render/`、`listener/` 之间的横向直接 `import`，以 `CoreContext`（`assets/js/modules/core.js`）作为唯一枢纽。
- 将只读书签 AST、双阶段水合等待、视图并发令牌（`viewId`）与事件总线沉淀至 `CoreContext`。
- 让 `docs/TODO.md` 中的后续需求（搜索结果筛选、多根目录展开等）可通过订阅静态事件以独立插件形式接入，无需修改微内核或 `script.js` 以外的现有模块。

### 边界（Non-Goals）

- 不引入构建工具、依赖注入（DI）容器、中间件管道或插件热卸载机制。
- 不将 `assets/js/modules/render/*` 合并为巨型单文件；保留既有渲染子模块拆分，由 `render/index.js` 作为薄层适配器。
- 不改动 `assets/components/*`、`data-worker.js`、`search-worker.js`、`store.js`、`assets/css/*`、`utils/*`、`index.html` `<head>` 内联主题脚本及 CSP 哈希，以及 `tests/e2e/visual.spec.js` 视觉基线。

> 零构建、`.js` 扩展名、严禁 `innerHTML`、CSS 卡片入场、ARIA/`data-*` 状态属性、CSP 与 `modulepreload` 等全仓硬规则统一遵循 `AGENTS.md` 与 `docs/components.md`，本文不重复抄写。

---

## 二、架构拓扑与文件变更清单

```mermaid
flowchart TB
    DataLoader["DataLoaderPlugin (loader/index.js)"]
    SearchWorker["SearchWorkerPlugin (search/index.js)"]
    Intent["IntentPlugin (listener/index.js)"]
    Core["CoreContext (core.js)"]
    Renderer["RendererPlugin (render/index.js)"]
    HomeAnim["HomeAnimationPlugin (render/home.js)"]
    FontSlice["FontSlicePlugin (loader/font-slices.js)"]
    Theme["ThemePlugin (render/theme.js)"]

    DataLoader -->|"data:before-paint / setTree / data:error"| Core
    SearchWorker -->|"search:loading / search:results"| Core
    Intent -->|"nav:home / nav:folder / search:input / search:page / sidebar:toggle"| Core

    Core -->|"app:boot / app:ready / view:leave"| Renderer
    Core -->|"view:rendered (mode=home)"| HomeAnim
    Core -->|"data:before-paint / data:loaded"| FontSlice
    Core -->|"app:ready"| Theme
    Theme -->|"theme:changed"| Core
```

| 动作 | 文件路径 | 变更要点 |
| --- | --- | --- |
| 新增 | `assets/js/modules/core.js` | 微内核 `CoreContext`（只读 AST、双阶段水合、`viewId`、事件总线） |
| 新增 | `assets/js/modules/render/index.js` | `RendererPlugin` 薄层适配器，桥接事件与既有渲染子模块 |
| 新增 | `tests/unit/core.test.js` | `CoreContext` 单元测试 |
| 改造 | `script.js` | 装配 7 个插件并依次触发 `app:boot` 与 `app:ready` |
| 改造 | `assets/js/modules/loader/index.js` | `DataLoaderPlugin`，移除渲染与字体直接导入 |
| 改造 | `assets/js/modules/loader/font-slices.js` | `FontSlicePlugin`，通过事件接入首屏与全量字体分片加载 |
| 改造 | `assets/js/modules/search/index.js` | `SearchWorkerPlugin`，移除 `loader` 与 `render` 直接导入 |
| 改造 | `assets/js/modules/render/view.js` | 改为 `createView(ctx)` 工厂，保持 `#content`/`#breadcrumbs` 唯一写入门禁 |
| 改造 | `assets/js/modules/render/home.js` | `HomeAnimationPlugin`，接管 GSAP 首页动画与减弱动态效果同步 |
| 改造 | `assets/js/modules/render/theme.js` | `ThemePlugin`，统一在主题提交点广播 `theme:changed` |
| 改造 | `assets/js/modules/render/content.js`、`search.js` | 移除 `loader/index.js` 导入，改为接收 `ctx` 参数 |
| 改造 | `assets/js/modules/listener/index.js`、`component-listener.js` | `IntentPlugin`，接管 `.home-button` 与全部 `bm-*` 委托 |
| 删除 | `assets/js/modules/listener/ui-listener.js` | 主题绑定迁入 `ThemePlugin`，首页按钮迁入 `IntentPlugin` |
| 同步 | `index.html`、`AGENTS.md`、`docs/components.md` | 刷新 `<link rel="modulepreload">` 列表与架构描述 |

---

## 三、微内核 `CoreContext`（`assets/js/modules/core.js`）

`CoreContext` 为纯 JS 模块（零 DOM 依赖），负责只读 AST 与双阶段水合、`viewId` 并发令牌与事件总线（`on` / `emit` / `emitAsync` / `use`）。

```javascript
// assets/js/modules/core.js
export class CoreContext {
	#events = new Map();
	#parents = new WeakMap();
	#resolved = new WeakMap();
	#waiters = [];
	#tree = { structure: null, full: null, pending: false };
	#state = {
		viewId: 0,
		mode: "home", // "home" | "folder" | "search" | "error"
		folder: null,
		query: "",
		page: 1,
		theme: "light",
	};

	get state() {
		return { ...this.#state, fullReady: this.#tree.full !== null };
	}

	use(plugin) {
		plugin.install(this);
		return this;
	}

	on(event, handler) {
		const set = this.#events.get(event) ?? new Set();
		set.add(handler);
		this.#events.set(event, set);
		return () => set.delete(handler);
	}

	emit(event, detail = {}) {
		const handlers = [...(this.#events.get(event) ?? [])];
		for (const handler of handlers) {
			try {
				handler(detail, this);
			} catch (error) {
				console.error(`[CoreContext] Unhandled error in "${event}":`, error);
			}
		}
	}

	emitAsync(event, detail = {}) {
		const handlers = [...(this.#events.get(event) ?? [])];
		return Promise.allSettled(
			handlers.map(async (handler) => {
				try {
					return await handler(detail, this);
				} catch (error) {
					console.error(`[CoreContext] Unhandled error in "${event}":`, error);
					throw error;
				}
			}),
		);
	}

	// ---- 1. 只读 AST 数据树与双阶段水合 ----
	setTree(data, { isFull = false, source = "network" } = {}) {
		if (!isFull && this.#tree.full) return false;
		this.#indexParents(data);
		if (isFull) {
			this.#tree.full = data;
			this.#tree.pending = false;
			this.#resolved = new WeakMap();
			for (const resolve of this.#waiters.splice(0)) resolve(data);
		} else {
			this.#tree.structure = data;
		}
		this.emit("data:loaded", { tree: data, isFull, source });
		return true;
	}

	setFullDataPending(pending) {
		this.#tree.pending = Boolean(pending);
		if (!this.#tree.pending && !this.#tree.full) {
			for (const resolve of this.#waiters.splice(0)) resolve(null);
		}
	}

	waitForFullData() {
		if (this.#tree.full) return Promise.resolve(this.#tree.full);
		if (!this.#tree.pending) return Promise.resolve(null);
		return new Promise((resolve) => this.#waiters.push(resolve));
	}

	getSearchSource() {
		return this.#tree.full ?? this.#tree.structure ?? [];
	}

	getBreadcrumbs(folder) {
		const path = [];
		for (let cur = folder; cur; cur = this.#parents.get(cur) ?? null) {
			path.unshift(cur);
		}
		return path;
	}

	resolveFolder(rawFolder) {
		if (!rawFolder) return null;
		if (this.#resolved.has(rawFolder)) return this.#resolved.get(rawFolder);
		if (!rawFolder._lazyLoad) return rawFolder;
		if (!this.#tree.full) return null;
		const full = this.#findFolderByIdOrPath(
			rawFolder.id,
			rawFolder.title,
			this.#tree.full,
		);
		if (full) this.#resolved.set(rawFolder, full);
		return full;
	}

	// ---- 2. 视图状态与并发令牌 ----
	nextView(patch = {}) {
		const previousViewId = this.#state.viewId;
		this.#state = {
			...this.#state,
			...patch,
			viewId: previousViewId + 1,
		};
		this.emit("view:leave", {
			previousViewId,
			viewId: this.#state.viewId,
		});
		return this.#state.viewId;
	}

	isCurrentView(viewId) {
		return viewId === this.#state.viewId;
	}

	setThemeState(theme) {
		this.#state = { ...this.#state, theme };
	}

	// ---- 内部 AST 辅助方法 ----
	#indexParents(nodes, parent = null) {
		if (!Array.isArray(nodes)) return;
		for (const node of nodes) {
			if (!node || typeof node !== "object") continue;
			this.#parents.set(node, parent);
			if (Array.isArray(node.children)) this.#indexParents(node.children, node);
		}
	}

	#findFolderByIdOrPath(folderId, title, data) {
		if (!data || !folderId) return null;
		const searchById = (nodes) => {
			for (const node of nodes) {
				if (node.id === folderId) return node;
				if (node.children) {
					const found = searchById(node.children);
					if (found) return found;
				}
			}
			return null;
		};
		const byId = searchById(data);
		if (byId) return byId;

		if (!/^\d+(?:_\d+)*$/.test(folderId)) return null;
		const path = folderId.split("_").map(Number);
		const walk = (pick) => {
			let nodes = data;
			let node = null;
			for (const index of path) {
				const candidates = pick(nodes ?? []);
				if (!candidates[index]) return null;
				node = candidates[index];
				nodes = node.children;
			}
			return title !== undefined && node.title !== title ? null : node;
		};
		return (
			walk((nodes) => nodes.filter((n) => n.type === "folder")) ??
			walk((nodes) => nodes)
		);
	}
}
```

---

## 四、事件与启动契约

全部 15 个核心事件固定如下，任何插件不得派发或依赖未声明的隐式事件：

| 分类 | 事件名 | 载荷 (`detail`) | 派发者 | 订阅者与行为 |
| --- | --- | --- | --- | --- |
| 生命周期 | `app:boot` | `{ query, page }` | `script.js` | `HomeAnimationPlugin` 同步初始化减弱动态效果；`RendererPlugin` 在 `!query` 时渲染首页骨架并启动 400ms reveal 兜底；`DataLoaderPlugin` 启动缓存与 Worker 加载 |
| 生命周期 | `app:ready` | `{ query, page }` | `script.js`（DOM 解析完成后） | `RendererPlugin`（`initSidebarState()`）、`ThemePlugin`、`FontSlicePlugin`、`IntentPlugin` 完成 DOM 挂载；若 `query` 非空，`IntentPlugin` 写入搜索框并派发 `search:input`（`immediate: true`） |
| 数据流 | `data:before-paint` | `{ tree, source }` | `DataLoaderPlugin`（`emitAsync`） | `FontSlicePlugin` 在缓存树渲染前等待首屏字体分片（上限 300ms） |
| 数据流 | `data:loaded` | `{ tree, isFull, source }` | `CoreContext.setTree()` | `RendererPlugin` 渲染 `#sidebar-folders` 并 `revealApp()`；`FontSlicePlugin` 在 `isFull: true` 且页面空闲后预加载全量标题分片 |
| 数据流 | `data:error` | `{ error }` | `DataLoaderPlugin` | `RendererPlugin` 在无缓存且加载失败时展示 `dataErrorMessage(error)` 并 `revealApp()` |
| 用户意图 | `nav:home` | `{ clearSearch = true }` | `IntentPlugin` / `SearchWorkerPlugin` | `RendererPlugin` 收起覆盖侧栏、按 `clearSearch` 清空 `<bm-search>` 与 URL `q`/`page` 并渲染首页 |
| 用户意图 | `nav:folder` | `{ folder }` | `IntentPlugin` | `RendererPlugin` 收起覆盖侧栏、渲染面包屑与文件夹卡片（`_lazyLoad` 时先显示加载态并 `await ctx.waitForFullData()`） |
| 用户意图 | `search:input` | `{ keyword, immediate, page }` | `IntentPlugin` | `SearchWorkerPlugin`：空词时派发 `nav:home({ clearSearch: false })`；非空时按规模动态防抖（`immediate` 跳过）并查询 `search-worker.js` |
| 用户意图 | `search:page` | `{ page }` | `IntentPlugin` | `RendererPlugin` 在当前搜索结果集内翻页、播放 `data-page-changing` 过渡并同步 URL `page` |
| 用户意图 | `sidebar:toggle` | `{ sidebar, collapsed }` | `IntentPlugin` | `RendererPlugin` 调用 `updateSidebarState(sidebar, collapsed)` 切换侧边栏展开/收起状态 |
| 视图与状态 | `view:leave` | `{ previousViewId, viewId }` | `CoreContext.nextView()` | `render/view.js` 统一清除 `#content[data-page-changing]` |
| 视图与状态 | `search:loading` | `{ viewId, keyword }` | `SearchWorkerPlugin` | `RendererPlugin` 在指定 `viewId` 下挂载 `loadingMessage("正在搜索...")` |
| 视图与状态 | `search:results` | `{ keyword, results, page, viewId, error }` | `SearchWorkerPlugin` | `RendererPlugin` 校验 `ctx.isCurrentView(viewId)`，渲染分页 `<bm-card>` 与 `<bm-pagination>` 并同步 URL `page` |
| 视图与状态 | `view:rendered` | `{ container, mode, viewId, elements }` | `RendererPlugin` | `HomeAnimationPlugin` 仅在 `mode === "home"` 时执行 GSAP 标题与字符掉落动画 |
| 视图与状态 | `theme:changed` | `{ theme }` | `ThemePlugin` | `CoreContext.setThemeState(theme)` 同步状态，供扩展插件响应主题切换 |

### 最终入口：`script.js`

`HomeAnimationPlugin` 与 `FontSlicePlugin` 必须先于 `RendererPlugin`、`DataLoaderPlugin` 注册，以确保 `app:boot` 同步触发时订阅已就位：

```javascript
// script.js
import "./assets/components/index.js";
import { CoreContext } from "./assets/js/modules/core.js";
import { IntentPlugin } from "./assets/js/modules/listener/index.js";
import { FontSlicePlugin } from "./assets/js/modules/loader/font-slices.js";
import { DataLoaderPlugin } from "./assets/js/modules/loader/index.js";
import { HomeAnimationPlugin } from "./assets/js/modules/render/home.js";
import { RendererPlugin } from "./assets/js/modules/render/index.js";
import { ThemePlugin } from "./assets/js/modules/render/theme.js";
import { SearchWorkerPlugin } from "./assets/js/modules/search/index.js";
import { readSearchState } from "./assets/js/modules/utils/url-state.js";

const ctx = new CoreContext();

ctx
	.use(HomeAnimationPlugin)
	.use(FontSlicePlugin)
	.use(RendererPlugin)
	.use(DataLoaderPlugin)
	.use(SearchWorkerPlugin)
	.use(ThemePlugin)
	.use(IntentPlugin);

const bootState = readSearchState();
ctx.emit("app:boot", bootState);
ctx.emit("app:ready", bootState);
```

---

## 五、7 个插件实现要点

1. **`HomeAnimationPlugin`（`assets/js/modules/render/home.js`）**
   - 无持久状态；将 `syncGsapWithReducedMotion()` 从 `theme.js` 迁入此处并在 `app:boot` 同步执行，避免减弱动态效果首帧闪烁。
   - `RendererPlugin` 创建 `.home-message` 时先写入 `site.title` / `site.subtitle` 作为无 GSAP 时的文本回退。
2. **`FontSlicePlugin`（`assets/js/modules/loader/font-slices.js`）**
   - 私有状态：`preloadedTree`（引用去重，避免同一全量树重复扫描字符）。
   - 通过 `data:before-paint` 接入缓存首屏字体等待，彻底解除 `loader/index.js` 对 `font-slices.js` 的直接导入。
3. **`RendererPlugin`（`assets/js/modules/render/index.js` + `render/view.js` 等）**
   - 私有状态：`render/search.js` 的 `paged` 分页快照、`render/reveal.js` 的 `revealed` 标记。
   - `render/index.js` 为薄层适配，同时接管侧边栏状态（`initSidebarState` / `closeSidebarOverlay` / `updateSidebarState`）；`render/view.js` 改为 `createView(ctx)` 保持 `#content`/`#breadcrumbs` 唯一写入门禁（`search:loading` 使用 `updateView(viewId, { content: [loadingMessage("正在搜索...")], breadcrumbs: [] })` 而非 `showView()`，避免重复递增 `viewId`）；`render/search.js` 保持稳定模块级 `onPageChanged` 函数引用防止翻页中断时监听泄漏；`render/content.js` 与 `render/search.js` 改为接收 `ctx`。
4. **`DataLoaderPlugin`（`assets/js/modules/loader/index.js`）**
   - 私有状态：`fullDataLoadPromise`、`cancelBackgroundLoad`。
   - 保留 `hash` 比对去重、后台加载去重与出错清理；缓存命中写入树前先 `await ctx.emitAsync("data:before-paint", { tree, source: "cache" })`。
5. **`SearchWorkerPlugin`（`assets/js/modules/search/index.js`）**
   - 私有状态：`searchIndex`（`{ source, entries, worker }`）、`debounceMs`、`debounced`、`pendingSearches`（`Map<viewId, { keyword, page }>` 透传关键词与 URL 恢复页码）。
   - 非立即搜索的防抖阶段先调用 `ctx.nextView()` 令旧视图失效。
6. **`ThemePlugin`（`assets/js/modules/render/theme.js`）**
   - 私有状态：`themeTurn`、`manualTheme`、`switchId`。
   - 移除 `syncGsapWithReducedMotion()`；在 `setRootTheme(theme)` 实际提交 `data-theme` 时通过回调通知，避免在 `startViewTransition` 异步回调执行前读到旧主题，并统一覆盖点击、系统偏好与跨标签 `storage` 同步。
7. **`IntentPlugin`（`assets/js/modules/listener/index.js` + `component-listener.js`）**
   - 保留 `component-listener.js` 作为 `bm-*` 事件的唯一委托入口；将 `.home-button`、`initTitleListeners()` 与 `trackScrollActivity(document.documentElement)` 收拢进 `listener/index.js`，删除 `listener/ui-listener.js`，实现 `listener/` 对 `render/` 零横向导入。

---

## 六、分步实施路线图

- **Step 0（绿色基线）**：在 `tests/` 运行 `npm run lint && npm test`，确认重构前全量通过。
- **Step 1（微内核与单测）**：新增 `assets/js/modules/core.js` 与 `tests/unit/core.test.js`，覆盖 `on`/`emit`/取消订阅安全性、单监听器抛错隔离、`emitAsync`、`WeakMap` 父索引与 `getBreadcrumbs()`、已有全量数据时防降级、`resolveFolder` 按 `id` 与 `"0_1_0"` 路径寻址、`nextView()` 触发 `view:leave` 与 `isCurrentView()` 校验，运行 `node --test tests/unit/core.test.js`。
- **Step 2（外围 3 插件双导出过渡）**：依次改造 `render/theme.js`、`loader/font-slices.js`、`render/home.js`，保留旧导出供当前 `script.js` 使用并新增 `*Plugin` 导出，每步运行 `npm run lint && npm run test:smoke`。
- **Step 3（核心 4 插件去横向导入）**：改造 `loader/index.js`、`search/index.js`、`render/view.js` + `render/index.js`、`listener/index.js` + `component-listener.js`，消除全部横向 `import`。
- **Step 4（切换入口与全量回归）**：更新 `script.js` 装配 7 个插件；删除 `listener/ui-listener.js` 与 Step 2 临时兼容导出；同步更新 `index.html` 的 `<link rel="modulepreload">` 列表及 `AGENTS.md`、`docs/components.md`；在 `tests/` 运行 `npm run lint && npm test` 完成全量回归验证。

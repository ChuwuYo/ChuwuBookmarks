import { SEARCH_DEBOUNCE_CONSTANTS } from "../utils/constants.js";
import { debounce } from "../utils/index.js";
import { writeSearchState } from "../utils/url-state.js";
import { isCompact } from "../utils/viewport.js";
import { getSearchWorkerWrapper } from "../worker/index.js";

const searchIndex = {
	source: null,
	entries: [],
	worker: null,
};

let debounceMs = 0;
let debounced = null;
const pendingSearches = new Map();

const buildEntries = (tree) => {
	const entries = [];
	const walk = (nodes) => {
		for (const node of nodes) {
			if (!node || typeof node !== "object") continue;
			entries.push(node);
			if (Array.isArray(node.children)) walk(node.children);
		}
	};
	walk(Array.isArray(tree) ? tree : []);
	return entries;
};

const ensureEntries = (ctx) => {
	const source = ctx.getSearchSource();
	if (source !== searchIndex.source) {
		searchIndex.source = source;
		searchIndex.entries = buildEntries(source);
		searchIndex.worker = null;
	}
	return searchIndex.entries;
};

const syncIndex = (ctx, worker) => {
	ensureEntries(ctx);
	if (searchIndex.worker === worker) return true;
	const items = searchIndex.entries.map((node) => [
		node.title ?? "",
		node.url ?? "",
	]);
	if (!getSearchWorkerWrapper().postMessage({ action: "setIndex", items })) {
		return false;
	}
	searchIndex.worker = worker;
	return true;
};

const toResults = (positions) =>
	positions.flatMap((position) => {
		const node = searchIndex.entries[position];
		return node ? [node] : [];
	});

const postSearchToWorker = (ctx, keyword, viewId) => {
	const wrapper = getSearchWorkerWrapper();
	const worker = wrapper.getInstance();
	if (!worker || !syncIndex(ctx, worker)) return false;
	return wrapper.postMessage({ action: "search", id: viewId, keyword });
};

const computeDebounceMs = (count) => {
	const {
		MIN_MS,
		MAX_MS,
		SMALL_DATA_THRESHOLD,
		MEDIUM_DATA_THRESHOLD,
		LARGE_DATA_THRESHOLD,
		SMALL_DATA_DESKTOP_MS,
		SMALL_DATA_MOBILE_MS,
		MEDIUM_DATA_DESKTOP_MS,
		MEDIUM_DATA_MOBILE_MS,
		LARGE_DATA_DESKTOP_MS,
		LARGE_DATA_MOBILE_MS,
		EXTRA_LARGE_DATA_MS,
	} = SEARCH_DEBOUNCE_CONSTANTS;

	const isMobile = isCompact();
	let ms;
	if (!count || count < SMALL_DATA_THRESHOLD)
		ms = isMobile ? SMALL_DATA_MOBILE_MS : SMALL_DATA_DESKTOP_MS;
	else if (count < MEDIUM_DATA_THRESHOLD)
		ms = isMobile ? MEDIUM_DATA_MOBILE_MS : MEDIUM_DATA_DESKTOP_MS;
	else if (count < LARGE_DATA_THRESHOLD)
		ms = isMobile ? LARGE_DATA_MOBILE_MS : LARGE_DATA_DESKTOP_MS;
	else ms = EXTRA_LARGE_DATA_MS;
	return Math.max(MIN_MS, Math.min(MAX_MS, ms));
};

const startSearch = async (ctx, keyword, page) => {
	const viewId = ctx.nextView({
		mode: "search",
		query: keyword,
		page: page ?? 1,
		folder: null,
	});
	pendingSearches.set(viewId, { keyword, page });
	ctx.emit("search:loading", { viewId, keyword });

	if (!ctx.state.fullReady) await ctx.waitForFullData();
	if (!ctx.isCurrentView(viewId)) return;

	if (!postSearchToWorker(ctx, keyword, viewId)) {
		pendingSearches.delete(viewId);
		ctx.emit("search:results", {
			keyword,
			results: null,
			page,
			viewId,
			error: new Error("无法启动搜索线程，搜索不可用"),
		});
	}
};

export const SearchWorkerPlugin = {
	name: "search-worker",
	install(ctx) {
		let workersWired = false;

		ctx.on("app:ready", () => {
			if (workersWired) return;
			workersWired = true;

			getSearchWorkerWrapper().addMessageListener((e) => {
				const { action, id, positions, message } = e.data;
				if (action === "searchResults") {
					const meta = pendingSearches.get(id);
					pendingSearches.delete(id);
					if (!ctx.isCurrentView(id)) return;
					ctx.emit("search:results", {
						keyword: meta?.keyword ?? "",
						results: toResults(positions),
						page: meta?.page ?? null,
						viewId: id,
						error: null,
					});
				} else if (action === "error") {
					console.error("[Search] Worker error:", message);
					if (id != null) pendingSearches.delete(id);
				}
			});
		});

		ctx.on("view:leave", ({ previousViewId }) => {
			debounced?.cancel();
			pendingSearches.delete(previousViewId);
		});

		const runSearch = (keyword) => {
			writeSearchState({ query: keyword, page: null });
			if (keyword) startSearch(ctx, keyword, null);
			else ctx.emit("nav:home", { clearSearch: false });
		};

		ctx.on(
			"search:input",
			({ keyword = "", immediate = false, page = null }) => {
				if (immediate) {
					debounced?.cancel();
					if (keyword) {
						startSearch(ctx, keyword, page);
					} else {
						writeSearchState({ query: "", page: null });
						ctx.emit("nav:home", { clearSearch: false });
					}
					return;
				}

				ctx.nextView();
				const ms = computeDebounceMs(ensureEntries(ctx).length);
				if (!debounced || ms !== debounceMs) {
					debounced?.cancel();
					debounceMs = ms;
					debounced = debounce(runSearch, ms);
				}
				debounced(keyword);
			},
		);
	},
};

import { readCache, removeLegacyCache, writeCache } from "../store.js";
import { getDataWorkerWrapper } from "../worker/index.js";

let fullDataLoadPromise = null;
let cancelBackgroundLoad = null;

const hydrateFromCache = async (ctx) => {
	const [bookmarks, structure] = await Promise.all([
		readCache("bookmarks"),
		readCache("structure"),
	]);
	if (bookmarks?.data) {
		await ctx.emitAsync("data:before-paint", {
			tree: bookmarks.data,
			source: "cache",
		});
		ctx.setTree(bookmarks.data, { isFull: true, source: "cache" });
	} else if (structure?.data) {
		await ctx.emitAsync("data:before-paint", {
			tree: structure.data,
			source: "cache",
		});
		ctx.setTree(structure.data, { isFull: false, source: "cache" });
	}
	return { bookmarks, structure };
};

const loadFullDataInBackground = (ctx, worker, onDone) => {
	if (fullDataLoadPromise) return fullDataLoadPromise;

	let settled = false;
	fullDataLoadPromise = new Promise((resolve) => {
		const finish = (data) => {
			settled = true;
			worker.removeMessageListener(onMessage);
			cancelBackgroundLoad = null;
			fullDataLoadPromise = null;
			resolve(data);
		};
		cancelBackgroundLoad = () => finish(null);

		function onMessage(event) {
			const { status, data, hash, isFullData, error } = event.data;
			if (!isFullData) return;

			if (status === "success") {
				writeCache("bookmarks", { hash, data });
				ctx.setTree(data, { isFull: true, source: "network" });
				onDone();
				finish(data);
				return;
			}
			console.warn("Full data background load failed:", error);
			onDone();
			finish(null);
			ctx.setFullDataPending(false);
		}

		worker.addMessageListener(onMessage);
		if (!worker.postMessage({ action: "loadFullData" })) {
			console.warn("[Loader] Failed to request full data loading from worker");
			onDone();
			finish(null);
			ctx.setFullDataPending(false);
		}
	});
	const promise = fullDataLoadPromise;
	// executor 内同步失败时 finish 已清空，外层赋值不能把已结算的 Promise 写回
	if (settled) fullDataLoadPromise = null;
	return promise;
};

const loadBookmarksData = async (ctx) => {
	removeLegacyCache();
	ctx.setFullDataPending(true);
	const cached = await hydrateFromCache(ctx);
	const hasCachedData = Boolean(cached.bookmarks || cached.structure);

	const worker = getDataWorkerWrapper();
	const stop = () => {
		worker.removeMessageListener(onMessage);
		worker.removeErrorListener(onError);
	};

	const fail = (error) => {
		console.error("Worker failed to load data:", error);
		stop();
		cancelBackgroundLoad?.();
		ctx.setFullDataPending(false);
		if (!hasCachedData) {
			ctx.emit("data:error", { error: new Error(error) });
		}
	};

	function onMessage(event) {
		const { status, data, error, hash, isFullData } = event.data;
		if (isFullData) return;

		switch (status) {
			case "structure_loaded":
				if (!hasCachedData || hash !== cached.structure?.hash) {
					writeCache("structure", { hash, data });
					ctx.setTree(data, { isFull: false, source: "network" });
				}
				loadFullDataInBackground(ctx, worker, stop);
				break;
			case "structure_not_found":
				if (!worker.postMessage({ action: "loadData" })) {
					console.warn("[Loader] Failed to send loadData message to worker");
					fail("无法与数据工作线程通信");
				}
				break;
			case "success":
				stop();
				if (hash !== cached.bookmarks?.hash) {
					writeCache("bookmarks", { hash, data });
					ctx.setTree(data, { isFull: true, source: "network" });
				} else if (!cached.bookmarks?.data) {
					ctx.setTree(data, { isFull: true, source: "network" });
				}
				break;
			case "error":
				fail(error);
				break;
		}
	}

	function onError(error) {
		console.error("Data Worker encountered an error:", error);
		fail(error.message || "Web Worker加载失败");
	}

	worker.addMessageListener(onMessage);
	worker.addErrorListener(onError);

	if (!worker.postMessage({ action: "loadStructure" })) {
		console.warn("[Loader] Failed to send loadStructure message to worker");
		fail("无法与数据工作线程通信");
	}
};

export const DataLoaderPlugin = {
	name: "data-loader",
	install(ctx) {
		ctx.on("app:boot", () => {
			loadBookmarksData(ctx).catch((error) => {
				console.error("加载书签数据失败:", error);
				ctx.setFullDataPending(false);
				if (!ctx.getSearchSource().length) {
					ctx.emit("data:error", { error });
				}
			});
		});
	},
};

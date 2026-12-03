import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CoreContext } from "../../assets/js/modules/core.js";

describe("CoreContext", () => {
	it("supports use() chaining and passes context to plugin.install", () => {
		const core = new CoreContext();
		let received = null;
		const result = core.use({
			install(ctx) {
				received = ctx;
			},
		});
		assert.equal(result, core);
		assert.equal(received, core);
	});

	it("supports on/emit, safe unsubscribe during emit, and isolates throwing listeners", () => {
		const core = new CoreContext();
		const calls = [];
		let unsubFirst = null;

		let lateCalled = 0;
		unsubFirst = core.on("ping", (detail, ctx) => {
			calls.push(["first", detail.n, ctx === core]);
			unsubFirst();
			core.on("ping", () => {
				lateCalled += 1;
			});
		});
		core.on("ping", () => {
			calls.push(["throws"]);
			throw new Error("boom");
		});
		core.on("ping", (detail) => {
			calls.push(["third", detail.n]);
		});

		const originalError = console.error;
		const logged = [];
		console.error = (...args) => logged.push(args);
		try {
			core.emit("ping", { n: 1 });
			core.emit("ping", { n: 2 });
		} finally {
			console.error = originalError;
		}

		assert.deepEqual(calls, [
			["first", 1, true],
			["throws"],
			["third", 1],
			["throws"],
			["third", 2],
		]);
		assert.equal(lateCalled, 1);
		assert.equal(logged.length, 2);
		assert.match(String(logged[0][0]), /Unhandled error in "ping"/);
	});

	it("emitAsync resolves all listeners and isolates async rejections and sync throws", async () => {
		const core = new CoreContext();
		core.on("async-ev", async (detail) => detail.v * 2);
		core.on("async-ev", async () => {
			throw new Error("async-fail");
		});
		core.on("async-ev", () => {
			throw new Error("sync-fail");
		});
		core.on("async-ev", (detail) => detail.v + 1);

		const originalError = console.error;
		const logged = [];
		console.error = (...args) => logged.push(args);
		let results;
		try {
			results = await core.emitAsync("async-ev", { v: 3 });
		} finally {
			console.error = originalError;
		}
		assert.equal(results.length, 4);
		assert.equal(logged.length, 2);
		assert.match(String(logged[0][0]), /Unhandled error in "async-ev"/);
		assert.deepEqual(results[0], { status: "fulfilled", value: 6 });
		assert.equal(results[1].status, "rejected");
		assert.equal(results[1].reason.message, "async-fail");
		assert.equal(results[2].status, "rejected");
		assert.equal(results[2].reason.message, "sync-fail");
		assert.deepEqual(results[3], { status: "fulfilled", value: 4 });
	});

	it("manages setTree, prevents full-data downgrade, and exposes getSearchSource/fullReady", () => {
		const core = new CoreContext();
		const events = [];
		core.on("data:loaded", (detail) => events.push(detail));

		assert.equal(core.state.fullReady, false);
		assert.deepEqual(core.getSearchSource(), []);

		const structure = [
			{ type: "folder", id: "0", title: "Root", children: [] },
		];
		assert.equal(
			core.setTree(structure, { isFull: false, source: "cache" }),
			true,
		);
		assert.equal(core.state.fullReady, false);
		assert.equal(core.getSearchSource(), structure);

		const full = [
			{
				type: "folder",
				id: "0",
				title: "Root",
				children: [
					{ type: "link", title: "Example", url: "https://example.com" },
				],
			},
		];
		assert.equal(core.setTree(full, { isFull: true, source: "network" }), true);
		assert.equal(core.state.fullReady, true);
		assert.equal(core.getSearchSource(), full);

		assert.equal(
			core.setTree(structure, { isFull: false, source: "cache" }),
			false,
		);
		assert.equal(core.getSearchSource(), full);
		assert.equal(events.length, 2);
		assert.deepEqual(events, [
			{ tree: structure, isFull: false, source: "cache" },
			{ tree: full, isFull: true, source: "network" },
		]);
	});

	it("handles setFullDataPending and waitForFullData for both success and failure", async () => {
		const core = new CoreContext();
		assert.equal(await core.waitForFullData(), null);

		core.setFullDataPending(true);
		const p1 = core.waitForFullData();
		const full = [{ type: "folder", id: "0", title: "A", children: [] }];
		core.setTree(full, { isFull: true });
		assert.equal(await p1, full);
		assert.equal(await core.waitForFullData(), full);

		const core2 = new CoreContext();
		core2.setFullDataPending(true);
		const p2 = core2.waitForFullData();
		core2.setFullDataPending(false);
		assert.equal(await p2, null);
	});

	it("indexes parents in WeakMap and builds breadcrumbs via getBreadcrumbs", () => {
		const core = new CoreContext();
		const leaf = { type: "folder", id: "0_0_0", title: "Leaf", children: [] };
		const mid = { type: "folder", id: "0_0", title: "Mid", children: [leaf] };
		const root = { type: "folder", id: "0", title: "Root", children: [mid] };

		core.setTree([root], { isFull: true });
		assert.deepEqual(core.getBreadcrumbs(leaf), [root, mid, leaf]);
		assert.deepEqual(core.getBreadcrumbs(null), []);
	});

	it("resolves folders: non-lazy, pending full, exact id, 0_1_0 path (folders-first, title check, fallback, cache hit)", () => {
		const core = new CoreContext();
		assert.equal(core.resolveFolder(null), null);

		const nonLazy = { type: "folder", id: "x", title: "Plain" };
		assert.equal(core.resolveFolder(nonLazy), nonLazy);

		const lazyById = {
			type: "folder",
			id: "custom-id",
			title: "ById",
			_lazyLoad: true,
		};
		assert.equal(core.resolveFolder(lazyById), null);

		const targetById = {
			type: "folder",
			id: "custom-id",
			title: "ById",
			children: [],
		};
		const targetByPath = {
			type: "folder",
			id: "other",
			title: "Target",
			children: [],
		};
		const nestedFolder = {
			type: "folder",
			id: "f1",
			title: "Mid",
			children: [
				{ type: "link", title: "Link0", url: "https://a.test" },
				targetByPath,
			],
		};
		const root = {
			type: "folder",
			id: "r0",
			title: "Root",
			children: [
				{ type: "link", title: "TopLink", url: "https://top.test" },
				{ type: "folder", id: "f0", title: "First", children: [] },
				nestedFolder,
			],
		};
		const full = [root, targetById];
		core.setTree(full, { isFull: true });

		assert.equal(core.resolveFolder(lazyById), targetById);

		const lazyByFolderPath = {
			type: "folder",
			id: "0_1_0",
			title: "Target",
			_lazyLoad: true,
		};
		assert.equal(core.resolveFolder(lazyByFolderPath), targetByPath);

		const lazyWrongTitle = {
			type: "folder",
			id: "0_1_0",
			title: "Mismatch",
			_lazyLoad: true,
		};
		assert.equal(core.resolveFolder(lazyWrongTitle), null);

		full.length = 0;
		assert.equal(core.resolveFolder(lazyById), targetById);

		const replacementTarget = {
			type: "folder",
			id: "custom-id",
			title: "ById",
			children: [],
		};
		core.setTree([replacementTarget], { isFull: true });
		assert.equal(core.resolveFolder(lazyById), replacementTarget);

		const linkFallbackTarget = {
			type: "folder",
			id: "x",
			title: "FallbackTarget",
			children: [],
		};
		const coreFallback = new CoreContext();
		coreFallback.setTree(
			[
				{
					type: "folder",
					id: "r",
					title: "Root",
					children: [
						{ type: "bookmark", title: "Link0", url: "https://a.test" },
						linkFallbackTarget,
					],
				},
			],
			{ isFull: true },
		);
		const lazyFallback = {
			type: "folder",
			id: "0_1",
			title: "FallbackTarget",
			_lazyLoad: true,
		};
		assert.equal(coreFallback.resolveFolder(lazyFallback), linkFallbackTarget);
	});

	it("increments viewId in nextView, emits view:leave, checks isCurrentView, and updates theme state", () => {
		const core = new CoreContext();
		const leaves = [];
		core.on("view:leave", (detail) => leaves.push(detail));

		const v1 = core.nextView({ mode: "folder", query: "abc", page: 2 });
		assert.equal(v1, 1);
		assert.equal(core.isCurrentView(1), true);
		assert.equal(core.isCurrentView(0), false);
		assert.equal(core.state.mode, "folder");
		assert.equal(core.state.query, "abc");
		assert.equal(core.state.page, 2);

		const v2 = core.nextView({ mode: "home" });
		assert.equal(v2, 2);
		assert.equal(core.isCurrentView(1), false);
		assert.equal(core.isCurrentView(2), true);
		assert.deepEqual(leaves, [
			{ previousViewId: 0, viewId: 1 },
			{ previousViewId: 1, viewId: 2 },
		]);

		core.setThemeState("dark");
		assert.equal(core.state.theme, "dark");
	});
});

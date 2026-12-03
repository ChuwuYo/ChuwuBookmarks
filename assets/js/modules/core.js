export class CoreContext {
	#events = new Map();
	#parents = new WeakMap();
	#resolved = new WeakMap();
	#waiters = [];
	#tree = { structure: null, full: null, pending: false };
	#state = {
		viewId: 0,
		mode: "home",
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

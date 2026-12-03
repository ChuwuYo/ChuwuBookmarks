import { updateSidebarState } from "../render/sidebar-state.js";

const initComponentListeners = (ctx) => {
	document.addEventListener("bm-open-folder", (event) => {
		ctx.emit("nav:folder", { item: event.detail.item });
	});

	document.addEventListener("bm-navigate", (event) => {
		const { index } = event.detail;
		if (index < 0) {
			ctx.emit("nav:home", { clearSearch: false });
		} else {
			ctx.emit("nav:folder", { item: event.target.path[index] });
		}
	});

	document.addEventListener("bm-page-change", (event) => {
		ctx.emit("search:page", { page: event.detail.page });
	});

	document.addEventListener("bm-search", (event) => {
		ctx.emit("search:input", {
			keyword: event.detail.query,
			immediate: false,
			page: null,
		});
	});

	document.addEventListener("bm-sidebar-toggle", (event) => {
		updateSidebarState(
			event.target.closest(".sidebar"),
			event.detail.collapsed,
		);
	});
};

export { initComponentListeners };

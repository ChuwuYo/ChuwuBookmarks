import {
	closeSidebarOverlay,
	initSidebarState,
} from "../render/sidebar-state.js";
import { trackScrollActivity } from "../utils/scroll-activity.js";
import { initComponentListeners } from "./component-listener.js";
import { initTitleListeners } from "./title-listener.js";

const setupHomeButton = (ctx) => {
	let isProcessing = false;

	const handleHomeNavigation = () => {
		if (isProcessing) return;
		isProcessing = true;

		requestAnimationFrame(() => {
			try {
				ctx.emit("nav:home", { clearSearch: true });
			} finally {
				requestAnimationFrame(() => {
					isProcessing = false;
				});
			}
		});
	};

	document
		.querySelector(".home-button")
		.addEventListener("click", handleHomeNavigation);
};

export const IntentPlugin = {
	name: "intent",
	install(ctx) {
		ctx.on("nav:home", closeSidebarOverlay);
		ctx.on("nav:folder", closeSidebarOverlay);

		ctx.on("app:ready", ({ query, page }) => {
			initSidebarState();
			trackScrollActivity(document.documentElement);
			initTitleListeners();
			initComponentListeners(ctx);
			setupHomeButton(ctx);

			if (query) {
				document.querySelector("bm-search").value = query;
				ctx.emit("search:input", {
					keyword: query,
					immediate: true,
					page,
				});
			}
		});
	},
};

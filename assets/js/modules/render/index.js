import site from "../../../../site.config.js";
import { writeSearchState } from "../utils/url-state.js";
import { renderMainContent } from "./content.js";
import { dataErrorMessage, loadingMessage } from "./message.js";
import { revealApp } from "./reveal.js";
import { renderSearchResults, showSearchPage } from "./search.js";
import { renderSidebar } from "./sidebar.js";
import {
	closeSidebarOverlay,
	initSidebarState,
	updateSidebarState,
} from "./sidebar-state.js";
import { createView } from "./view.js";

const createHomeElements = () => {
	const homeMessage = document.createElement("div");
	homeMessage.className = "home-message centered-element vertical-center";
	homeMessage.setAttribute("role", "status");
	homeMessage.setAttribute("aria-live", "polite");

	const chineseText = document.createElement("div");
	chineseText.className = "chinese-text";
	chineseText.textContent = site.title;

	const englishText = document.createElement("div");
	englishText.className = "english-text";
	englishText.textContent = site.subtitle;

	homeMessage.append(chineseText, englishText);
	return { homeMessage, chineseText, englishText };
};

export const RendererPlugin = {
	name: "renderer",
	install(ctx) {
		const view = createView(ctx);

		const mountHome = () => {
			const elements = createHomeElements();
			const viewId = view.showView({
				content: [elements.homeMessage],
				mode: "home",
				folder: null,
				query: "",
				page: 1,
			});
			ctx.emit("view:rendered", {
				container: document.getElementById("content"),
				mode: "home",
				viewId,
				elements,
			});
		};

		ctx.on("app:boot", ({ query }) => {
			if (!query) mountHome();
			setTimeout(revealApp, 400);
		});

		ctx.on("app:ready", () => {
			initSidebarState();
		});

		ctx.on("data:loaded", ({ tree }) => {
			renderSidebar(tree);
			revealApp();
		});

		ctx.on("data:error", ({ error }) => {
			if (ctx.getSearchSource().length) {
				revealApp();
				return;
			}
			const viewId = view.showView({
				content: [dataErrorMessage(error)],
				mode: "error",
				folder: null,
			});
			ctx.emit("view:rendered", {
				container: document.getElementById("content"),
				mode: "error",
				viewId,
			});
			revealApp();
		});

		ctx.on("nav:home", ({ clearSearch = true } = {}) => {
			closeSidebarOverlay();
			if (clearSearch !== false) {
				const search = document.querySelector("bm-search");
				if (search) search.value = "";
				writeSearchState({ query: "", page: null });
			}
			try {
				mountHome();
			} catch (error) {
				console.error("Failed to render home:", error);
				view.showView({
					content: [dataErrorMessage(error)],
					mode: "error",
					folder: null,
				});
			}
		});

		ctx.on("nav:folder", ({ folder }) => {
			closeSidebarOverlay();
			renderMainContent(ctx, view, folder);
		});

		ctx.on("sidebar:toggle", ({ sidebar, collapsed }) => {
			updateSidebarState(sidebar, collapsed);
		});

		ctx.on("search:loading", ({ viewId }) => {
			view.updateView(viewId, {
				content: [loadingMessage("正在搜索...")],
				breadcrumbs: [],
			});
		});

		ctx.on("search:results", (detail) => {
			renderSearchResults(ctx, view, detail);
		});

		ctx.on("search:page", ({ page }) => {
			showSearchPage(ctx, page);
		});
	},
};

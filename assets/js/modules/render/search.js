import { createCard } from "../../../components/bm-card/bm-card.js";
import { prefersReducedMotion } from "../utils/motion.js";
import { readSearchState, writeSearchState } from "../utils/url-state.js";
import { noResultsMessage, searchUnavailableMessage } from "./message.js";

const ITEMS_PER_PAGE = 20;

const sortFoldersFirst = (results) =>
	[...results].sort((a, b) => (b.type === "folder") - (a.type === "folder"));

let paged = null;

const renderPage = (container, results, page) => {
	requestAnimationFrame(() => {
		const start = (page - 1) * ITEMS_PER_PAGE;
		const cards = results
			.slice(start, start + ITEMS_PER_PAGE)
			.map((item, index) => {
				const card = createCard(
					item.type === "folder" ? "folder" : "bookmark",
					item,
				);
				card.style.setProperty("--item-index", index);
				card.classList.add("search-result-item");
				return card;
			});
		container.replaceChildren(...cards);
	});
};

const focusFirstResult = (content) => {
	const first = content.querySelector(".search-result-item");
	const target = first?.type === "folder" ? first : first?.querySelector("a");
	target?.focus({ preventScroll: true });
};

const PAGE_CHANGE_ANIMATION = "dim-and-restore";

const onPageChanged = (event) => {
	const content = event.currentTarget;
	if (event.target !== content) return;
	if (event.animationName !== PAGE_CHANGE_ANIMATION) return;
	content.removeAttribute("data-page-changing");
	focusFirstResult(content);
};

const playPageTransition = (content) => {
	content.addEventListener("animationend", onPageChanged);
	content.toggleAttribute("data-page-changing", true);
	requestAnimationFrame(() =>
		window.scrollTo({
			top: 0,
			behavior: prefersReducedMotion() ? "auto" : "smooth",
		}),
	);
};

const renderSearchResults = (
	ctx,
	view,
	{ viewId, results, page: requestedPage, error },
) => {
	if (!ctx.isCurrentView(viewId)) return;
	paged = null;
	const contentEl = document.getElementById("content");

	if (error) {
		view.updateView(viewId, { content: [searchUnavailableMessage()] });
		ctx.emit("view:rendered", {
			container: contentEl,
			mode: "error",
			viewId,
		});
		return;
	}

	if (!results?.length) {
		view.updateView(viewId, { content: [noResultsMessage()] });
		ctx.emit("view:rendered", {
			container: contentEl,
			mode: "search",
			viewId,
		});
		return;
	}

	const sorted = sortFoldersFirst(results);
	const container = document.createElement("div");
	container.className = "results-container";

	const total = Math.ceil(sorted.length / ITEMS_PER_PAGE);
	const page = Math.max(
		1,
		Math.min(requestedPage ?? readSearchState().page ?? 1, total),
	);
	renderPage(container, sorted, page);
	writeSearchState({ page });

	if (total <= 1) {
		view.updateView(viewId, { content: [container] });
	} else {
		const pagination = document.createElement("bm-pagination");
		pagination.setAttribute("label", "搜索结果分页导航");
		pagination.setAttribute("total", String(total));
		pagination.setAttribute("current", String(page));
		view.updateView(viewId, { content: [container, pagination] });
		paged = { viewId, container, results: sorted };
	}

	ctx.emit("view:rendered", {
		container: contentEl,
		mode: "search",
		viewId,
	});
};

const showSearchPage = (ctx, page) => {
	if (!paged || !ctx.isCurrentView(paged.viewId)) return;
	renderPage(paged.container, paged.results, page);
	playPageTransition(document.getElementById("content"));
	writeSearchState({ page });
};

export { renderSearchResults, showSearchPage };

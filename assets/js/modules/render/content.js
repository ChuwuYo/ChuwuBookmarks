import { createCard } from "../../../components/bm-card/bm-card.js";
import { folderErrorMessage, loadingMessage } from "./message.js";

const folderCards = (folder) => {
	const children = folder.children ?? [];
	const cards = (type) =>
		children.flatMap((item, index) => {
			if ((item.type === "folder") !== (type === "folder")) return [];
			const card = createCard(type, item);
			card.style.setProperty("--item-index", index);
			return [card];
		});
	return [...cards("folder"), ...cards("bookmark")];
};

const renderMainContent = (ctx, view, rawFolder) => {
	const folder = ctx.resolveFolder(rawFolder) ?? rawFolder;
	const viewId = view.showView({ mode: "folder", folder, query: "", page: 1 });

	requestAnimationFrame(async () => {
		if (!ctx.isCurrentView(viewId)) return;

		const crumbs = document.createElement("bm-breadcrumbs");
		crumbs.path = ctx.getBreadcrumbs(folder);

		if (!folder._lazyLoad || !folder.id) {
			view.updateView(viewId, {
				content: folderCards(folder),
				breadcrumbs: [crumbs],
			});
			ctx.emit("view:rendered", {
				container: document.getElementById("content"),
				mode: "folder",
				viewId,
			});
			return;
		}

		const loading = loadingMessage(`正在加载「${folder.title}」...`);
		if (
			!view.updateView(viewId, {
				content: [loading],
				breadcrumbs: [crumbs],
			})
		) {
			return;
		}

		await ctx.waitForFullData();
		if (!ctx.isCurrentView(viewId)) return;

		const fullFolder = ctx.resolveFolder(folder);
		if (fullFolder) {
			crumbs.path = ctx.getBreadcrumbs(fullFolder);
		}
		view.updateView(viewId, {
			content: fullFolder
				? folderCards(fullFolder)
				: [folderErrorMessage(folder.title)],
		});
		ctx.emit("view:rendered", {
			container: document.getElementById("content"),
			mode: "folder",
			viewId,
		});
	});
};

export { renderMainContent };

import { createCard } from "../../../components/bm-card/bm-card.js";
import { getBreadcrumbPath, waitForFullData } from "../loader/index.js";
import { folderErrorMessage, loadingMessage } from "./message.js";
import { isCurrentView, showView, updateView } from "./view.js";

const resolvedFolders = new WeakMap();

/**
 * structure.json 的文件夹 id 是层级下标路径（如 "0_1_0"），而 bookmarks.json
 * 的节点通常没有 id：先按 id 查找，找不到时按路径在文件夹中定位，并核对标题。
 */
const findFolderByPath = (folderId, title, data) => {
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
		if (title !== undefined && node.title !== title) return null;
		return node;
	};
	const foldersOnly = (nodes) => nodes.filter((n) => n.type === "folder");
	return walk(foldersOnly) ?? walk((nodes) => nodes);
};

const findFolderById = (folderId, data, title) => {
	if (!data || !folderId) return null;

	const search = (nodes) => {
		for (const node of nodes) {
			if (node.id === folderId) return node;
			if (node.children) {
				const found = search(node.children);
				if (found) return found;
			}
		}
		return null;
	};

	return search(data) ?? findFolderByPath(folderId, title, data);
};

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

const renderMainContent = (rawFolder) => {
	const folder = resolvedFolders.get(rawFolder) ?? rawFolder;
	const view = showView();

	requestAnimationFrame(async () => {
		const crumbs = document.createElement("bm-breadcrumbs");
		crumbs.path = getBreadcrumbPath(folder);

		if (!folder._lazyLoad || !folder.id) {
			updateView(view, { content: folderCards(folder), breadcrumbs: [crumbs] });
			return;
		}

		const loading = loadingMessage(`正在加载「${folder.title}」...`);
		if (!updateView(view, { content: [loading], breadcrumbs: [crumbs] }))
			return;

		const fullData = await waitForFullData();
		if (!isCurrentView(view)) return;

		const fullFolder = findFolderById(folder.id, fullData, folder.title);
		if (fullFolder) {
			resolvedFolders.set(folder, fullFolder);
			crumbs.path = getBreadcrumbPath(fullFolder);
		}
		updateView(view, {
			content: fullFolder
				? folderCards(fullFolder)
				: [folderErrorMessage(folder.title)],
		});
	});
};

export { renderMainContent };

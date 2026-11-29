import { createCard } from "../../../components/bm-card/bm-card.js";
import { isSidebarOverlay } from "../utils/viewport.js";
import { playFolderEntrance } from "./sidebar-state.js";

const renderSidebar = (data) => {
	const sidebar = document.getElementById("sidebar-folders");

	const possibleRootNames = [
		"书签栏",
		"Bookmarks Bar",
		"收藏夹栏",
		"Bookmarks Toolbar",
		"其他收藏夹",
		"移动收藏夹",
	];
	const matchedRootFolders = data.filter(
		(item) => item.type === "folder" && possibleRootNames.includes(item.title),
	);

	const sidebarFolders =
		matchedRootFolders.length === 1
			? (matchedRootFolders[0].children ?? []).filter(
					(item) => item.type === "folder",
				)
			: matchedRootFolders;

	const existing = [...sidebar.children];
	const sameFolders =
		existing.length > 0 &&
		existing.length === sidebarFolders.length &&
		existing.every(
			(card, index) => card.item?.title === sidebarFolders[index].title,
		);

	if (sameFolders) {
		existing.forEach((card, index) => {
			card.item = sidebarFolders[index];
		});
		return;
	}

	const fragment = document.createDocumentFragment();
	for (const item of sidebarFolders) {
		fragment.appendChild(createCard("folder", item));
	}

	[...fragment.children].forEach((card, index) => {
		card.style.setProperty("--item-index", index);
	});
	sidebar.replaceChildren(fragment);

	const host = sidebar.closest(".sidebar");
	if (
		sidebarFolders.length > 0 &&
		host.dataset.state !== "collapsed" &&
		!isSidebarOverlay()
	) {
		playFolderEntrance(host);
	}
};

export { renderSidebar };

import { createCard } from "../../../components/bm-card/bm-card.js";

const renderSidebar = (data) => {
	const sidebar = document.getElementById("sidebar-folders");
	const fragment = document.createDocumentFragment();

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

	for (const item of sidebarFolders) {
		fragment.appendChild(createCard("folder", item));
	}

	[...fragment.children].forEach((card, index) => {
		card.style.setProperty("--item-index", index);
	});
	sidebar.replaceChildren(fragment);
};

export { renderSidebar };

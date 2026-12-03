const fill = (id, nodes) => {
	if (nodes) document.getElementById(id).replaceChildren(...nodes);
};

export const createView = (ctx) => {
	ctx.on("view:leave", () => {
		document.getElementById("content")?.removeAttribute("data-page-changing");
	});

	const showView = ({ content = [], breadcrumbs = [], ...patch } = {}) => {
		const viewId = ctx.nextView(patch);
		fill("content", content);
		fill("breadcrumbs", breadcrumbs);
		return viewId;
	};

	const updateView = (viewId, { content, breadcrumbs } = {}) => {
		if (!ctx.isCurrentView(viewId)) return false;
		fill("content", content);
		fill("breadcrumbs", breadcrumbs);
		return true;
	};

	const isCurrentView = (viewId) => ctx.isCurrentView(viewId);

	return { showView, updateView, isCurrentView };
};

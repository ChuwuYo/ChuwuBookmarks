import "./assets/components/index.js";
import { CoreContext } from "./assets/js/modules/core.js";
import { IntentPlugin } from "./assets/js/modules/listener/index.js";
import { FontSlicePlugin } from "./assets/js/modules/loader/font-slices.js";
import { DataLoaderPlugin } from "./assets/js/modules/loader/index.js";
import { HomeAnimationPlugin } from "./assets/js/modules/render/home.js";
import { RendererPlugin } from "./assets/js/modules/render/index.js";
import { ThemePlugin } from "./assets/js/modules/render/theme.js";
import { SearchWorkerPlugin } from "./assets/js/modules/search/index.js";
import { readSearchState } from "./assets/js/modules/utils/url-state.js";

const ctx = new CoreContext();

ctx
	.use(HomeAnimationPlugin)
	.use(FontSlicePlugin)
	.use(RendererPlugin)
	.use(DataLoaderPlugin)
	.use(SearchWorkerPlugin)
	.use(ThemePlugin)
	.use(IntentPlugin);

const bootState = readSearchState();
ctx.emit("app:boot", bootState);

if (document.readyState === "loading") {
	document.addEventListener(
		"DOMContentLoaded",
		() => ctx.emit("app:ready", bootState),
		{ once: true },
	);
} else {
	ctx.emit("app:ready", bootState);
}

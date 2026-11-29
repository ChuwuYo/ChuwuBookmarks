import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../..",
);
const readRootFile = (relativePath) =>
	readFileSync(path.join(ROOT, relativePath), "utf8");

const collectStaticModules = (entry) => {
	const visited = new Set();
	const queue = [entry];
	const importPattern =
		/(?:import|export)\s+(?:[^"']*?\s+from\s+)?["'](\.[^"']+)["']/g;

	while (queue.length) {
		const current = queue.shift();
		if (visited.has(current)) continue;
		visited.add(current);
		const source = readRootFile(current);
		for (const match of source.matchAll(importPattern)) {
			const next = path.posix.normalize(
				path.posix.join(path.posix.dirname(current), match[1]),
			);
			queue.push(next);
		}
	}
	return [...visited].sort();
};

describe("index.html integrity contracts", () => {
	const html = readRootFile("index.html");

	it("matches the inline theme script SHA-256 hash declared in meta CSP", () => {
		const head = /<head>([\s\S]*?)<\/head>/.exec(html);
		assert.ok(head, "Expected a <head> block");
		// 只允许主题脚本一个内联脚本
		const inlineScripts = [
			...head[1].matchAll(/<script>([\s\S]*?)<\/script>/g),
		];
		assert.equal(
			inlineScripts.length,
			1,
			"Expected exactly one inline script in <head>",
		);

		const cspMeta =
			/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*>/i.exec(html);
		assert.ok(cspMeta, "Expected a meta Content-Security-Policy");
		const cspContent = /content="([^"]*)"/i.exec(cspMeta[0])?.[1] ?? "";
		const scriptSrc = /script-src\s+([^;]*)/.exec(cspContent)?.[1] ?? "";
		const allowedHashes = new Set(
			[...scriptSrc.matchAll(/'sha256-([^']+)'/g)].map((match) => match[1]),
		);
		assert.ok(allowedHashes.size > 0, "Expected a sha256 token in script-src");

		const themeHash = createHash("sha256")
			.update(inlineScripts[0][1], "utf8")
			.digest("base64");
		assert.ok(
			allowedHashes.has(themeHash),
			`script-src is missing sha256-${themeHash}`,
		);
	});

	it("keeps modulepreload links in sync with the static import graph of script.js", () => {
		const preloads = [
			...html.matchAll(/<link\s+rel="modulepreload"\s+href="([^"]+)"/g),
		]
			.map((match) => match[1])
			.sort();
		for (const href of preloads) {
			assert.ok(
				existsSync(path.join(ROOT, href)),
				`Missing preloaded module: ${href}`,
			);
		}
		assert.deepEqual(preloads, collectStaticModules("script.js"));
	});

	it("keeps inline JSON-LD synchronized with structured-data.json", () => {
		const ldMatch =
			/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
		assert.ok(ldMatch, "Expected an inline application/ld+json script");
		const inlineJson = JSON.parse(ldMatch[1]);
		const fileJson = JSON.parse(readRootFile("structured-data.json"));
		assert.deepEqual(inlineJson, fileJson);
	});
});

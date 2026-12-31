// The links taken, and the ones that must not be.
import assert from "node:assert/strict";
import { it } from "node:test";
import { parseLink, pathIn } from "../../src/install/link.ts";

const GIST = "0123456789abcdef0123456789abcdef";
const folder = (path = "", ref = "HEAD") => ({ kind: "folder", repo: { owner: "a", name: "b.vsix", ref }, path });

it("takes Marketplace and GitHub links apart", () => {
	const links: [string, unknown][] = [
		[
			" https://marketplace.visualstudio.com/items?itemName=azemoh.one-monokai&ssr=false#overview\n",
			{ kind: "extension", id: "azemoh.one-monokai" },
		],
		["https://vscodethemes.com/e/A.sea", { kind: "extension", id: "A.sea" }],
		["https://vscodethemes.com/e/A.sea/deep-sea?x=1", { kind: "extension", id: "A.sea", theme: "deep-sea" }],
		["https://github.com/a/b.vsix", folder()],
		[`https://gist.github.com/ana/${GIST}`, { kind: "gist", id: GIST }],
		[`https://gist.github.com/${GIST}#file-sea-json`, { kind: "gist", id: GIST, file: "sea-json" }],
		[`https://gist.githubusercontent.com/ana/${GIST}/raw/x/sea.json`, { kind: "gist", id: GIST, file: "sea.json" }],
		["http://www.github.com/a/b.vsix.git", folder()],
		["https://github.com/a/b.vsix/?tab=readme#install", folder()],
		["https://github.com/a/b.vsix/tree/main", folder("", "main")],
		["https://github.com/a/b.vsix/tree/v1.0/Deep%20Sea/", folder("Deep Sea", "v1.0")],
		["https://github.com/a/b.vsix/blob/main/themes/x.json", { ...folder("themes/x.json", "main"), kind: "file" }],
	];
	for (const [text, link] of links) assert.deepEqual(parseLink(text), link, text);
});

it("refuses every other link", () => {
	for (const text of [
		"",
		"azemoh.one-monokai",
		"file:///etc/passwd",
		"https://example.com/a/b",
		"https://github.com.example.com/a/b",
		"https://github.com@example.com/a/b",
		"https://gist.github.com/a/b",
		"https://github.com/a",
		"https://github.com/a/b/issues/1",
		"https://github.com/a/b/blob/main/README.md",
		"https://github.com/a/..%2F..",
		"https://github.com/a%2Fc/b",
		"https://github.com/a/b/tree/..%2Fx",
		"https://github.com/a/b/tree/main/..%2F..%2Fc",
		"https://github.com/a/b/tree/main/%ff",
		"https://marketplace.visualstudio.com/items?itemName=../x.y",
		"https://vscodethemes.com/",
		"https://vscodethemes.com/e/sea",
		"https://vscodethemes.com/e/A.sea/deep-sea/open",
		"https://vscodethemes.com/e/..%2FA.sea",
		"https://images.vscodethemes.com/e/A.sea",
		"https://marketplace.visualstudio.com/items",
		"https://marketplace.visualstudio.com/publishers/azemoh",
	])
		assert.equal(parseLink(text), undefined, text);
});

it("keeps paths in the repo", () => {
	assert.equal(pathIn("a/b", "./themes//x.json"), "a/b/themes/x.json");
	assert.equal(pathIn("a/b", "..\\x.json"), "a/x.json");
	assert.equal(pathIn("a", "../../x.json"), undefined);
	assert.equal(pathIn("", "..\\x.json"), undefined);
	assert.equal(pathIn("", "\ud800.json"), undefined);
});

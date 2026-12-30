// The rules made for names: no name gets out of its quotes, and each finds the rows it is of.
import assert from "node:assert/strict";
import { it } from "node:test";
import { quoted, rulesFor } from "../../src/icons/css.ts";
import { fitting } from "../../src/icons/kept.ts";
import { tabPath } from "../../src/icons/page-files.ts";

it("keeps any name inside its quotes", () => {
	assert.equal(quoted("a b.ts"), `"a b.ts"`);
	assert.equal(quoted(`"]{}*{color:red}`), `"\\22 ]{}*{color:red}"`);
	assert.equal(quoted("a\\"), `"a\\5c "`);
	assert.equal(quoted("a\nb\0"), `"a\\a b\\fffd "`);
	assert.equal(quoted("</style>"), `"\\3c /style\\3e "`);
});

it("gives a file one rule and a folder two, and none where the set has no icon", () => {
	const row = { kind: "row" } as const;
	assert.deepEqual(rulesFor({ name: "a.ts", folder: false, at: row }, { icon: 3, open: 3 }), [
		{ selector: `[data-files-entry="a.ts"]`, slot: "file", icon: 3 },
	]);
	assert.deepEqual(rulesFor({ name: "src", folder: true, at: row }, { icon: 4, open: -1 }), [
		{ selector: `[data-files-entry="src"]`, slot: "folder", icon: 4 },
	]);
	assert.deepEqual(rulesFor({ name: "a.ts", folder: false, at: row }, { icon: -1, open: -1 }), []);
});

it("tells a file in a folder the set names from others of its name", () => {
	const found = { icon: 1, open: 1, under: [{ folder: ".github", icon: 2, open: 2 }] };
	assert.deepEqual(
		rulesFor({ name: "Bot.yml", folder: false, at: { kind: "row" } }, found).map(({ selector, icon }) => [
			selector,
			icon,
		]),
		[
			[`[data-files-entry="Bot.yml"]`, 1],
			[`[data-files-entry="Bot.yml"][data-id$="/.github/Bot.yml" i]`, 2],
			[`[data-files-entry="Bot.yml"][data-id$="\\5c .github\\5c Bot.yml" i]`, 2],
		],
	);
	const at = (path: string) =>
		rulesFor({ name: "Bot.yml", folder: false, at: { kind: "path", attribute: "data-x", value: path, path } }, found);
	assert.deepEqual(at("a/.GitHub/Bot.yml"), [{ selector: `[data-x="a/.GitHub/Bot.yml"]`, slot: "file", icon: 2 }]);
	assert.deepEqual(at(".github/Bot.yml")[0]?.icon, 2);
	assert.deepEqual(at("a.github/Bot.yml")[0]?.icon, 1);
	assert.deepEqual(at("a\\.github\\Bot.yml")[0]?.icon, 2);
});

it("reads the path of a file's tab", () => {
	assert.equal(tabPath("side:pi.files.file/machine/Users/a%20b/c%2523.ts"), "Users/a b/c%23.ts");
	assert.equal(tabPath("side:pi.files.file/machine/%E0"), undefined);
	assert.equal(tabPath("side:pi.files.file/machine"), undefined);
});

it("keeps the names met last, with their icons, for as many as fit", () => {
	const names = [
		["fa", { icon: 1, open: 1 }],
		["fb", { icon: 2, open: 2 }],
		["fc", { icon: 1, open: 1 }],
	] as const;
	const icons = [
		[1, "x".repeat(500)],
		[2, "y".repeat(500)],
	] as const;
	const kept = { rev: "r", light: false, names, icons };
	assert.deepEqual(fitting(kept, 10_000).names, names);
	assert.deepEqual(fitting(kept, 900), { ...kept, names: [names[0], names[2]], icons: [icons[0]] });
});

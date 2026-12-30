// Which icon a name gets, in VS Code's order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { endingsOf, lookupIn } from "../../src/icons/lookup.ts";
import type { Pack, Side } from "../../src/icons/pack.ts";

const EMPTY: Side = { fileNames: [], fileExtensions: [], languageIds: [], folderNames: [], folderNamesExpanded: [] };

const pack = (dark: Partial<Side>, light: Partial<Side> = {}): Pack => ({
	icons: [],
	fonts: [],
	dark: { ...EMPTY, ...dark },
	light: { ...EMPTY, ...light },
});

const SET = pack(
	{
		file: 0,
		folder: 1,
		folderExpanded: 2,
		fileNames: [
			["package.json", 10],
			[".github/bot.yml", 11],
			["__proto__", 12],
		],
		fileExtensions: [
			["test.ts", 20],
			["gitignore", 21],
		],
		languageIds: [
			["typescript", 30],
			["json", 31],
			["dockerfile", 32],
		],
		folderNames: [
			["src", 40],
			["docs", 41],
			[".github/bot", 42],
		],
		folderNamesExpanded: [["src", 50]],
	},
	{ folder: 61, fileExtensions: [["test.ts", 60]] },
);

it("takes the whole name, the longest ending, the language, then any file's", () => {
	const look = lookupIn(SET, false);
	const icon = (name: string) => look(name, false).icon;
	assert.equal(icon("Package.JSON"), 10);
	assert.equal(icon("a.b.test.ts"), 20);
	assert.equal(icon("a.ts"), 30);
	assert.equal(icon("other.json"), 31);
	assert.equal(icon(".gitignore"), 21);
	assert.equal(icon("Dockerfile"), 32);
	assert.equal(icon("LICENSE"), 0);
	assert.equal(icon("__proto__"), 12);
	assert.equal(icon("constructor"), 0);
	assert.deepEqual(endingsOf(".a.b.c"), ["a.b.c", "b.c", "c"]);
});

it("has a folder's icon closed and open", () => {
	const look = lookupIn(SET, false);
	assert.deepEqual(look("SRC", true), { icon: 40, open: 50 });
	assert.deepEqual(look("docs", true), { icon: 41, open: 2 });
	assert.deepEqual(look("other", true), { icon: 1, open: 2 });
	assert.deepEqual(lookupIn(pack({ folderNames: [["src", 4]] }), false)("src", true), { icon: 4, open: 4 });
});

it("says which icon it has in a folder the set names", () => {
	const look = lookupIn(SET, false);
	assert.deepEqual(look("Bot.yml", false), { icon: 0, open: 0, under: [{ folder: ".github", icon: 11, open: 11 }] });
	assert.deepEqual(look("bot", true).under, [{ folder: ".github", icon: 42, open: 2 }]);
});

it("has light mode's icons over the others", () => {
	const look = lookupIn(SET, true);
	assert.equal(look("a.test.ts", false).icon, 60);
	assert.equal(look("package.json", false).icon, 10);
	assert.deepEqual(look("other", true), { icon: 61, open: 2 });
});

it("says when it has none", () => {
	assert.deepEqual(lookupIn(pack({}), false)("a.ts", false), { icon: -1, open: -1 });
	assert.deepEqual(lookupIn(pack({}), false)("src", true), { icon: -1, open: -1 });
});

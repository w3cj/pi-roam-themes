// The icons of sessions and projects: the ones names say, the rules that draw them, and a set's icons by name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { iconsNamed } from "../../src/icons/listing.ts";
import { ICON_COLORS } from "../../src/row-icons/contract.ts";
import { COLOR_CSS, rowRule } from "../../src/row-icons/css.ts";
import { LINE_ICONS } from "../../src/row-icons/line-icons.ts";
import { linesNamed } from "../../src/row-icons/search.ts";
import { suggestedIcon, SUGGESTED } from "../../src/row-icons/suggest.ts";

it("takes a session's icon from whole words of its name, what it is about first", () => {
	const expected = {
		"Fix the login bug": "bug-report",
		"Fix the login": "lock",
		"Fix the header": "build",
		"Write docs": "menu-book",
		"RELEASE 0.2": "rocket-launch",
		"e2e-tests": "science",
		"Add a dark theme": "palette",
		Debugging: undefined,
		"Contested documents": undefined,
		"New session": undefined,
		constructor: undefined,
		"": undefined,
	};
	for (const [name, icon] of Object.entries(expected)) assert.equal(suggestedIcon(name), icon, name);
});

it("suggests only icons there are, and has each word once", () => {
	const ids = new Set(LINE_ICONS.map(({ id }) => id));
	const words = SUGGESTED.flatMap(([, list]) => list.split(" "));
	assert.deepEqual(
		SUGGESTED.filter(([icon]) => !ids.has(icon)),
		[],
	);
	assert.deepEqual(
		words.filter((word, at) => words.indexOf(word) !== at),
		[],
	);
	assert.equal(ids.size, LINE_ICONS.length);
});

it("finds the built-in icons by the start of their words", () => {
	const ids = (text: string) => linesNamed(text).map(({ id }) => id);
	assert.equal(ids(" ").length, LINE_ICONS.length);
	assert.equal(ids("bug")[0], "bug-report");
	assert.equal(ids("Test tu")[0], "science");
	assert.deepEqual(ids("ocket"), []);
});

it("draws a row's icon, whatever its id is, and none it has no drawing for", () => {
	const look = { kind: "line", id: "bug-report", color: "red" } as const;
	const session = rowRule({ workspace: `a"]{}`, session: true }, look);
	assert.ok(
		session?.startsWith(`[data-coding-row="a\\22 ]{}"]{--cj-themes-row-background:${COLOR_CSS.red};`),
		session,
	);
	assert.ok(
		rowRule({ workspace: "a", session: false }, look)?.startsWith(`[data-coding-row="a"],[data-coding-fold="a"]{`),
	);
	assert.equal(rowRule({ workspace: "a", session: true }, { ...look, id: "gone" }), undefined);
	assert.ok(ICON_COLORS.every((color) => COLOR_CSS[color] !== ""));
});

it("lists a set's icons by name, the best first, without the open and light ones", () => {
	const names = ["file_type_rust", "folder-src", "folder-src-open", "_R_light", "file_type_trust", "rustfmt", "light"];
	const icons = names.map((name) => ({ name }));
	const titles = (text: string) => iconsNamed(icons, text).map(({ title }) => title);
	assert.deepEqual(titles(""), ["light", "rust", "rustfmt", "src folder", "trust"]);
	assert.deepEqual(titles("rust"), ["rust", "rustfmt", "trust"]);
	assert.deepEqual(titles("src fold"), ["src folder"]);
	assert.deepEqual(iconsNamed(icons, "src"), [{ id: 1, title: "src folder" }]);
});

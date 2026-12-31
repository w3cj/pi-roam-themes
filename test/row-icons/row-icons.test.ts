// The icons of sessions and projects: the rules that draw them, and a set's icons by name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { iconsNamed } from "../../src/icons/listing.ts";
import { CODICONS } from "../../src/interface-icons/drawings.ts";
import { shownInterface } from "../../src/interface-icons/shown.ts";
import { ICON_COLORS } from "../../src/row-icons/contract.ts";
import { COLOR_CSS, rowRule } from "../../src/row-icons/css.ts";
import { LINE_DRAWINGS } from "../../src/row-icons/drawings.ts";
import { ICON_WORDS } from "../../src/row-icons/icon-words.ts";
import { linesNamed } from "../../src/row-icons/search.ts";

it("finds the built-in icons by the start of their words", () => {
	const ids = (text: string) => linesNamed(text).map(({ id }) => id);
	assert.equal(ids(" ").length, ICON_WORDS.length);
	assert.equal(ids("bug")[0], "bug-report");
	assert.equal(ids("Test tu")[0], "science");
	// Technologies are found by their name too.
	assert.equal(ids("kuber")[0], "deployed-code");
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
	assert.match(rowRule({ workspace: "a", session: true }, { ...look, color: "faint" }) ?? "", /currentColor 45%/);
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

it("draws an icon as the picked interface icons have it, else its own way", () => {
	const look = { kind: "line", id: "chat-bubble", color: "default" } as const;
	const row = { workspace: "a", session: true };
	const draws = (id: string, drawing: string | undefined) =>
		rowRule(row, { ...look, id })?.includes(encodeURIComponent(`"${drawing}"`));
	assert.ok(draws("chat-bubble", LINE_DRAWINGS["chat-bubble"]));
	shownInterface.use({ comment: "M0 0L9 9Z", bug: "M1 1L9 9Z", "symbol-method": "M2 2L9 9Z" });
	assert.ok(draws("chat-bubble", "M0 0L9 9Z"));
	assert.ok(draws("bug-report", "M1 1L9 9Z"));
	// VS Code's where the set has none, or where it was chosen by its looks.
	assert.ok(draws("science", CODICONS.beaker));
	assert.ok(draws("deployed-code", CODICONS["symbol-method"]));
	// Its own where nothing matches, thinner.
	assert.ok(draws("bakery-dining", LINE_DRAWINGS["bakery-dining"]));
	assert.match(rowRule(row, { ...look, id: "bakery-dining" }) ?? "", /stroke-width/);
	shownInterface.use(undefined);
	assert.doesNotMatch(rowRule(row, { ...look, id: "bakery-dining" }) ?? "", /stroke-width/);
});

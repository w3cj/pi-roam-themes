// The person's own colors: which are used, over which themes, and what follows from them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { sheetFor, tokensOf } from "../../src/apply/css.ts";
import { pageColors } from "../../src/apply/page-colors.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { withOverrides } from "../../src/overrides/apply.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../../src/overrides/keys.ts";
import { readOverrides } from "../../src/overrides/read.ts";
import type { ThemeColors } from "../../src/palette.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const read = readTheme(JSON.stringify(ABYSS));
assert.ok(read.kind === "theme");
const { palette, editor, terminal } = read;
const theme: ThemeColors = { palette, editor, terminal };
const old: ThemeColors = { palette };

const over = (colors: object, tokens: object = {}, base = theme) =>
	withOverrides(
		base,
		["Abyss Walk"],
		readOverrides(
			JSON.stringify({ "workbench.colorCustomizations": colors, "editor.tokenColorCustomizations": tokens }),
		).overrides,
	);
const tokens = (colors: object, code?: object) => {
	const drawn = over(colors, code);
	return tokensOf(drawn.palette, drawn.given);
};

it("documents each color, and has each it documents", () => {
	const docs = readFileSync(new URL("../../docs/overrides.md", import.meta.url), "utf8");
	const [page = "", code = ""] = docs.split("## Colors of the page")[1]?.split("## Colors of code") ?? [];
	const names = (text: string) => [...text.matchAll(/`([a-zA-Z.]+)`/g)].map(([, name = ""]) => name);
	const table = page.split("\n").filter((line) => line.startsWith("| `"));
	const listed = table.flatMap((line) => names(line.split("|")[1] ?? ""));
	assert.deepEqual(listed.toSorted(), Object.keys(COLOR_KEYS).toSorted());
	for (const name of Object.keys(TOKEN_KEYS)) assert.ok(names(code).includes(name), name);
});

it("changes nothing without any", () => {
	assert.equal(over({}), theme);
	assert.equal(over({ "[Other]": { foreground: "#ff0000" } }), theme);
	assert.equal(over({ foreground: "red" }), theme);
});

it("uses each color as it is given, also one that is hard to read", () => {
	for (const [name, sets] of Object.entries({ ...COLOR_KEYS, ...TOKEN_KEYS })) {
		const drawn = name in TOKEN_KEYS ? over({}, { [name]: "#010203" }) : over({ [name]: "#010203" });
		const sheet = sheetFor({ dark: drawn, light: undefined });
		assert.ok(sheet.includes("#010203"), name);
		if (sets.palette !== undefined) assert.equal(drawn.palette[sets.palette], "#010203", name);
		if (sets.editor !== undefined) assert.equal(drawn.editor?.[sets.editor], "#010203", name);
	}
	assert.equal(tokens({ "panel.border": "#ff0000" })["border-secondary"], "#ff0000");
	assert.equal(tokens({ "textButton.foreground": "#010101" })["text-information"], "#010101");
	const red = sheetFor({ dark: over({ "terminal.ansiBlack": "#010101" }), light: undefined });
	assert.doesNotMatch(red, /--cj-themes-readable-0:/);
});

it("lets a theme's own win, whatever its capitals and its place", () => {
	const colors = {
		"[ABYSS walk]": { foreground: "#aaaaaa" },
		"[a][b]": { foreground: "#bbbbbb" },
		foreground: "#cccccc",
	};
	assert.equal(over(colors).palette.foreground, "#aaaaaa");
	assert.equal(
		withOverrides(theme, ["B"], readOverrides(JSON.stringify({ "workbench.colorCustomizations": colors })).overrides)
			.palette.foreground,
		"#bbbbbb",
	);
});

it("has what is worked out from a color follow it", () => {
	const changed = tokens({ "button.background": "#336699" });
	assert.equal(changed["background-fill-primary"], "#336699");
	assert.notEqual(changed["background-fill-primary-hover"], tokensOf(palette)["background-fill-primary-hover"]);
	// Parts that are the page's black go with it, others stay.
	const page = over({ "editor.background": "#101820" });
	assert.equal(page.editor?.tabBand, "#101820");
	assert.equal(page.terminal?.background, "#101820");
	assert.equal(page.palette.surface, palette.surface);
	assert.equal(over({ foreground: "#cccccc" }).terminal?.foreground, "#cccccc");
});

it("lays a see-through color over what is behind it", () => {
	assert.equal(over({ "input.border": "#ffffff80", "editor.background": "#000000" }).editor?.inputBorder, "#808080");
	assert.equal(
		over({ "terminal.background": "#ffffff", "terminal.selectionBackground": "#00000080" }).terminal?.selection,
		"#7f7f7f",
	);
});

it("works over a theme saved before it had all its colors, and gives it only what is set", () => {
	assert.equal(over({}, {}, old), old);
	const drawn = over({ "input.background": "#202020" }, { strings: "#00ff00" }, old);
	assert.deepEqual(pageColors(drawn), { "--cj-themes-input": "#202020" });
	assert.equal(drawn.palette.codeString, "#00ff00");
	const dressed = over({ "terminal.ansiRed": "#ff0000" }, {}, old);
	assert.equal(dressed.terminal?.ansi[1], "#ff0000");
	assert.equal(dressed.terminal?.ansi.length, 16);
});

it("tells what isn't used, by its line, and uses the rest", () => {
	const text = `{
	"workbench.colorCustomizations": {
		"foreground": "#fff", // fine
		"foregroud": "#fff",
		"focusBorder": "red;}body{display:none",
		"[Abyss Walk]": "#fff",
		"constructor": "#fff",
	},
	"editor.tokenColorCustomizations": { "comments": { "foreground": "#123456", "fontStyle": "italic" }, "textMateRules": [] },
	"editor.fontSize": 12,
}`;
	const { overrides, problems, broken } = readOverrides(text);
	assert.equal(broken, undefined);
	assert.deepEqual(
		problems.map(({ line, kind, name }) => `${line} ${kind} ${name}`),
		[
			"4 unknownColor foregroud",
			"5 notColor focusBorder",
			"6 notObject [Abyss Walk]",
			"7 unknownColor constructor",
			"9 unknownColor textMateRules",
			"10 unknownName editor.fontSize",
		],
	);
	assert.deepEqual(
		overrides.map(({ color }) => color),
		["#fff", "#123456"],
	);
	assert.equal(readOverrides("{ no").broken?.problem, "name");
	assert.equal(readOverrides("[]").broken?.problem, "notObject");
	assert.deepEqual(readOverrides("  "), { overrides: [], problems: [] });
});

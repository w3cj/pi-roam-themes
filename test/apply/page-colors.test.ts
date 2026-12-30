// The contract other plugins read: its names, their documentation, and nothing for themes that lack the colors.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { sheetFor, tokensOf } from "../../src/apply/css.ts";
import { pageColors } from "../../src/apply/page-colors.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const theme = readTheme(JSON.stringify(ABYSS));
assert.ok(theme.kind === "theme");
const { palette, editor, terminal } = theme;

it("documents each property, and has each it documents", () => {
	const docs = readFileSync(new URL("../../docs/development.md", import.meta.url), "utf8");
	const documented = new Set((docs.match(/`--cj-themes-[a-z0-9-]+`/g) ?? []).map((name) => name.slice(1, -1)));
	const names = Object.keys(pageColors(theme)).filter((name) => !/terminal-\d+$/.test(name));
	assert.deepEqual([...documented].filter((name) => !/terminal-\d+$/.test(name)).toSorted(), names.toSorted());
	for (const index of [0, 15]) assert.ok(documented.has(`--cj-themes-terminal-${index}`));
});

it("puts them beside the tokens, in the theme's mode only", () => {
	const css = sheetFor({ dark: { palette, editor, terminal }, light: { palette } });
	const [dark = "", light = ""] = ["dark", "light"].map((mode) =>
		css.split("\n").find((line) => line.startsWith(`:root:root[data-color-scheme="${mode}"]{`)),
	);
	assert.ok(dark.includes(`--cj-themes-text:${editor.text}`));
	assert.ok(dark.includes(`--cj-themes-terminal-1:${terminal.ansi[1]}`));
	assert.ok(!light.includes("--cj-themes-"));
	// The plugin's own look is the same with them and without.
	for (const [name, value] of Object.entries(tokensOf(palette)))
		for (const mode of [dark, light]) assert.ok(mode.includes(`--semantic-color-${name}:${value}`), name);
	assert.ok(!Object.values(tokensOf(palette)).some((value) => value.includes("--cj-themes-")));
});

it("gives none for a theme saved without them", () => {
	assert.deepEqual(pageColors({ palette }), {});
	assert.doesNotMatch(sheetFor({ dark: { palette }, light: undefined }), /cj-themes/);
});

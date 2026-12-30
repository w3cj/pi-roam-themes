// The rules that put the theme's terminal colors in place of Pi Roam's. The page test sees them drawn.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import type { ThemeColors } from "../../src/palette.ts";
import { piPalette } from "../../src/terminal/pi-palette.ts";
import { terminalPalette, terminalRules } from "../../src/terminal/terminal-css.ts";
import { ABYSS } from "../fixtures/abyss.ts";

function themeOf(colors: object) {
	const theme = readTheme(JSON.stringify({ colors }));
	assert.ok(theme.kind === "theme");
	return theme;
}
const dark = themeOf({ ...ABYSS.colors, "terminal.ansiBlack": "#000000" });
const light = themeOf({ "editor.background": "#ffffff" });
const old: ThemeColors = { palette: dark.palette };
const found = (rules: string) =>
	[...rules.matchAll(/span\[style\^="color: (rgb\([^)]*\))"\]\{/g)].map(([, rgb]) => rgb);

it("has a rule for each of the 16, in both modes", () => {
	const both = found(terminalRules([dark, light]));
	assert.equal(both.length, 32);
	assert.equal(new Set(both).size, 32);
	assert.equal(found(terminalRules([dark, undefined])).length, 16);
});

it("leaves terminals as they are for a theme saved without the colors", () => {
	assert.equal(terminalRules([old, undefined]), "");
	assert.deepEqual(terminalPalette(old, ":root"), []);
});

it("leaves the colors Pi Roam draws alike, on a mid-gray page, as they are", () => {
	const gray = themeOf({ "editor.background": "#b8b8b8" });
	const theirs = piPalette(gray.palette);
	// Its black and all the bright ones but white.
	assert.equal(new Set(theirs).size, 10);
	const rules = terminalRules([gray, undefined]);
	assert.equal(found(rules).length, 9);
	assert.match(rules, /--cj-themes-terminal-1,/);
	assert.doesNotMatch(rules, /--cj-themes-terminal-(0|9),/);
});

it("draws black text on black so that it can be read, and black behind text as black", () => {
	const [screen = ""] = terminalPalette(dark, ":root");
	assert.match(screen, /--cj-themes-readable-0:#808080/);
	assert.doesNotMatch(screen, /--cj-themes-readable-1:/);
	assert.match(
		terminalRules([dark, undefined]),
		/:not\(\[style\*="background"\]\)\{color:var\(--cj-themes-readable-0,/,
	);
});

it("falls back to Pi Roam's own color in a mode without a theme", () => {
	const [first = ""] = piPalette(dark.palette);
	assert.ok(terminalRules([dark, undefined]).includes(`{color:var(--cj-themes-terminal-0,${first})!important}`));
});

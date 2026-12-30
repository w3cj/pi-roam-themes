// The terminal's colors: the theme's keys, then those of its code and marks that come nearest.
import assert from "node:assert/strict";
import { it } from "node:test";
import { bundledThemes } from "shiki/themes";
import { contrast } from "../../src/color.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";

function terminalOf(file: object) {
	const theme = readTheme(JSON.stringify(file));
	assert.ok(theme.kind === "theme");
	return theme.terminal;
}

it("takes the theme's own as they are, also black on black", () => {
	const terminal = terminalOf({
		colors: {
			"editor.background": "#000000",
			"terminal.background": "#0a0a0a",
			"terminal.foreground": "#c0c0c0",
			"terminal.selectionBackground": "#ffffff30",
			"terminalCursor.foreground": "#ffcc66",
			"terminal.ansiBlack": "#000000",
			"terminal.ansiRed": "#ff5566",
			"terminal.ansiBrightRed": "#ff8899",
		},
	});
	assert.equal(terminal.background, "#0a0a0a");
	assert.equal(terminal.foreground, "#c0c0c0");
	assert.equal(terminal.selection, "#383838");
	assert.equal(terminal.cursor, "#ffcc66");
	assert.equal(terminal.ansi[0], "#000000");
	assert.equal(terminal.ansi[1], "#ff5566");
	assert.equal(terminal.ansi[9], "#ff8899");
});

it("takes the code's nearest color where a key is missing", () => {
	const token = (scope: string, foreground: string) => ({ scope, settings: { foreground } });
	const { ansi } = terminalOf({
		colors: { "editor.background": "#101010", "editorError.foreground": "#ff6060" },
		tokenColors: [token("keyword", "#4488ff"), token("string", "#ee66ee"), token("comment", "#808080")],
	});
	assert.equal(ansi.length, 16);
	assert.equal(ansi[1], "#ff6060");
	assert.equal(ansi[4], "#4488ff");
	assert.equal(ansi[5], "#ee66ee");
	assert.equal(ansi[8], "#808080");
	// Nothing in the code is near cyan.
	assert.equal(ansi[6], "#29b8db");
});

it("stays on the page's side of light and dark, which is what programs are told", () => {
	const light = { "editor.background": "#ffffff", "terminal.background": "#101010" };
	assert.equal(terminalOf({ colors: light }).background, "#ffffff");
});

it("has a readable text, a cursor and a selection that show, with every theme Shiki bundles", async () => {
	for (const [name, load] of Object.entries(bundledThemes)) {
		const { background, foreground, cursor, selection } = terminalOf((await load()).default);
		assert.ok(contrast(foreground, background) >= 4.4, name);
		assert.ok(contrast(cursor, background) >= 1.5, name);
		assert.ok(contrast(selection, background) >= 1.1, `${name}: ${selection} on ${background}`);
		assert.ok(contrast(foreground, selection) >= 2.9, `${name}: ${foreground} on ${selection}`);
	}
});

// The colors for plugins that draw Pi Roam more like an editor: from the theme's keys where they work on Pi Roam's page.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { bundledThemes } from "shiki/themes";
import { contrast, type Hex } from "../../src/color.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { ThemeSchema } from "../../src/palette.ts";
import { ABYSS } from "../fixtures/abyss.ts";

function converted(file: object) {
	const theme = readTheme(JSON.stringify(file));
	assert.ok(theme.kind === "theme", JSON.stringify(theme));
	return theme;
}
const editorOf = (colors: object) => converted({ colors }).editor;

it("takes the theme's own, faded ones as they look", () => {
	const colors = {
		...ABYSS.colors,
		"sideBar.foreground": "#a0a0a0",
		"sideBarTitle.foreground": "#80f080",
		"sideBarSectionHeader.foreground": "#f08020",
		"list.hoverBackground": "#0c0e14",
		"input.border": "#ffffff20",
		"editorGroupHeader.tabsBackground": "#000000",
	};
	assert.deepEqual(editorOf(colors), {
		text: "#909090",
		textSidebar: "#a0a0a0",
		textQuiet: "#848484",
		textStrong: "#ffffff",
		rowSelected: "#101418",
		rowHover: "#0c0e14",
		// The rows' own fills would not show on the menu's ground.
		menuSelected: "#1e2226",
		input: "#000000",
		inputBorder: "#202020",
		bubble: "#101418",
		// VS Code's own gold.
		code: "#d7ba7d",
		codeBackground: "#1a1a1a",
		headingSidebar: "#80f080",
		headingSection: "#f08020",
		tabBand: "#000000",
		sidebar: "#000000",
		// Its borders are too colorful for every line.
		line: "#171717",
	});
});

it("works out all of them for a theme that sets none", () => {
	const editor = editorOf({ "editor.background": "#101010" });
	assert.equal(editor.text, "#ffffff");
	assert.equal(editor.textStrong, "#ffffff");
	assert.equal(editor.input, "#101010");
	assert.equal(editor.inputBorder, editor.line);
	assert.ok(contrast(editor.rowSelected, "#101010") > contrast(editor.rowHover, "#101010"));
});

it("leaves out a selection that is so vivid it needs a text of its own", () => {
	const light = {
		"editor.background": "#ffffff",
		foreground: "#616161",
		"list.activeSelectionBackground": "#0060c0",
		"list.activeSelectionForeground": "#ffffff",
		"tab.activeForeground": "#333333",
	};
	assert.equal(editorOf({ ...light, "list.inactiveSelectionBackground": "#e4e6f1" }).rowSelected, "#e4e6f1");
	const editor = editorOf(light);
	assert.equal(editor.rowSelected, "#e7e7e7");
	assert.equal(editor.textStrong, "#333333");
	// VS Code's own red on a light page.
	assert.equal(editor.code, "#a31515");
});

it("keeps a theme's neutral border, and takes its bubble and inline code", () => {
	const editor = editorOf({
		"editor.background": "#0d1117",
		"panel.border": "#30363d",
		"chat.requestBubbleBackground": "#20304080",
		"textPreformat.foreground": "#ffffffcc",
		"textPreformat.background": "#ffffff20",
	});
	assert.equal(editor.line, "#30363d");
	assert.equal(editor.bubble, "#17212c");
	assert.equal(editor.codeBackground, "#2b2f34");
	assert.equal(editor.code, "#d5d5d6");
});

describe("each theme Shiki bundles", async () => {
	for (const [name, load] of Object.entries(bundledThemes)) {
		const { default: file } = await load();
		it(`${name}: is readable, and its rows show`, () => {
			const { palette, editor, terminal, mode } = converted(file);
			assert.equal(checkValue(ThemeSchema, { id: "a", name, mode, palette, editor, terminal }), undefined);
			const reads = (text: Hex, ground: Hex, least = 4.4) =>
				assert.ok(contrast(text, ground) >= least, `${text} on ${ground}: ${contrast(text, ground).toFixed(2)}`);
			const { background, surface, raised } = palette;
			const { rowSelected, rowHover, menuSelected, input, bubble, tabBand, sidebar } = editor;
			for (const ground of [background, surface, raised, rowSelected, rowHover, input, bubble, tabBand, sidebar])
				for (const text of [editor.text, editor.textSidebar, editor.textQuiet, editor.textStrong])
					reads(text, ground);
			for (const text of [editor.text, editor.textStrong]) reads(text, menuSelected);
			for (const heading of [editor.headingSection, editor.headingSidebar]) reads(heading, sidebar);
			reads(editor.code, editor.codeBackground);
			assert.ok(contrast(rowSelected, background) >= 1.04);
			assert.ok(contrast(menuSelected, surface) >= 1.04);
			assert.ok(contrast(editor.textStrong, background) >= contrast(editor.text, background));
		});
	}
});

// The colors of an editor's parts that the palette has no place for, for plugins that draw Pi Roam more like one. Each
// takes VS Code's key where the theme's color works on Pi Roam's page, which has one ground where VS Code has several.

import { contrast, type Hex, leastContrast, legible, mix, over, readableOn, shownOver } from "../color.ts";
import { type EditorColors, lineOf, type Palette } from "../palette.ts";

/** VS Code's own inline code, where a theme names none (`baseColors.ts` in its repo). */
const PREFORMAT = {
	dark: { text: "#d7ba7d", background: "#ffffff1a" },
	light: { text: "#a31515", background: "#0000001a" },
} as const;

export function editorColors(colors: Readonly<Record<string, unknown>>, palette: Palette): EditorColors {
	const { background, foreground, surface, raised } = palette;
	const shown = shownOver(colors, background);
	const readable = (color: Hex) => contrast(foreground, color) >= Math.min(4.5, contrast(foreground, background));
	/** A row's fill that shows on `ground` and leaves any text on it readable: a vivid one needs a text of its own. */
	const fill =
		(ground: Hex, least = 1.04) =>
		(color: Hex) =>
			readable(color) && contrast(color, ground) >= least && contrast(color, ground) <= 2;

	const rowSelected =
		shown("list.activeSelectionBackground", "list.inactiveSelectionBackground").find(fill(background)) ??
		mix(background, foreground, 0.12);
	const rowHover = shown("list.hoverBackground").find(fill(background)) ?? mix(background, rowSelected, 0.6);
	// Themes tint their menus otherwise than their lists: a list's fill can be about the menu's own.
	const menuSelected =
		shownOver(colors, surface)(
			"menu.selectionBackground",
			"list.activeSelectionBackground",
			"list.hoverBackground",
		).find(fill(surface, 1.08)) ?? mix(surface, foreground, 0.06);
	const bubble = shown("chat.requestBubbleBackground").find(fill(background)) ?? rowSelected;
	const input = shown("input.background").find(readable) ?? background;
	const tabBand = shown("editorGroupHeader.tabsBackground").find(readable) ?? background;
	const sidebar =
		shown("sideBar.background").find(
			(color) => readable(color) && [rowSelected, rowHover].every((row) => contrast(row, color) >= 1.04),
		) ?? background;

	/** Where any text may lie; the quiet one gives way to `text` on a menu's row, or it would hardly be quieter. */
	const quietGrounds = [background, surface, raised, rowSelected, rowHover, bubble, input, tabBand, sidebar] as const;
	const grounds = [...quietGrounds, menuSelected] as const;
	const text = legible(shown("foreground")[0] ?? foreground, grounds, 4.5);
	const strength = contrast(text, background);
	const textSidebar = legible(shown("sideBar.foreground")[0] ?? text, grounds, 4.5);
	const quiet = shown("descriptionForeground").find((color) => contrast(color, background) < strength);
	const textStrong =
		[...shown("list.activeSelectionForeground", "tab.activeForeground"), foreground].find(
			(color) => leastContrast(color, grounds) >= 4.5 && contrast(color, background) >= strength,
		) ?? text;

	const preformat = PREFORMAT[readableOn(background) === "#ffffff" ? "dark" : "light"];
	const codeBackground =
		shown("textPreformat.background")[0] ??
		over(preformat.background, background) ??
		mix(background, foreground, 0.1);
	const code = shownOver(colors, codeBackground)("textPreformat.foreground")[0] ?? preformat.text;

	// Fainter than the palette's where the theme sets no line that suits all of them, about as VS Code's own are.
	const border = borderIn(colors, background);
	const line =
		border !== undefined && lineOf({ ...palette, border }) === border ? border : mix(background, foreground, 0.09);

	return {
		text,
		textSidebar,
		textQuiet: legible(quiet ?? mix(text, background, 0.3), quietGrounds, 4.5),
		textStrong,
		rowSelected,
		rowHover,
		menuSelected,
		input,
		inputBorder: shown("input.border").find((color) => contrast(color, background) >= 1.1) ?? line,
		bubble,
		code: legible(code, [codeBackground], 4.5),
		codeBackground,
		headingSidebar: legible(shown("sideBarTitle.foreground")[0] ?? textSidebar, grounds, 4.5),
		headingSection: legible(shown("sideBarSectionHeader.foreground")[0] ?? textSidebar, grounds, 4.5),
		tabBand,
		sidebar,
		line,
	};
}

/** The theme's border that shows on the page, if it sets one. */
export function borderIn(colors: Readonly<Record<string, unknown>>, background: Hex): Hex | undefined {
	return shownOver(colors, background)(
		"panel.border",
		"sideBar.border",
		"editorGroup.border",
		"widget.border",
		"input.border",
	).find((color) => contrast(color, background) >= 1.15);
}

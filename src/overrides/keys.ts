// The colors a person can set over a theme's, by VS Code's own keys where one has the same single meaning, else by a
// name after what it colors. `docs/overrides.md` lists them; `test/overrides/keys.test.ts` keeps the two in step.

import type { EditorColors, Palette } from "../palette.ts";

/** What a color is laid over where it is see-through; the page's background where nothing is said. */
type Ground = "surface" | "codeBackground" | "terminal";

/** What a key sets: colors of the palette, of the editor's group and of the terminal, and what is worked out otherwise. */
export type Sets = {
	readonly palette?: keyof Palette;
	readonly editor?: keyof EditorColors;
	readonly terminal?: "background" | "foreground" | "cursor" | "selection" | number;
	/** Drawn as it is, where the plugin would work it out from others. */
	readonly given?: "line" | "action" | "rowSelected" | "rowHover";
	readonly on?: Ground;
};

const ANSI = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"] as const;

export const COLOR_KEYS: Readonly<Record<string, Sets>> = {
	"editor.background": { palette: "background" },
	foreground: { palette: "foreground", editor: "text" },
	"editor.foreground": { palette: "codeText" },
	descriptionForeground: { palette: "muted", editor: "textQuiet" },
	"textLink.foreground": { palette: "accent" },
	"textButton.foreground": { given: "action" },
	"button.background": { palette: "button" },
	"button.foreground": { palette: "buttonText" },
	"fill.secondary": { palette: "raised" },
	"menu.background": { palette: "surface" },
	"menu.selectionBackground": { editor: "menuSelected", on: "surface" },
	"panel.border": { palette: "border", editor: "line", given: "line" },
	focusBorder: { palette: "focus" },
	errorForeground: { palette: "negative" },
	"editorWarning.foreground": { palette: "warning" },
	"editorInfo.foreground": { palette: "information" },
	successForeground: { palette: "positive" },
	"list.activeSelectionBackground": { editor: "rowSelected", given: "rowSelected" },
	"list.activeSelectionForeground": { editor: "textStrong" },
	"list.hoverBackground": { editor: "rowHover", given: "rowHover" },
	"sideBar.background": { editor: "sidebar" },
	"sideBar.foreground": { editor: "textSidebar" },
	"sideBarTitle.foreground": { editor: "headingSidebar" },
	"sideBarSectionHeader.foreground": { editor: "headingSection" },
	"editorGroupHeader.tabsBackground": { editor: "tabBand" },
	"input.background": { editor: "input" },
	"input.border": { editor: "inputBorder" },
	"chat.requestBubbleBackground": { editor: "bubble" },
	"textPreformat.background": { editor: "codeBackground" },
	"textPreformat.foreground": { editor: "code", on: "codeBackground" },
	"terminal.background": { terminal: "background" },
	"terminal.foreground": { terminal: "foreground", on: "terminal" },
	"terminalCursor.foreground": { terminal: "cursor", on: "terminal" },
	"terminal.selectionBackground": { terminal: "selection", on: "terminal" },
	...Object.fromEntries(
		["", "Bright"].flatMap((bright, half) =>
			ANSI.map((name, index) => [
				`terminal.ansi${bright}${name}`,
				{ terminal: half * 8 + index, on: "terminal" } satisfies Sets,
			]),
		),
	),
};

/** The code's colors, by the simple names of `editor.tokenColorCustomizations`. */
export const TOKEN_KEYS: Readonly<Record<string, Sets>> = {
	comments: { palette: "codeComment" },
	strings: { palette: "codeString" },
	keywords: { palette: "codeKeyword" },
	numbers: { palette: "codeNumber" },
	types: { palette: "codeType" },
	functions: { palette: "codeFunction" },
	variables: { palette: "codeVariable" },
};

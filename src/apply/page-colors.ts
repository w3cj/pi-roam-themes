// The theme's other colors as custom properties, for plugins that draw Pi Roam more like an editor. The names are a
// contract (docs/development.md): one is never renamed nor its meaning changed.

import type { DrawnColors, EditorColors } from "../palette.ts";

const EDITOR: Readonly<Record<keyof EditorColors, `--cj-themes-${string}`>> = {
	text: "--cj-themes-text",
	textSidebar: "--cj-themes-text-sidebar",
	textQuiet: "--cj-themes-text-quiet",
	textStrong: "--cj-themes-text-strong",
	rowSelected: "--cj-themes-row-selected",
	rowHover: "--cj-themes-row-hover",
	menuSelected: "--cj-themes-menu-selected",
	input: "--cj-themes-input",
	inputBorder: "--cj-themes-input-border",
	bubble: "--cj-themes-bubble",
	code: "--cj-themes-code",
	codeBackground: "--cj-themes-code-background",
	headingSidebar: "--cj-themes-heading-sidebar",
	headingSection: "--cj-themes-heading-section",
	tabBand: "--cj-themes-tab-band",
	sidebar: "--cj-themes-sidebar",
	line: "--cj-themes-line",
};

/** By the property's name; none for a theme saved before the plugin read them. */
export function pageColors({ editor = {}, terminal }: DrawnColors): Readonly<Record<`--cj-themes-${string}`, string>> {
	return {
		...Object.fromEntries(
			Object.entries(EDITOR).flatMap(([name, property]) => {
				const color = editor[name as keyof EditorColors];
				return color === undefined ? [] : [[property, color]];
			}),
		),
		...(terminal === undefined
			? {}
			: {
					"--cj-themes-terminal-background": terminal.background,
					"--cj-themes-terminal-foreground": terminal.foreground,
					"--cj-themes-terminal-cursor": terminal.cursor,
					"--cj-themes-terminal-selection": terminal.selection,
					...Object.fromEntries(terminal.ansi.map((color, index) => [`--cj-themes-terminal-${index}`, color])),
				}),
	};
}

// The theme's other colors as custom properties, for plugins that draw Pi Roam more like an editor. The names are a
// contract (docs/development.md): one is never renamed nor its meaning changed.

import type { ThemeColors } from "../palette.ts";

/** By the property's name; none for a theme saved before the plugin read them. */
export function pageColors({ editor, terminal }: ThemeColors): Readonly<Record<`--cj-themes-${string}`, string>> {
	return {
		...(editor === undefined
			? {}
			: {
					"--cj-themes-text": editor.text,
					"--cj-themes-text-sidebar": editor.textSidebar,
					"--cj-themes-text-quiet": editor.textQuiet,
					"--cj-themes-text-strong": editor.textStrong,
					"--cj-themes-row-selected": editor.rowSelected,
					"--cj-themes-row-hover": editor.rowHover,
					"--cj-themes-menu-selected": editor.menuSelected,
					"--cj-themes-input": editor.input,
					"--cj-themes-input-border": editor.inputBorder,
					"--cj-themes-bubble": editor.bubble,
					"--cj-themes-code": editor.code,
					"--cj-themes-code-background": editor.codeBackground,
					"--cj-themes-heading-sidebar": editor.headingSidebar,
					"--cj-themes-heading-section": editor.headingSection,
					"--cj-themes-tab-band": editor.tabBand,
					"--cj-themes-sidebar": editor.sidebar,
					"--cj-themes-line": editor.line,
				}),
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

// What the agents read about themes and their colors, made from the plugin's own table and words.

import { messages } from "../messages.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../overrides/keys.ts";
import { needsStyles } from "../overrides/shape.ts";
import { CONTRAST_RULE } from "./contrast.ts";

const t = messages.in(undefined);

/** Every color that can be changed, with what it is for. */
export function colorsText(): string {
	const line = (name: string, more = "") => `${name}: ${t(`about ${name}` as "about foreground")}${more}`;
	const page = Object.entries(COLOR_KEYS)
		.filter(([name]) => !name.startsWith("terminal.ansi"))
		.map(([name, sets]) => line(name, needsStyles(sets) ? " *" : ""));
	return [
		"Colors are #rgb, #rrggbb or #rrggbbaa. Those with * show only with the Styles plugin and its theme.allColors on. " +
			"A see-through one is mixed with the page once and kept as that: on the sidebar it is the same color, and contrast is " +
			"checked as mixed.",
		`## The page\n${page.join("\n")}`,
		"terminal.ansiBlack, …Red, …Green, …Yellow, …Blue, …Magenta, …Cyan, …White, and terminal.ansiBrightBlack and so on: the 16 of terminals",
		`## Code\n${Object.keys(TOKEN_KEYS)
			.map((name) => line(name))
			.join("\n")}`,
		`## Contrast that create asks for, at least\n${CONTRAST_RULE}`,
	].join("\n");
}

export const DESCRIPTION =
	"Themes: Pi Roam's colors, themes, light or dark mode, file, interface and session icons. Find, make or change them for " +
	"the person who asks, or undo it.";

/** For every tool here: under 400 characters, past which code mode leaves it out. */
export const INSTRUCTIONS =
	"Use these only when the person asks about their look. Each change puts a card in the chat; their page applies it when " +
	"they press it, and the call waits. Send all of a change in one call. Read guide before making a theme or copying a " +
	"screenshot. Fonts, sizes and shapes: cj__styles__tools, if there; call both in one Promise.all.";

export const GUIDE = `# Making a theme, or copying a screenshot's colors

1. Find a ready one when they name a theme or an app that has one, or want to choose; make one for a mood, a picture or
   their own colors. find with colors true tells the main colors of the first few.
2. Read the picture's colors by what they are for, not by how much of it they fill. With tools to run code, take them
   from its pixels (the most common color of a flat part, never the edge of a letter); else estimate, and say so.
   - editor.background is the ground of what is read: the card or page in the middle. sideBar.background is the window's
     ground around it: with every panel a card, as in Styles' "modern", it shows only between them. editorGroupHeader.tabsBackground is what the tabs lie on: the card's own color where there is no band.
   - foreground is the darkest usual text (the lightest, in a dark app); descriptionForeground the quiet one: times, labels.
     A sidebar's own text and headings are often between the two: sideBar.foreground, sideBarSectionHeader.foreground.
   - panel.border: lines, often hardly there. list.activeSelectionBackground and list.hoverBackground: rows, on the page and
     on the sidebar, so pick what shows on both.
   - button.background is the one strong button, textLink.foreground the accent as text, which text buttons follow. editorInfo.foreground is the
     theme's blue, also of blue icons and people's names, so don't give it another hue.
     In an app with one accent it is the same hue for both and focusBorder, but as text often a little darker, to be
     readable on the page. Colored dots and labels aren't roles: use them for warnings, success, errors and code, darker too.
   - Code, if none is seen: a few calm colors that go with the accent, comments near the quiet text.
3. Only editor.background and foreground must be given. A good copy has some 20 of the page and the 7 of code; the rest is
   worked out and answered, and there is no most. The contrast texts need is in colors. create refuses less, with the
   numbers: move the text away from its ground, rather than the ground.
4. Pass switchMode, or the theme may not show. Without Styles' theme.allColors the sidebar, tabs, rows and messages don't take
   their own colors. Fonts, corners and spacing are Styles', on a card of its own: the person may
   press the two in any order, or only one, which then works alone. Each call waits for its press, 3 minutes at most, so give
   the script no timeout_ms, or 240000. A card works for a day, also after your call ended.
5. You can't see their screen. Say what you estimated, ask how it looks, and go on with single colors in change.
6. Tell them what can't be the same: gradients, pictures, and colors for parts that Pi Roam hasn't got.

## Icons

find lists sets of both kinds, and the icons for sessions. Safe picks for files: PKief.material-icon-theme (colorful),
vscode-icons-team.vscode-icons (logos), miguelsolorio.symbols (simple), Catppuccin.catppuccin-vsc-icons (pastel lines). For Pi
Roam's own: Codicons (VS Code's), miguelsolorio.fluent-icons (light lines), PKief.material-product-icons (solid). Sessions get an
icon by their name anyway: give one of your own (icons.rows) only where asked, or for the few that stand out.

## A full makeover

This has the theme, single colors, light or dark mode, file icons, Pi Roam's own icons and the icons of sessions and projects.
Styles (cj__styles__tools) has fonts, sizes, spacing, shapes and presets. Plan all of it first, around one idea, then call create here and create there in one
Promise.all: that is two cards and no more, so put the icons in the same call as the theme. If Styles' tools aren't there, do your part
and say what it leaves out: fonts, sizes and shapes.`;

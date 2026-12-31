// Which of a theme's texts are hard to read on what lies behind them, by the names their colors are changed by.

import { contrast, type Hex } from "../color.ts";
import { colorOf } from "../overrides/fill.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../overrides/keys.ts";
import type { DrawnColors } from "../palette.ts";

/** Texts by what they lie on, and the least contrast each should have. */
const PAIRS: readonly (readonly [ground: string, least: number, ...texts: readonly string[]])[] = [
	[
		"editor.background",
		4.5,
		"foreground",
		"descriptionForeground",
		"textLink.foreground",
		"textButton.foreground",
		"errorForeground",
		"editorWarning.foreground",
		"successForeground",
	],
	["menu.background", 4.5, "foreground", "descriptionForeground"],
	["button.background", 4.5, "button.foreground"],
	["sideBar.background", 4.5, "sideBar.foreground", "sideBarTitle.foreground", "sideBarSectionHeader.foreground"],
	["list.activeSelectionBackground", 4.5, "list.activeSelectionForeground"],
	["input.background", 4.5, "foreground"],
	["chat.requestBubbleBackground", 4.5, "foreground"],
	["textPreformat.background", 4.5, "textPreformat.foreground"],
	["terminal.background", 4.5, "terminal.foreground"],
	["fill.secondary", 4.5, "editor.foreground"],
	// Code is read by its shapes too, and a comment is meant to stand back.
	["fill.secondary", 3, ...Object.keys(TOKEN_KEYS)],
];

export const colorNamed = (theme: DrawnColors, name: string): string | undefined =>
	colorOf(COLOR_KEYS[name] ?? TOKEN_KEYS[name] ?? {}, theme);

/** The rule in words, for the agents. */
export const CONTRAST_RULE = PAIRS.map(
	([ground, least, ...texts]) => `${least} on ${ground}: ${texts.join(", ")}`,
).join("\n");

/** Each such text of `theme`; `names`: only where one of these colors has a part in it. */
export function faintTexts(theme: DrawnColors, names?: readonly string[]): readonly string[] {
	return PAIRS.flatMap(([ground, least, ...texts]) =>
		texts.flatMap((text) => {
			if (names !== undefined && !names.includes(text) && !names.includes(ground)) return [];
			const [color, behind] = [colorNamed(theme, text), colorNamed(theme, ground)];
			if (color === undefined || behind === undefined) return [];
			const ratio = contrast(color as Hex, behind as Hex);
			return ratio >= least
				? []
				: [`${text} ${color} on ${ground} ${behind}: ${ratio.toFixed(1)}, should be ${least} or more`];
		}),
	);
}

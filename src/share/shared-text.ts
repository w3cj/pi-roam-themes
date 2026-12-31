// A theme as a text for others, complete in itself: in the form of Edit current theme, with that theme's part alone, and
// after it the colors that form has no name for. `read-shared.ts` makes the same theme of it again.

import { drawing } from "../overrides/fill.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../overrides/keys.ts";
import { COLORS, TOKENS } from "../overrides/read.ts";
import type { DrawnColors } from "../palette.ts";
import { colorAt, isSet, slotsOf } from "./slots.ts";

/** The part of the text with the colors that have no name of their own in the other two. */
export const REST = "piRoamThemes.otherColors";
/** What the first line says before the theme's name. */
export const TITLE = "// Pi Roam theme: ";

export function sharedText(name: string, theme: DrawnColors): string {
	// One line, and without what ends a theme's name in the text.
	const called = name.replace(/\s+/g, " ").replaceAll("[", "(").replaceAll("]", ")");
	const plain = drawing("", { colors: theme, names: [called] });
	/** The names that can be set without changing another color by it. */
	const named = [COLOR_KEYS, TOKEN_KEYS].map((keys) =>
		Object.entries(keys).flatMap(([each, sets]) => {
			const { color, same } = plain(sets);
			return color === undefined || !same ? [] : [{ name: each, sets, color }];
		}),
	);
	const rest = [...slotsOf(theme)].flatMap(([slot, place]) => {
		const color = colorAt(theme, place);
		return named.flat().findLast(({ sets }) => isSet(sets, place))?.color === color ? [] : [[slot, color]];
	});
	const [colors, tokens] = named.map((all) => ({
		[`[${called}]`]: Object.fromEntries(all.map((each) => [each.name, each.color])),
	}));
	const text = JSON.stringify(
		{ [COLORS]: colors, [TOKENS]: tokens, [REST]: Object.fromEntries(rest) },
		undefined,
		"\t",
	);
	return `${TITLE}${called}\n${text.replace(`\t"${REST}"`, `\t// Colors that have no name of their own in VS Code.\n\t"${REST}"`)}\n`;
}

/** What the file of a theme called `name` is called. */
export function fileOf(name: string): string {
	const plain = name
		.normalize("NFKD")
		.toLowerCase()
		.replace(/\p{M}/gu, "")
		.replace(/[^\p{L}\p{N}]+/gu, "-")
		.replace(/^-|-$/g, "");
	return `${plain === "" ? "theme" : plain}.json`;
}

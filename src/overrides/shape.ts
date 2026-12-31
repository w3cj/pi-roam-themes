// What the person's text of colors can say, for an editor to offer and explain: every name there is, what it is for, and
// the color a theme has for it.

import type { Group, Name, Option } from "../json-editor/shape.ts";
import type { ThemeColors } from "../palette.ts";
import { colorOf } from "./fill.ts";
import { COLOR_KEYS, type Sets, TOKEN_KEYS } from "./keys.ts";
import { COLORS, TOKENS } from "./read.ts";

/** The words of the shape, in the reader's language. */
export type ShapeWords = {
	readonly about: (name: string) => string;
	/** A theme's own color for a name. */
	readonly themeHas: (color: string) => string;
	/** For what nothing draws without a plugin such as Styles. */
	readonly onlyWithStyles: string;
	readonly oneTheme: string;
};

/** A theme by the name the text calls it. */
export type NamedTheme = { readonly name: string; readonly colors: ThemeColors };

/** The colors of a theme that are offered for others too. */
const PALETTE = [
	"editor.background",
	"foreground",
	"descriptionForeground",
	"textLink.foreground",
	"errorForeground",
	"editorWarning.foreground",
	"successForeground",
];

/** `inUse`: the theme whose colors are told outside a theme's own part. */
export function shapeOf(words: ShapeWords, inUse: ThemeColors | undefined, themes: readonly NamedTheme[]): Group {
	const group = (name: string, keys: Readonly<Record<string, Sets>>): Name => {
		const all = names(words, keys, inUse);
		const own = themes
			// A name with a bracket can't be told from two themes.
			.filter((theme) => !/[[\]]/.test(theme.name))
			.map((theme): Name => ({
				name: `[${theme.name}]`,
				about: words.oneTheme,
				shape: { kind: "group", names: names(words, keys, theme.colors) },
			}));
		return {
			name,
			about: words.about(name),
			shape: {
				kind: "group",
				names: [...all, ...own],
				others: { pattern: "^(?:\\[[^\\]]+\\])+$", shape: { kind: "group", names: all } },
			},
		};
	};
	return { kind: "group", names: [group(COLORS, COLOR_KEYS), group(TOKENS, TOKEN_KEYS)] };
}

function names(words: ShapeWords, keys: Readonly<Record<string, Sets>>, theme: ThemeColors | undefined): Name[] {
	const palette = theme === undefined ? [] : PALETTE.flatMap((name) => offered(name, theme));
	return Object.entries(keys).map(([name, sets]) => {
		const own = theme === undefined ? undefined : colorOf(sets, theme);
		const options = [...(own === undefined ? [] : [{ value: own, about: name }]), ...palette];
		const facts = [
			...(own === undefined ? [] : [words.themeHas(own)]),
			...(needsStyles(sets) ? [words.onlyWithStyles] : []),
		];
		// Each color once, by the first that has it.
		const once = options.filter(({ value }, at) => options.findIndex((each) => each.value === value) === at);
		return { name, about: words.about(name), facts, shape: { kind: "value", options: once } };
	});
}

function offered(name: string, theme: ThemeColors): Option[] {
	const color = colorOf(COLOR_KEYS[name] ?? {}, theme);
	return color === undefined ? [] : [{ value: color, about: name }];
}

export const needsStyles = ({ palette, terminal, given }: Sets) =>
	palette === undefined && terminal === undefined && given === undefined;

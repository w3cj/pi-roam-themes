// A theme as the plugin keeps it: the few colors Pi Roam's look is made from (`src/apply/css.ts` makes the rest from them).

import { arr, obj, oneOf, opt, str } from "@earendil-works/pi-roam/v1";
import { type Hex, isBlue, legible } from "./color.ts";

const color = () => str({ pattern: "^#[0-9a-f]{6}$" });

const COLORS = {
	/** The page. */
	background: color(),
	/** Popups, menus and the tabs' band. */
	surface: color(),
	/** Code blocks, chips, quiet buttons and messages. */
	raised: color(),
	foreground: color(),
	muted: color(),
	/** Links, and what is switched on. */
	accent: color(),
	button: color(),
	buttonText: color(),
	border: color(),
	focus: color(),
	negative: color(),
	warning: color(),
	positive: color(),
	information: color(),
	magenta: color(),
	cyan: color(),
	codeText: color(),
	codeComment: color(),
	codeFunction: color(),
	codeKeyword: color(),
	codeNumber: color(),
	codePunctuation: color(),
	codeString: color(),
	codeType: color(),
	codeVariable: color(),
};

export const PaletteSchema = obj(COLORS);

/** The same, each color typed as one (its schema checks it). */
export type Palette = { readonly [K in keyof typeof COLORS]: Hex };

/**
 * The color of buttons that are only text, such as Sign out: the theme's keywords where those are blue, else its
 * information. Keywords alone won't do: many themes have them as red as their errors.
 */
export function actionOf(p: Pick<Palette, "background" | "surface" | "raised" | "codeKeyword" | "information">): Hex {
	return isBlue(p.codeKeyword) ? legible(p.codeKeyword, [p.background, p.surface, p.raised], 4.5) : p.information;
}

/** When a theme is offered: while Pi Roam is dark, or while it is light. */
export type Mode = "dark" | "light";

const THEME = {
	name: str({ min: 1, max: 100 }),
	mode: oneOf("dark", "light"),
	/** The extension or repo it is from; none for a file or a paste. */
	from: opt(str({ max: 300 })),
	palette: PaletteSchema,
};

/** A theme before it is in a library. */
export const FoundThemeSchema = obj(THEME);

export const ThemeSchema = obj({ id: str({ min: 1, max: 100 }), ...THEME });

export type ThemeEntry = {
	readonly id: string;
	readonly name: string;
	readonly mode: Mode;
	readonly from?: string;
	readonly palette: Palette;
};

/** The most themes a person keeps: all of them are read with every page. */
export const MOST_THEMES = 50;

export const LibrarySchema = arr(ThemeSchema, { max: MOST_THEMES });

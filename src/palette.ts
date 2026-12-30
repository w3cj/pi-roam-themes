// A theme as the plugin keeps it: the few colors Pi Roam's look is made from (`src/apply/css.ts` makes the rest from them).

import { arr, obj, oneOf, opt, str } from "@earendil-works/pi-roam/v1";
import { colorfulness, type Hex, isBlue, legible, mix } from "./color.ts";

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

/**
 * The color of Pi Roam's lines. It draws nearly all of them with one token (rows, dialogs, tabs), where VS Code gives
 * each part its own: a border a theme colors for one or two edges would be on every line, so it gives way to a plain one.
 */
export function lineOf(p: Pick<Palette, "background" | "foreground" | "border">): Hex {
	const plain = mix(p.background, p.foreground, 0.16);
	return colorfulness(p.border) > colorfulness(plain) + 24 ? plain : p.border;
}

/** What the palette leaves out of an editor's look. The plugin's own look doesn't use it: it is for plugins that do. */
const EDITOR = {
	/** The interface's text, which many themes have quieter than the code's. */
	text: color(),
	textSidebar: color(),
	/** Readable everywhere but on `menuSelected`. */
	textQuiet: color(),
	/** Titles, and the selected row's text. */
	textStrong: color(),
	/** The rows of lists, on the page. */
	rowSelected: color(),
	rowHover: color(),
	/** The row of a menu under the pointer, on `surface`. */
	menuSelected: color(),
	input: color(),
	inputBorder: color(),
	/** The person's own messages. */
	bubble: color(),
	code: color(),
	codeBackground: color(),
	headingSidebar: color(),
	headingSection: color(),
	tabBand: color(),
	/** Behind lists beside the page. */
	sidebar: color(),
	line: color(),
};

const TERMINAL = {
	background: color(),
	foreground: color(),
	cursor: color(),
	selection: color(),
	/** Black, red, green, yellow, blue, magenta, cyan and white, then the same bright: as the theme has them. */
	ansi: arr(color(), { min: 16, max: 16 }),
};

export type EditorColors = { readonly [K in keyof typeof EDITOR]: Hex };

export type TerminalColors = { readonly [K in Exclude<keyof typeof TERMINAL, "ansi">]: Hex } & {
	readonly ansi: Hex[];
};

/** When a theme is offered: while Pi Roam is dark, or while it is light. */
export type Mode = "dark" | "light";

const THEME = {
	name: str({ min: 1, max: 100 }),
	mode: oneOf("dark", "light"),
	/** The extension or repo it is from; none for a file or a paste. */
	from: opt(str({ max: 300 })),
	palette: PaletteSchema,
	/** None in themes saved before the plugin read them: adding such a theme again adds them. */
	editor: opt(obj(EDITOR)),
	terminal: opt(obj(TERMINAL)),
};

/** A theme before it is in a library. */
export const FoundThemeSchema = obj(THEME);

export const ThemeSchema = obj({ id: str({ min: 1, max: 100 }), ...THEME });

/** All the colors a theme is kept as. */
export type ThemeColors = {
	readonly palette: Palette;
	readonly editor?: EditorColors;
	readonly terminal?: TerminalColors;
};

/** What a person set that is drawn as it is, where it would be worked out from other colors. */
export type GivenColors = {
	readonly line?: Hex;
	/** Buttons that are only text. */
	readonly action?: Hex;
	readonly rowSelected?: Hex;
	readonly rowHover?: Hex;
	/** Which of the terminal's 16. */
	readonly ansi?: ReadonlySet<number>;
};

/** A theme's colors as they are drawn: with the person's own over them (`src/overrides/`). */
export type DrawnColors = {
	readonly palette: Palette;
	readonly editor?: Partial<EditorColors>;
	readonly terminal?: TerminalColors;
	readonly given?: GivenColors;
};

export type ThemeEntry = ThemeColors & {
	readonly id: string;
	readonly name: string;
	readonly mode: Mode;
	readonly from?: string;
};

/** The most themes a person keeps: all of them are read with every page. */
export const MOST_THEMES = 50;

export const LibrarySchema = arr(ThemeSchema, { max: MOST_THEMES });

// A VS Code color theme (its JSON file) read and turned into a palette. Each color of the palette tries VS Code's
// keys in order, then is worked out from the others: most themes set only some keys. A color too faint to read is
// moved toward black or white, only as far as it needs.

import { contrast, type Hex, leastContrast, legible, mix, opaque, over, readableOn } from "../color.ts";
import { actionOf, type Mode, type Palette } from "../palette.ts";
import { colorOf, colorRules } from "./scopes.ts";

/** Why a file can't be used: a key of the plugin's messages. */
export type ThemeProblem = "notJson" | "notTheme" | "needsInclude" | "needsTokenFile";

export type ReadTheme =
	| { readonly kind: "theme"; readonly name: string | undefined; readonly mode: Mode; readonly palette: Palette }
	| { readonly kind: "problem"; readonly problem: ThemeProblem };

/** Reads one theme file's text on its own: a theme that needs a second file is refused. */
export function readTheme(text: string): ReadTheme {
	const file = parseJson(text);
	if (file === undefined) return { kind: "problem", problem: "notJson" };
	if (!isRecord(file)) return { kind: "problem", problem: "notTheme" };
	if (typeof file.include === "string") return { kind: "problem", problem: "needsInclude" };
	if (typeof file.tokenColors === "string") return { kind: "problem", problem: "needsTokenFile" };
	return convertTheme(file);
}

/** Converts a theme's object, whole: its `include` and token file, if any, already merged in. */
export function convertTheme(file: Readonly<Record<string, unknown>>): ReadTheme {
	const colors = isRecord(file.colors) ? file.colors : {};
	const tokenColors = Array.isArray(file.tokenColors) ? file.tokenColors : [];
	// Without its background a theme's other colors have nothing to be read against.
	const global = globalSettings(tokenColors);
	const declared = modeOf(file.type);
	const background =
		opaque(colors["editor.background"]) ??
		opaque(global.background) ??
		(declared === undefined || (Object.keys(colors).length === 0 && tokenColors.length === 0)
			? undefined
			: declared === "dark"
				? "#1e1e1e"
				: "#ffffff");
	if (background === undefined) return { kind: "problem", problem: "notTheme" };
	const name = typeof file.name === "string" ? file.name.trim().slice(0, 100) : "";
	return {
		kind: "theme",
		name: name === "" ? undefined : name,
		mode: declared ?? (readableOn(background) === "#ffffff" ? "dark" : "light"),
		palette: paletteOf(background, colors, tokenColors, global.foreground),
	};
}

function paletteOf(
	background: Hex,
	colors: Readonly<Record<string, unknown>>,
	tokenColors: readonly unknown[],
	globalForeground: unknown,
): Palette {
	/** The theme's colors of `keys` that it sets, as they look on the page. */
	const shown = (...keys: readonly string[]) =>
		keys.flatMap((key) => {
			const color = over(colors[key], background);
			return color === undefined ? [] : [color];
		});
	/** The first of `keys` the theme sets, at full strength (VS Code fades many of its marks). */
	const strong = (...keys: readonly string[]) => keys.map((key) => opaque(colors[key])).find((c) => c !== undefined);

	const extreme = readableOn(background);
	const texts = [
		...shown("editor.foreground"),
		...[opaque(globalForeground)].filter((color) => color !== undefined),
		...shown("foreground", "tab.activeForeground", "list.activeSelectionForeground"),
	];
	const strongest = texts.toSorted((a, b) => contrast(b, background) - contrast(a, background))[0] ?? extreme;
	const foreground = texts.find((color) => contrast(color, background) >= 7) ?? legible(strongest, [background], 5.5);

	// Some themes put dark menus on a light page: a ground the page's text can't be read on is left out.
	const readable = (color: Hex) => contrast(foreground, color) >= Math.min(4.5, contrast(foreground, background));
	const surface =
		shown("editorWidget.background", "menu.background", "sideBar.background").find(readable) ??
		mix(background, foreground, 0.04);
	const raised =
		shown(
			"list.inactiveSelectionBackground",
			"list.hoverBackground",
			"input.background",
			"button.secondaryBackground",
		).find((color) => readable(color) && contrast(color, background) >= 1.06 && contrast(color, background) <= 2) ??
		mix(background, foreground, 0.09);
	const grounds = [background, surface, raised] as const;

	const muted =
		shown("descriptionForeground", "editor.foreground", "sideBar.foreground", "tab.inactiveForeground").find(
			(color) =>
				leastContrast(color, grounds) >= 4.5 &&
				contrast(color, background) <= 0.8 * contrast(foreground, background),
		) ?? legible(mix(foreground, background, 0.35), grounds, 4.5);
	const dark = extreme === "#ffffff";
	const status = (fallback: Hex, ...keys: readonly string[]) => legible(strong(...keys) ?? fallback, grounds, 4.5);

	const rules = colorRules(tokenColors);
	const codeText = legible(
		opaque(colors["editor.foreground"]) ?? opaque(globalForeground) ?? foreground,
		grounds,
		4.5,
	);
	/** The color of the first of `scopes` the theme colors, in a TypeScript file. */
	const code = (...scopes: readonly string[]) =>
		legible(
			scopes.map((scope) => colorOf(rules, ["source.ts", ...scope.split(" ")])).find((c) => c !== undefined) ??
				codeText,
			grounds,
			3,
		);

	const information = status(dark ? "#75beff" : "#1a66b8", "editorInfo.foreground", "terminal.ansiBlue");
	const codeKeyword = code("keyword.control.ts", "storage.type.ts");
	// Many themes name no color for links. Pi Roam's own links are the color of its text buttons.
	const link = shown("textLink.foreground", "textLink.activeForeground")[0];
	const accent =
		link === undefined
			? actionOf({ background, surface, raised, codeKeyword, information })
			: legible(link, grounds, 4.5);
	const button = shown("button.background").find((color) => contrast(color, background) >= 1.3) ?? accent;
	const buttonText =
		[over(colors["button.foreground"], button)].find((color) => color && contrast(color, button) >= 4.5) ??
		readableOn(button);
	const border =
		shown("panel.border", "sideBar.border", "editorGroup.border", "widget.border", "input.border").find(
			(color) => contrast(color, background) >= 1.15,
		) ?? mix(background, foreground, 0.16);
	const focus =
		shown("focusBorder").find((color) => leastContrast(color, grounds) >= 3) ??
		// Some themes hide it (black on black): a gray, as faint as still shows where the keyboard is.
		legible(mix(background, foreground, 0.16), grounds, 3);

	return {
		background,
		surface,
		raised,
		foreground,
		muted,
		accent,
		button,
		buttonText,
		border,
		focus,
		negative: status(
			dark ? "#f48771" : "#c72e2e",
			"editorError.foreground",
			"errorForeground",
			"terminal.ansiRed",
			"gitDecoration.deletedResourceForeground",
		),
		warning: status(dark ? "#cca700" : "#8a6500", "editorWarning.foreground", "terminal.ansiYellow"),
		positive: status(
			dark ? "#89d185" : "#2f7d32",
			"terminal.ansiGreen",
			"gitDecoration.untrackedResourceForeground",
			"gitDecoration.addedResourceForeground",
		),
		information,
		magenta: status(dark ? "#d670d6" : "#a626a4", "terminal.ansiMagenta"),
		cyan: status(dark ? "#29b8db" : "#0b7a8f", "terminal.ansiCyan"),
		codeText,
		codeComment: code("comment.line.double-slash.ts"),
		codeFunction: code("meta.function-call.ts entity.name.function.ts", "support.function.ts"),
		codeKeyword,
		codeNumber: code("constant.numeric.decimal.ts", "constant.language.ts"),
		codePunctuation: code("punctuation.separator.comma.ts", "keyword.operator.ts"),
		codeString: code("string.quoted.double.ts"),
		codeType: code("entity.name.type.ts", "support.type.ts", "entity.name.class.ts"),
		codeVariable: code("variable.other.readwrite.ts"),
	};
}

/** The settings of a rule with no scope: a TextMate theme's own text and background. */
function globalSettings(tokenColors: readonly unknown[]): { foreground?: unknown; background?: unknown } {
	const rule = tokenColors.find((entry) => isRecord(entry) && entry.scope === undefined && isRecord(entry.settings));
	return isRecord(rule) && isRecord(rule.settings) ? rule.settings : {};
}

/** The mode a file's `type` names (`dark`, `light`, `hc`, `hcLight`); extensions name it outside the file instead. */
function modeOf(type: unknown): Mode | undefined {
	if (type === "light" || type === "hcLight" || type === "hc-light") return "light";
	if (type === "dark" || type === "hc" || type === "hcDark" || type === "hc-black") return "dark";
	return undefined;
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A theme's name, from the name of its file. */
export function nameFromFile(file: string): string {
	return file.replace(/(-color-theme)?\.jsonc?$/i, "").slice(0, 100);
}

/** `text` read as JSON, with the comments and trailing commas VS Code allows; `undefined`: it isn't JSON. */
export function parseJson(text: string): unknown {
	try {
		return JSON.parse(plainJson(text));
	} catch {
		return undefined;
	}
}

/**
 * `text` without comments and trailing commas; what stands in a string stays. A string or comment left open runs to the
 * end: were it no match, a long hostile file would be searched again from each quote in it.
 */
function plainJson(text: string): string {
	const string = String.raw`"(?:\\.|[^"\\])*"?`;
	return text
		.replace(/^\uFEFF/, "")
		.replace(new RegExp(String.raw`(${string})|//[^\n\r]*|/\*[\s\S]*?(?:\*/|$)`, "g"), "$1")
		.replace(new RegExp(String.raw`(${string})|,(?=\s*[}\]])`, "g"), "$1");
}

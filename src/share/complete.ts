// A theme of only some colors, by the names of the person's text: the others are worked out as for a VS Code theme that
// sets few.

import { opaque, readableOn } from "../color.ts";
import { convertTheme } from "../convert/vscode-theme.ts";
import type { Mode, ThemeColors } from "../palette.ts";

/** What VS Code's rules for code call each of the simple names. */
const SCOPES: Readonly<Record<string, readonly string[]>> = {
	comments: ["comment"],
	strings: ["string"],
	keywords: ["keyword", "storage"],
	numbers: ["constant.numeric", "constant.language"],
	types: ["entity.name.type", "entity.name.class", "support.type"],
	functions: ["entity.name.function", "support.function"],
	variables: ["variable"],
};

/** Names a VS Code theme has for what the text calls otherwise, or that go with another where they aren't given. */
const LIKE: readonly (readonly [name: string, other: string])[] = [
	["list.inactiveSelectionBackground", "fill.secondary"],
	["terminal.ansiGreen", "successForeground"],
	["editorInfo.foreground", "textLink.foreground"],
	["textPreformat.foreground", "foreground"],
	["textPreformat.background", "fill.secondary"],
];

type Colors = Readonly<Record<string, string>>;

/** The mode a theme with these is for: by its background, else by its text. */
export function modeOf(colors: Colors): Mode {
	const background = opaque(colors["editor.background"]);
	if (background !== undefined) return readableOn(background) === "#ffffff" ? "dark" : "light";
	const text = opaque(colors.foreground ?? colors["editor.foreground"]);
	return text !== undefined && readableOn(text) === "#ffffff" ? "light" : "dark";
}

export function completed(colors: Colors): ThemeColors {
	const like = LIKE.flatMap(([name, other]) => (colors[other] === undefined ? [] : [[name, colors[other]]]));
	const read = convertTheme({
		type: modeOf(colors),
		colors: { ...Object.fromEntries(like), ...colors },
		tokenColors: Object.entries(SCOPES).flatMap(([name, scope]) =>
			colors[name] === undefined ? [] : [{ scope, settings: { foreground: colors[name] } }],
		),
	});
	// It is refused only without a mode and a background.
	if (read.kind === "problem") throw new Error(read.problem);
	const { palette, editor, terminal } = read;
	return { palette, editor, terminal };
}

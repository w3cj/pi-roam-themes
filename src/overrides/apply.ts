// The person's colors over a theme's saved ones, each time the sheet is made: the theme stays as it is, and a color taken
// away brings its own back. They are used as given: only a see-through one is laid over what is behind it.

import { type Hex, opaque, over } from "../color.ts";
import type { DrawnColors, EditorColors, GivenColors, Palette, TerminalColors } from "../palette.ts";
import type { Sets } from "./keys.ts";
import type { Override } from "./read.ts";

/** `names`: what the theme is called, any of which an override may name. */
export function withOverrides(
	theme: DrawnColors,
	names: readonly string[],
	overrides: readonly Override[],
): DrawnColors {
	const called = new Set(names.map((name) => name.toLowerCase()));
	const mine = overrides.filter(({ themes }) => themes === undefined || themes.some((name) => called.has(name)));
	if (mine.length === 0) return theme;
	/** The last one that sets what `is` looks for, as it looks over `ground`. */
	const find = (is: (sets: Sets) => boolean, ground?: Hex): Hex | undefined => {
		const color = mine.findLast(({ sets }) => is(sets))?.color;
		return ground === undefined ? opaque(color) : over(color, ground);
	};

	const background = find(({ palette }) => palette === "background") ?? theme.palette.background;
	const foreground = find(({ palette }) => palette === "foreground", background) ?? theme.palette.foreground;
	/** A part that has the page's own color goes on having it, where it isn't set itself. */
	const follow = (color: Hex): Hex =>
		color === theme.palette.background ? background : color === theme.palette.foreground ? foreground : color;

	const surface = find(({ palette }) => palette === "surface", background) ?? follow(theme.palette.surface);
	const palette: Palette = Object.fromEntries(
		Object.entries(theme.palette).map(([name, color]) => [
			name,
			find((sets) => sets.palette === name, background) ?? color,
		]),
	) as unknown as Palette;

	const codeBackground = find((sets) => sets.editor === "codeBackground", background) ?? theme.editor.codeBackground;
	const editor = Object.fromEntries(
		Object.entries(theme.editor).map(([name, color]) => {
			const ground = name === "menuSelected" ? surface : name === "code" ? codeBackground : background;
			return [name, find((sets) => sets.editor === name, ground) ?? follow(color)];
		}),
	) as unknown as EditorColors;

	const base = theme.terminal;
	const ground = find((sets) => sets.terminal === "background", background) ?? follow(base.background);
	const set = (name: Sets["terminal"], color: Hex) => find((sets) => sets.terminal === name, ground) ?? color;
	const terminal: TerminalColors = {
		background: ground,
		foreground: set("foreground", follow(base.foreground)),
		cursor: set("cursor", follow(base.cursor)),
		selection: set("selection", base.selection),
		ansi: base.ansi.map((color, index) => set(index, color)),
	};
	const ansi = mine.flatMap(({ sets }) => (typeof sets.terminal === "number" ? [sets.terminal] : []));
	const given: GivenColors = {
		...theme.given,
		...Object.fromEntries(
			(["line", "action", "rowSelected", "rowHover"] as const).flatMap((name) => {
				const color = find((sets) => sets.given === name, background);
				return color === undefined ? [] : [[name, color]];
			}),
		),
		ansi: [...new Set([...(theme.given?.ansi ?? []), ...ansi])],
	};
	return { palette: { ...palette, background, foreground, surface }, editor, terminal, given };
}

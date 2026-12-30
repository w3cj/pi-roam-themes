// The person's colors over a theme's saved ones, each time the sheet is made: the theme stays as it is, and a color taken
// away brings its own back. They are used as given: only a see-through one is laid over what is behind it.

import { type Hex, opaque, over } from "../color.ts";
import { terminalColors } from "../convert/terminal-colors.ts";
import type { DrawnColors, EditorColors, GivenColors, Palette, TerminalColors, ThemeColors } from "../palette.ts";
import type { Sets } from "./keys.ts";
import type { Override } from "./read.ts";

type Changing<T> = { -readonly [K in keyof T]?: T[K] };

/** `names`: what the theme is called, any of which an override may name. */
export function withOverrides(
	theme: ThemeColors,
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

	const editor: Changing<EditorColors> = {};
	const saved = theme.editor;
	const codeBackground =
		find((sets) => sets.editor === "codeBackground", background) ?? saved?.codeBackground ?? background;
	const parts = new Set([
		...Object.keys(saved ?? {}),
		...mine.flatMap(({ sets }) => (sets.editor === undefined ? [] : [sets.editor])),
	]) as ReadonlySet<keyof EditorColors>;
	for (const name of parts) {
		const ground = name === "menuSelected" ? surface : name === "code" ? codeBackground : background;
		const own = saved?.[name];
		const color = find((sets) => sets.editor === name, ground) ?? (own === undefined ? undefined : follow(own));
		if (color !== undefined) editor[name] = color;
	}

	const terminal = terminalOf({ ...theme, palette: { ...palette, background, foreground, surface } });
	const ansi = new Set(mine.flatMap(({ sets }) => (typeof sets.terminal === "number" ? [sets.terminal] : [])));
	const given: GivenColors = {
		...Object.fromEntries(
			(["line", "action", "rowSelected", "rowHover"] as const).flatMap((name) => {
				const color = find((sets) => sets.given === name, background);
				return color === undefined ? [] : [[name, color]];
			}),
		),
		ansi,
	};
	return {
		palette: { ...palette, background, foreground, surface },
		...(parts.size === 0 ? {} : { editor }),
		...(terminal === undefined ? {} : { terminal }),
		given,
	};

	function terminalOf(changed: ThemeColors): TerminalColors | undefined {
		// A theme saved before terminals had colors gets them once one is set.
		const base =
			theme.terminal ??
			(mine.some(({ sets }) => sets.terminal !== undefined) ? terminalColors({}, changed.palette) : undefined);
		if (base === undefined) return undefined;
		const ground = find((sets) => sets.terminal === "background", background) ?? follow(base.background);
		const set = (name: Sets["terminal"], color: Hex) => find((sets) => sets.terminal === name, ground) ?? color;
		return {
			background: ground,
			foreground: set("foreground", follow(base.foreground)),
			cursor: set("cursor", follow(base.cursor)),
			selection: set("selection", base.selection),
			ansi: base.ansi.map((color, index) => set(index, color)),
		};
	}
}

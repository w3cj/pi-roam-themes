// Each color a theme is kept as, one by one. A name in the person's text can set several at once, or one that Pi Roam works
// out from others: a theme as a text for others also needs those that no name there says alone.

import type { Hex } from "../color.ts";
import { COLOR_KEYS, type Sets } from "../overrides/keys.ts";
import type { DrawnColors, EditorColors, Palette } from "../palette.ts";

type Slot =
	| { readonly part: "palette"; readonly key: keyof Palette }
	| { readonly part: "editor"; readonly key: keyof EditorColors }
	| { readonly part: "terminal"; readonly key: NonNullable<Sets["terminal"]> };

/** All of them by name: the plugin's own, and for the terminal's those of the text. No two are called the same. */
export function slotsOf({ palette, editor }: DrawnColors): ReadonlyMap<string, Slot> {
	return new Map<string, Slot>([
		...(Object.keys(palette) as (keyof Palette)[]).map((key) => [key, { part: "palette", key }] as const),
		...(Object.keys(editor) as (keyof EditorColors)[]).map((key) => [key, { part: "editor", key }] as const),
		...Object.entries(COLOR_KEYS).flatMap(([name, { terminal }]) =>
			terminal === undefined ? [] : [[name, { part: "terminal", key: terminal }] as const],
		),
	]);
}

export function colorAt(theme: DrawnColors, slot: Slot): Hex | undefined {
	if (slot.part === "palette") return theme.palette[slot.key];
	if (slot.part === "editor") return theme.editor[slot.key];
	return typeof slot.key === "number" ? theme.terminal.ansi[slot.key] : theme.terminal[slot.key];
}

/** `theme` with `color` there, and all else as it is. */
export function withColor(theme: DrawnColors, slot: Slot, color: Hex): DrawnColors {
	if (slot.part !== "terminal") return { ...theme, [slot.part]: { ...theme[slot.part], [slot.key]: color } };
	const { terminal } = theme;
	return {
		...theme,
		terminal:
			typeof slot.key === "number"
				? { ...terminal, ansi: terminal.ansi.map((each, index) => (index === slot.key ? color : each)) }
				: { ...terminal, [slot.key]: color },
	};
}

/** Whether a name that sets `sets` sets `slot`. */
export const isSet = (sets: Sets, { part, key }: Slot): boolean => sets[part] === key;

/** The one color a name is mostly about: what the editor shows for it. */
export function mainSlot(sets: Sets): string | undefined {
	if (sets.palette !== undefined) return sets.palette;
	if (sets.editor !== undefined) return sets.editor;
	return Object.entries(COLOR_KEYS).find(([, each]) => each === sets && each.terminal !== undefined)?.[0];
}

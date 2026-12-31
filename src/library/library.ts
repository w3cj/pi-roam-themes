// The person's themes and which one each mode shows. Preferences: private to the person, on every browser they use.

import { type Preference, str } from "@earendil-works/pi-roam/v1";
import { LibrarySchema, type Mode, type ThemeEntry } from "../palette.ts";
import { themesPlugin } from "../plugin.ts";

/** The themes the person added. */
export const Library = themesPlugin.preference<ThemeEntry[]>("library", {
	version: 1,
	// The schema checks each color's form, which its own type can't say.
	schema: LibrarySchema as unknown as Preference<ThemeEntry[]>["schema"],
	default: [],
});

/** No theme: the mode as Pi Roam draws it. Also what a theme that is gone counts as. */
export const NO_THEME = "";

/** The id of the theme each mode shows. */
export const Picked = {
	dark: themesPlugin.preference<string>("dark", { version: 1, schema: str({ max: 100 }), default: NO_THEME }),
	light: themesPlugin.preference<string>("light", { version: 1, schema: str({ max: 100 }), default: NO_THEME }),
} as const;

/** The themes offered in `mode`. */
export function offered(library: readonly ThemeEntry[], mode: Mode): readonly ThemeEntry[] {
	return library.filter((theme) => theme.mode === mode);
}

/** The theme `id` in `mode`; `undefined`: Pi Roam's own look. */
export function pickedTheme(library: readonly ThemeEntry[], mode: Mode, id: string): ThemeEntry | undefined {
	return offered(library, mode).find((theme) => theme.id === id);
}

/** Whether `a` and `b` are one theme: many extensions have a "Nord", so the name alone doesn't say. */
export function sameTheme(a: Pick<ThemeEntry, "name" | "from">, b: Pick<ThemeEntry, "name" | "from">): boolean {
	return a.name.toLowerCase() === b.name.toLowerCase() && a.from?.toLowerCase() === b.from?.toLowerCase();
}

/** The theme's name, with where it is from when another in `library` has the same name. */
export function labelOf(library: readonly ThemeEntry[], theme: ThemeEntry): string {
	const name = theme.name.toLowerCase();
	const shared = library.some((entry) => entry.id !== theme.id && entry.name.toLowerCase() === name);
	return shared && theme.from !== undefined ? `${theme.name} (${theme.from})` : theme.name;
}

/** `library` with `theme` added; the same theme is replaced and keeps its id, so a pick of it stays. */
export function withTheme(library: readonly ThemeEntry[], theme: Omit<ThemeEntry, "id">): ThemeEntry[] {
	const same = library.findIndex((entry) => sameTheme(entry, theme));
	if (same >= 0) return library.map((entry, index) => (index === same ? { ...theme, id: entry.id } : entry));
	let number = 1;
	while (library.some((entry) => entry.id === `theme-${number}`)) number += 1;
	return [...library, { ...theme, id: `theme-${number}` }];
}

/** Whether `theme` is the person's own: made here, by an agent or by someone who shared it, and in no catalog. */
export const isOwn = ({ from }: Pick<ThemeEntry, "from">): boolean => from === undefined;

export const LONGEST_NAME = 60;

/** Whether a theme can be called `name`. A bracket would end its name in the text of its colors. */
export const isFreeName = (name: string, library: readonly ThemeEntry[]): boolean =>
	name.trim() !== "" &&
	name.trim().length <= LONGEST_NAME &&
	!/[[\]\p{C}]/u.test(name) &&
	!library.some((theme) => theme.name.toLowerCase() === name.trim().toLowerCase());

/** `name`, or with a number after it where that is taken. */
export function numberedName(name: string, library: readonly ThemeEntry[]): string {
	for (let number = 1; ; number += 1) {
		const next = number === 1 ? name : `${name} ${number}`;
		if (isFreeName(next, library)) return next;
	}
}

// Themes from the text of someone's Edit current theme, or from Share theme: each part for one theme is a theme, with the
// colors for all of them under it. What the text leaves out is the installed theme's of that name, else worked out.

import { type Hex, opaque } from "../color.ts";
import type { FoundTheme } from "../install/install.ts";
import { groupIn } from "../json/edit.ts";
import { lineAt, membersOf } from "../json/read.ts";
import { withOverrides } from "../overrides/apply.ts";
import { NOTE, partIn } from "../overrides/fill.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../overrides/keys.ts";
import { COLORS, type OverrideProblem, readOverrides, type ReadOverrides, TOKENS } from "../overrides/read.ts";
import { MOST_THEMES, type ThemeEntry } from "../palette.ts";
import { completed, modeOf } from "./complete.ts";
import { REST, TITLE } from "./shared-text.ts";
import { mainSlot, slotsOf, withColor } from "./slots.ts";

const KEYS = { ...COLOR_KEYS, ...TOKEN_KEYS };

/** Whether `text` has colors in this form, and isn't a VS Code theme. A text that can't be read is told by its names. */
export function isShared(text: string): boolean {
	const group = groupIn(text);
	if (group === undefined) return [COLORS, TOKENS].some((name) => text.includes(JSON.stringify(name)));
	const names = membersOf(group);
	return !names.has("colors") && !names.has("tokenColors") && (names.has(COLORS) || names.has(TOKENS));
}

export type SharedThemes =
	| {
			readonly kind: "themes";
			readonly themes: readonly FoundTheme[];
			readonly more: boolean;
			/** Whether some of the colors aren't from the text, nor from an installed theme. */
			readonly workedOut: boolean;
			/** What of the text isn't used. */
			readonly problems: readonly OverrideProblem[];
	  }
	| {
			readonly kind: "broken";
			readonly line: number;
			readonly problem: NonNullable<ReadOverrides["broken"]>["problem"];
	  }
	/** There is no color in it that can be used. */
	| { readonly kind: "empty" };

/** `fallback`: what a theme is called that the text doesn't name. */
export function readShared(text: string, library: readonly ThemeEntry[], fallback: string): SharedThemes {
	const { overrides, problems, broken } = readOverrides(text);
	if (broken !== undefined) return { kind: "broken", line: lineAt(text, broken.at), problem: broken.problem };
	const names = themesNamed(text);
	const rest = names.length > 1 ? {} : colorsOfRest(text);
	const made = (names.length === 0 ? [undefined] : names).flatMap((name) => {
		const mine = overrides
			.filter(({ themes }) => themes === undefined || (name !== undefined && themes.includes(name.toLowerCase())))
			.map(({ sets, color }) => ({ sets, color }));
		const given = Object.fromEntries(
			mine.flatMap(({ sets, color }) => {
				const key = Object.entries(KEYS).find(([, each]) => each === sets)?.[0];
				return key === undefined ? [] : [[key, color]];
			}),
		);
		// A comment of the editor's own says what a color is, though not that it is to be set.
		const noted = name === undefined ? {} : notesIn(text, name);
		if (mine.length === 0 && Object.keys(rest).length === 0) return [];
		const said = { ...noted, ...given };
		const base = library.find((theme) => theme.name.toLowerCase() === name?.toLowerCase());
		const alone: Record<string, Hex> = {};
		for (const [key, color] of Object.entries(noted)) {
			const slot = mainSlot(KEYS[key] ?? {});
			if (slot !== undefined && given[key] === undefined) alone[slot] = color;
		}
		Object.assign(alone, rest);
		const start = withOverrides(base ?? completed(said), [], mine);
		const slots = slotsOf(start);
		const {
			palette,
			editor,
			terminal,
			given: set,
		} = Object.entries(alone).reduce((theme, [slot, color]) => {
			const place = slots.get(slot);
			return place === undefined ? theme : withColor(theme, place, color);
		}, start);
		const isSaid = (key: string) => said[key] !== undefined || (mainSlot(KEYS[key] ?? {}) ?? "") in rest;
		return [
			{
				theme: {
					name: (name ?? titleIn(text) ?? fallback).slice(0, 100),
					mode: modeOf({ "editor.background": palette.background }),
					palette,
					editor,
					terminal,
					...(set === undefined ? {} : { given: set }),
				},
				workedOut: base === undefined && !Object.keys(KEYS).every(isSaid),
			},
		];
	});
	if (made.length === 0) return { kind: "empty" };
	const themes = made.slice(0, MOST_THEMES);
	return {
		kind: "themes",
		themes: themes.map(({ theme }) => theme),
		more: made.length > themes.length,
		workedOut: themes.some(({ workedOut }) => workedOut),
		// The names around it can be those of someone's whole settings.
		problems: problems.filter(({ kind }) => kind !== "unknownName"),
	};
}

/** The themes the text has a part for, as it writes them. */
function themesNamed(text: string): readonly string[] {
	const names = new Map<string, string>();
	for (const { name: group, value } of groupIn(text)?.members ?? []) {
		if (group !== COLORS && group !== TOKENS) continue;
		for (const key of membersOf(value).keys())
			if (/^(?:\[[^\]]+\])+$/.test(key))
				for (const [, name = ""] of key.matchAll(/\[([^\]]+)\]/g))
					if (name.trim() !== "" && !names.has(name.trim().toLowerCase()))
						names.set(name.trim().toLowerCase(), name.trim());
	}
	return [...names.values()];
}

/** The colors that the editor filled in as comments for the theme `name`. */
function notesIn(text: string, name: string): Readonly<Record<string, Hex>> {
	const notes = [COLORS, TOKENS].flatMap((group) => {
		const [, after] = partIn(text, group, `[${name}]`).split(NOTE);
		return [...(after ?? "").matchAll(/^\s*\/\/ "([\w.]+)": ("#\w+"),$/gm)];
	});
	return colorsOf(notes.map(([, key = "", color = ""]) => [key, JSON.parse(color)]));
}

function colorsOfRest(text: string): Readonly<Record<string, Hex>> {
	const rest = groupIn(text)?.members.findLast(({ name }) => name === REST)?.value;
	if (rest === undefined) return {};
	return colorsOf(
		[...membersOf(rest).values()].map(({ name, value }) => [name, value.kind === "plain" ? value.value : undefined]),
	);
}

const colorsOf = (all: readonly (readonly [string, unknown])[]): Readonly<Record<string, Hex>> =>
	Object.fromEntries(
		all.flatMap(([name, value]) => {
			const color = opaque(value);
			return color === undefined ? [] : [[name, color]];
		}),
	);

/** The theme's name in the first line. */
function titleIn(text: string): string | undefined {
	const [first = ""] = text.trimStart().split("\n", 1);
	const name = first.startsWith(TITLE) ? first.slice(TITLE.length).trim() : "";
	return name === "" ? undefined : name;
}

/** `name`, or like it where one in `taken` is called so. */
export function freeName(name: string, taken: readonly string[]): string {
	const known = new Set(taken.map((each) => each.toLowerCase()));
	const base = name.slice(0, 80).trim();
	if (!known.has(name.toLowerCase())) return name;
	let next = `${base} (edited)`;
	for (let number = 2; known.has(next.toLowerCase()); number += 1) next = `${base} (edited ${number})`;
	return next;
}

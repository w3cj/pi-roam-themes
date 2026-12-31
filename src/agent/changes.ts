// What a card does to a person's themes when they press it: worked out from what they have then, not from what there was when
// the agent asked.

import type { RequestId } from "@earendil-works/pi-roam/v1";
import { kindOf, type IconKind, type IconSet } from "../icons/contract.ts";
import type { FoundTheme } from "../install/install.ts";
import { CODICON_SET } from "../interface-icons/contract.ts";
import { withMember, withoutMember, writtenIn } from "../json/edit.ts";
import { labelOf, NO_THEME, pickedTheme, sameTheme, withTheme } from "../library/library.ts";
import { withOverrides } from "../overrides/apply.ts";
import { partIn, withPart } from "../overrides/fill.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../overrides/keys.ts";
import { COLORS, readOverrides, TOKENS } from "../overrides/read.ts";
import { type DrawnColors, type Mode, MOST_THEMES, type ThemeEntry } from "../palette.ts";
import { freeName } from "../share/read-shared.ts";
import {
	type Ask,
	type Before,
	type Change,
	MOST_BEFORE,
	NONE,
	type Now,
	type Picks,
	type RowGiven,
	THIS_SESSION,
} from "./contract.ts";
import { colorNamed, faintAmong, faintTexts } from "./contrast.ts";

/** What a person has. */
export type Themes = {
	readonly picks: Picks;
	readonly library: readonly ThemeEntry[];
	readonly before: readonly Before[];
};

/** What the page knows beside it, and what it got from elsewhere for this ask. */
export type Around = {
	/** The mode their device has, for `system`. */
	readonly device: Mode;
	readonly sets: readonly IconSet[];
	/** The theme behind the link asked for. */
	readonly found?: FoundTheme | undefined;
	/** The sets just added for the ask, by their kind. */
	readonly added?: Partial<Record<IconKind, string>>;
	/** The icons that sessions and projects have now where the ask changes them. */
	readonly rows?: readonly RowGiven[];
};

/** Thrown for what can't be done with what there is; its message is for the agent. */
class NotPossible extends Error {}

/** `themes` after the ask on `card`; `problem`: it can't be done, and nothing changes. */
export function afterAsk(
	themes: Themes,
	ask: Ask,
	card: RequestId,
	around: Around,
): { readonly themes: Themes; readonly problem?: string } {
	if (ask.kind === "show") return { themes };
	try {
		if (ask.kind === "undo") {
			const back = putBack(themes, ask.card);
			return { themes: remembered(back, { card, picks: themes.picks, ...rowsOf(around), state: "undo" }) };
		}
		const next = changed(themes, ask, around);
		if (next.library.length > MOST_THEMES)
			throw new NotPossible(`They have ${MOST_THEMES} themes, the most there can be: they must remove one first.`);
		return {
			themes: remembered(next, { card, picks: themes.picks, ...rowsOf(around) }),
		};
	} catch (error) {
		if (error instanceof NotPossible) return { themes, problem: error.message };
		throw error;
	}
}

const rowsOf = ({ rows = [] }: Around) => (rows.length === 0 ? {} : { rows: [...rows] });

const remembered = (themes: Themes, was: Before): Themes => ({
	...themes,
	before: [...themes.before, was].slice(-MOST_BEFORE),
});

/** The change that an undo takes back: the one on `card`, else the newest that still counts. */
export const changeToUndo = (before: readonly Before[], card?: string): Before | undefined =>
	before.findLast((each) => (card === undefined ? each.state === undefined : each.card === card));

function putBack({ library, picks, before }: Themes, card: string | undefined): Themes {
	const was = changeToUndo(before, card);
	if (was === undefined)
		throw new NotPossible(
			card === undefined
				? "There is no change of an agent's to take back."
				: "That change is too long ago to take back.",
		);
	const at = before.indexOf(was);
	return {
		picks: { ...picks, ...was.picks },
		library,
		// Those after it went with it.
		before: before.map((each, index) => (index < at ? each : { ...each, state: "undone" })),
	};
}

/** The icons of sessions and projects that taking back a change gives them again: the oldest there were. */
export function rowsBack(before: readonly Before[], card?: string): readonly RowGiven[] {
	const was = changeToUndo(before, card);
	const all = was === undefined ? [] : before.slice(before.indexOf(was)).flatMap(({ rows = [] }) => rows);
	return [...new Map(all.toReversed().map((row) => [row.workspace, row])).values()];
}

/** A session or project a person has. */
export type Place = { readonly workspace: string; readonly name: string };

/** The icons `ask` gives, each to all of that name; `missing`: they have none of these. */
export function rowsAsked(
	ask: Ask,
	places: readonly Place[],
	session: string | undefined,
): { readonly rows: readonly RowGiven[]; readonly missing: readonly string[] } {
	const asked = ask.kind === "change" || ask.kind === "create" ? Object.entries(ask.rowIcons ?? {}) : [];
	const missing: string[] = [];
	const rows = asked.flatMap(([name, given]) => {
		const own = same(name, THIS_SESSION) && session !== undefined ? [session] : [];
		const found = own.length > 0 ? own : places.filter((each) => same(each.name, name)).map((each) => each.workspace);
		if (found.length === 0) missing.push(name);
		const icon: RowGiven["icon"] = given === null ? { kind: "own" } : { kind: "line", ...given };
		return found.map((workspace) => ({ workspace, icon }));
	});
	return { rows, missing };
}

/** The mode to pick so that `wanted` shows: as it is where it does already, so it goes on following the device. */
export const modeToShow = (picks: Picks, wanted: Picks["mode"] | undefined, device: Mode): Picks["mode"] =>
	wanted === undefined || modeOf(picks, device) === wanted ? picks.mode : wanted;

/** The mode shown. */
export const modeOf = (picks: Picks, device: Mode): Mode => (picks.mode === "system" ? device : picks.mode);

function changed(themes: Themes, ask: Exclude<Ask, { kind: "undo" | "show" }>, around: Around): Themes {
	const { picks: before } = themes;
	const { fileIcons, interfaceIcons, sessionIcons } = ask;
	const picks: Picks = {
		...before,
		mode: ask.kind === "create" ? modeToShow(before, ask.mode, around.device) : (ask.mode ?? before.mode),
		...(fileIcons === undefined ? {} : { fileIcons: setNamed("file", fileIcons, around) }),
		...(interfaceIcons === undefined ? {} : { interfaceIcons: setNamed("interface", interfaceIcons, around) }),
		...(sessionIcons === undefined ? {} : { sessionIcons }),
	};
	if (ask.kind === "create") return added({ ...themes, picks }, ask.theme);
	const next =
		around.found === undefined
			? { ...themes, picks: withPicked(themes, picks, ask.theme, around) }
			: added({ ...themes, picks }, around.found);
	return { ...next, picks: withColors(next, ask, around.device) };
}

/**
 * `theme` among theirs and in use. The same one from the same place is renewed, and one made or shared is never written over
 * one of theirs.
 */
function added(themes: Themes, given: FoundTheme): Themes {
	const taken = themes.library.map(({ name }) => name);
	const theme = given.from === undefined ? { ...given, name: freeName(given.name, taken) } : given;
	const library = withTheme(themes.library, theme);
	const id = library.find((each) => sameTheme(each, theme))?.id ?? NO_THEME;
	return { ...themes, library, picks: { ...themes.picks, [theme.mode]: id } };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function withPicked({ library }: Themes, picks: Picks, name: string | undefined, { device }: Around): Picks {
	if (name === undefined) return picks;
	const mode = modeOf(picks, device);
	if (same(name, NONE)) return { ...picks, [mode]: NO_THEME };
	const named = library.filter((theme) => same(theme.name, name) || same(labelOf(library, theme), name));
	const theme = named.find((each) => each.mode === mode) ?? named[0];
	if (theme === undefined)
		throw new NotPossible(
			`They have no theme “${name}”. Theirs: ${namesOf(library).join(", ") || "none"}. Find others with find.`,
		);
	return { ...picks, [theme.mode]: theme.id };
}

function setNamed(kind: IconKind, name: string, { sets, added: fresh }: Around): string {
	if (same(name, NONE)) return "";
	if (kind === "interface" && same(name, CODICON_SET)) return CODICON_SET;
	const own = fresh?.[kind] ?? sets.find((each) => kindOf(each.set) === kind && same(each.name, name))?.set;
	if (own === undefined)
		throw new NotPossible(
			`They have no such icons as “${name}”. Name the Marketplace extension, such as PKief.material-icon-theme.`,
		);
	return own;
}

/** The text of their own colors with those of `ask`. */
function withColors({ picks, library }: Themes, ask: Change, device: Mode): Picks {
	const colors = Object.entries(ask.colors ?? {});
	if (colors.length === 0) return picks;
	const mode = modeOf(picks, device);
	const theme = pickedTheme(library, mode, picks[mode]);
	if (theme === undefined)
		throw new NotPossible(`They have no ${mode} theme in use, and colors go over a theme. Pick or make one first.`);
	const label = labelOf(library, theme);
	const every = ask.over === "every theme";
	if (!every && /[[\]]/.test(label))
		throw new NotPossible(`Colors can't be for “${label}” alone, for the brackets in its name.`);
	const overrides = colors.reduce((text, [name, color]) => {
		const group = Object.hasOwn(TOKEN_KEYS, name) ? TOKENS : COLORS;
		const there = (every ? writtenIn(text, group) : partIn(text, group, `[${label}]`)) || "{}";
		const next = color === null ? withoutMember(there, name) : withMember(there, name, JSON.stringify(color));
		return every ? withMember(text, group, next) : withPart(text, group, `[${label}]`, next);
	}, picks.overrides);
	return { ...picks, overrides };
}

/** The theme shown, with their own colors over it. */
function shownTheme({ picks, library }: Themes, device: Mode): { theme: ThemeEntry; drawn: DrawnColors } | undefined {
	const mode = modeOf(picks, device);
	const theme = pickedTheme(library, mode, picks[mode]);
	if (theme === undefined) return undefined;
	const { overrides } = readOverrides(picks.overrides);
	return { theme, drawn: withOverrides(theme, [theme.name, labelOf(library, theme)], overrides) };
}

const namesOf = (library: readonly ThemeEntry[]) =>
	library.map((theme) => `${labelOf(library, theme)} (${theme.mode})`);

/** What the person has now, for the agent; `whole`: the shown theme's colors too. */
export function nowOf(themes: Themes, { device, sets }: Around, whole: boolean): Now {
	const { picks, library } = themes;
	const nameIn = (mode: Mode) => {
		const theme = pickedTheme(library, mode, picks[mode]);
		return theme === undefined ? "Pi Roam's own" : labelOf(library, theme);
	};
	const setName = (set: string) =>
		set === CODICON_SET ? "Codicons" : (sets.find((each) => each.set === set)?.name ?? "Pi Roam's own");
	const shown = whole ? shownTheme(themes, device)?.drawn : undefined;
	return {
		mode: picks.mode === "system" ? `system (${device} now)` : picks.mode,
		dark: nameIn("dark"),
		light: nameIn("light"),
		fileIcons: setName(picks.fileIcons),
		interfaceIcons: setName(picks.interfaceIcons),
		...(picks.sessionIcons === undefined ? {} : { sessionIcons: picks.sessionIcons }),
		ownColors: picks.overrides,
		themes: namesOf(library),
		iconSets: sets.map(({ name, set }) => `${name} (${kindOf(set)})`),
		...(shown === undefined
			? {}
			: {
					colors: Object.fromEntries(
						[...Object.keys(COLOR_KEYS), ...Object.keys(TOKEN_KEYS)].flatMap((name) => {
							const color = colorNamed(shown, name);
							return color === undefined ? [] : [[name, color]];
						}),
					),
				}),
	};
}

/** What the agent should know of what `ask` came to. */
export function notesOn(themes: Themes, ask: Ask, { device, found }: Around): string[] {
	if (ask.kind !== "change" && ask.kind !== "create") return [];
	const mode = modeOf(themes.picks, device);
	const taken = ask.kind === "create" ? ask.theme : found;
	const shown = shownTheme(themes, device);
	const own = shown === undefined ? 0 : ownOver(themes, shown.theme);
	return [
		...(taken !== undefined && taken.mode !== mode
			? [
					`It is a ${taken.mode} theme and they use ${mode} mode now, so it doesn't show: change mode to ${taken.mode}.`,
				]
			: []),
		...(taken !== undefined && taken.mode === mode && own > 0
			? [`${own} colors of their own lie over every theme, this one too (ownColors).`]
			: []),
		...(ask.kind === "change" && ask.colors !== undefined && shown !== undefined
			? faintTexts(shown.drawn, Object.keys(ask.colors)).map((each) => `Hard to read: ${each}.`)
			: []),
	];
}

/** Whether what `ask` changes leaves a text that is hard to read, as far as it can be told before the press. */
export function leavesFaint(themes: Themes, ask: Ask, device: Mode): boolean {
	if (ask.kind === "create") return faintTexts(ask.theme).length > 0;
	if (ask.kind !== "change" || ask.colors === undefined) return false;
	const { theme, mode, colors, over } = ask;
	const change: Ask = {
		kind: "change",
		colors,
		...(theme === undefined ? {} : { theme }),
		...(mode === undefined ? {} : { mode }),
		...(over === undefined ? {} : { over }),
	};
	const { themes: next, problem } = afterAsk(themes, change, "" as RequestId, { device, sets: [] });
	// A theme that is still to be got: only the colors asked for are known.
	const shown = problem === undefined ? shownTheme(next, device) : undefined;
	return (shown === undefined ? faintAmong(colors) : faintTexts(shown.drawn, Object.keys(colors))).length > 0;
}

const ownOver = ({ picks }: Themes, theme: ThemeEntry) =>
	readOverrides(picks.overrides).overrides.filter(
		({ themes }) => themes === undefined || themes.includes(theme.name.toLowerCase()),
	).length;

// The person's text of colors with those of a theme filled in, and what of it is their own again. A color is filled in as
// it is drawn, so nothing looks different by it; one that would change something by being set, such as one name for two
// colors, is filled in as a comment.

import { sheetFor } from "../apply/css.ts";
import type { Filled } from "../json-editor/use-filled.ts";
import { groupIn, withLines, withMember, withoutMembers, writtenIn } from "../json/edit.ts";
import type { Member } from "../json/read.ts";
import { actionOf, type DrawnColors, lineOf } from "../palette.ts";
import { withOverrides } from "./apply.ts";
import { COLOR_KEYS, type Sets, TOKEN_KEYS } from "./keys.ts";
import { COLORS, type Override, readOverrides, TOKENS } from "./read.ts";

/** Before the colors filled in as comments. */
export const NOTE = "// These also change other parts. Remove the slashes to use one.";
const GROUPS = [
	[COLORS, COLOR_KEYS],
	[TOKENS, TOKEN_KEYS],
] as const;

/** A theme with what it is called: the name its part of the text has first. */
export type NamedTheme = { readonly colors: DrawnColors; readonly names: readonly [string, ...string[]] };

/** `saved` filled in with `theme`; as it is without one, or where it can't be read or the name can't be written. */
export function filledIn(saved: string, theme: NamedTheme | undefined): Filled {
	if (theme === undefined || /[[\]]/.test(theme.names[0]) || readOverrides(saved).broken !== undefined)
		return { text: saved, own: (text) => ({ kept: text, at: [] }) };
	const part = `[${theme.names[0]}]`;
	/** By group and name, the color there is without the theme's own part saying one. */
	const standard = new Map<string, string>();
	const comments = new Set([NOTE]);
	const text = GROUPS.reduce((all, [group, keys]) => {
		const there = partIn(all, group, part);
		const known = new Set(groupIn(there)?.members.map(({ name }) => name));
		const plain = drawing(all, theme);
		const lines: string[] = [];
		const notes: string[] = [];
		for (const [name, sets] of Object.entries(keys)) {
			const { color, same } = known.has(name)
				? drawing(withPart(all, group, part, withoutNames(there, [name])), theme)(sets)
				: plain(sets);
			if (color === undefined) continue;
			const line = `${JSON.stringify(name)}: ${JSON.stringify(color)},`;
			if (same) standard.set(`${group} ${name}`, color.toLowerCase());
			else comments.add(`// ${line}`);
			if (!known.has(name)) (same ? lines : notes).push(same ? line : `// ${line}`);
		}
		const more = notes.length === 0 ? lines : [...lines, NOTE, ...notes];
		return withPart(all, group, part, there === "" || isEmpty(there) ? newPart(more) : withLines(there, more));
	}, saved);

	/** Whether `member` of the theme's part of `group` is as it was filled in. */
	const isFilled = (group: string, { name, value }: Member) =>
		value.kind === "plain" && String(value.value).toLowerCase() === standard.get(`${group} ${name}`);
	const own = (now: string) => {
		if (readOverrides(now).broken !== undefined) return { kept: now, at: undefined };
		const at = placesIn(now).flatMap(({ group, block, member }) =>
			isPart(block, part) && isFilled(group, member) ? [] : [member.start],
		);
		if (now === text) return { kept: saved, at };
		const kept = GROUPS.reduce((all, [group]) => {
			const there = partIn(all, group, part);
			if (there === "") return all;
			const uncommented = there
				.split("\n")
				.filter((line) => !comments.has(line.trim()))
				.join("\n");
			return withPart(
				all,
				group,
				part,
				withoutMembers(uncommented, (member) => isFilled(group, member)),
			);
		}, now);
		return { kept: isEmpty(kept) || kept.trim() === "" ? "" : kept, at };
	};
	return { text, own };
}

/** Tells what color something has with `text`, and whether all stays the same when the theme's part says that color. */
export function drawing(text: string, { colors, names }: NamedTheme) {
	const { overrides } = readOverrides(text);
	const drawn = withOverrides(colors, names, overrides);
	const sheet = (more: readonly Override[]) =>
		sheetFor({ dark: withOverrides(colors, names, [...overrides, ...more]), light: undefined });
	const now = sheet([]);
	return (sets: Sets) => {
		const color = colorOf(sets, drawn);
		return { color, same: color !== undefined && sheet([{ sets, color }]) === now };
	};
}

/** The color a theme has for what `sets` says. */
export function colorOf(sets: Sets, { palette, editor, terminal, given }: DrawnColors): string | undefined {
	if (sets.given === "line") return given?.line ?? lineOf(palette);
	if (sets.given === "action") return given?.action ?? actionOf(palette);
	if (sets.palette !== undefined) return palette[sets.palette];
	if (sets.editor !== undefined) return editor[sets.editor];
	if (sets.terminal === undefined) return undefined;
	return typeof sets.terminal === "number" ? terminal.ansi[sets.terminal] : terminal[sets.terminal];
}

/** Capitals don't matter in a theme's name. */
const isPart = (name: string | undefined, part: string) => name?.toLowerCase() === part.toLowerCase();
const isEmpty = (text: string) => /^\s*\{\s*\}\s*$/.test(text);

type Place = { readonly group: string; readonly block?: string; readonly member: Member };

/** Every color in `text`, with the theme's part it is in, if any. */
function placesIn(text: string): readonly Place[] {
	const { members } = groupIn(text) ?? { members: [] };
	return members.flatMap(({ name: group, value }) => {
		if (value.kind !== "object" || !GROUPS.some(([each]) => each === group)) return [];
		return value.members.flatMap((member): Place[] =>
			member.name.startsWith("[") && member.value.kind === "object"
				? member.value.members.map((inside) => ({ group, block: member.name, member: inside }))
				: [{ group, member }],
		);
	});
}

/** The part called `part` of `group` as it is written; empty: there is none. */
export function partIn(text: string, group: string, part: string): string {
	const colors = writtenIn(text, group) ?? "";
	const own = groupIn(colors)?.members.findLast(({ name }) => isPart(name, part));
	return own?.value.kind === "object" ? colors.slice(own.value.start, own.value.end) : "";
}

/** `text` with `written` as that part. One with nothing in it goes, and so does a group left with nothing. */
export function withPart(text: string, group: string, part: string, written: string): string {
	const colors = writtenIn(text, group) ?? "{}";
	const name = groupIn(colors)?.members.findLast((member) => isPart(member.name, part))?.name ?? part;
	const next = isEmpty(written)
		? withoutNames(colors, [name])
		: isEmpty(colors)
			? `{\n\t\t${JSON.stringify(part)}: ${written},\n\t}`
			: withMember(colors, name, written);
	return isEmpty(next) ? withoutNames(text, [group]) : withMember(text, group, next);
}

const withoutNames = (text: string, names: readonly string[]) =>
	withoutMembers(text, ({ name }) => names.includes(name));

const newPart = (lines: readonly string[]) => `{\n${lines.map((line) => `\t\t\t${line}\n`).join("")}\t\t}`;

// The colors of a theme written into the person's text, to change from there. What is written looks as it did: a color
// that would change something by being set, such as one name for two colors, is written as a comment.

import { sheetFor } from "../apply/css.ts";
import { groupIn, withMember, writtenIn } from "../json/edit.ts";
import { membersOf } from "../json/read.ts";
import { actionOf, type DrawnColors, lineOf, type ThemeColors } from "../palette.ts";
import { withOverrides } from "./apply.ts";
import { COLOR_KEYS, type Sets, TOKEN_KEYS } from "./keys.ts";
import { COLORS, type Override, readOverrides, TOKENS } from "./read.ts";

const NOTE = "// These also change other parts. Remove the slashes to use one.";

/**
 * `text` with the colors of `theme` in its groups for the one called `name`, those there left as they are; `names`: all
 * it is called. `undefined`: the text can't be read, or the name can't be written.
 */
export function filledIn(text: string, theme: ThemeColors, name: string, names: readonly string[]): string | undefined {
	const { overrides, broken } = readOverrides(text);
	if (broken !== undefined || /[[\]]/.test(name)) return undefined;
	const look = (more: readonly Override[]) =>
		sheetFor({ dark: withOverrides(theme, names, [...overrides, ...more]), light: undefined });
	const drawn = withOverrides(theme, names, overrides);
	const now = look([]);
	return [
		{ group: COLORS, keys: COLOR_KEYS },
		{ group: TOKENS, keys: TOKEN_KEYS },
	].reduce((all, { group, keys }) => {
		const colors = Object.entries(keys).flatMap(([key, sets]) => {
			const color = colorOf(sets, drawn);
			return color === undefined ? [] : [{ key, color, same: look([{ sets, color }]) === now }];
		});
		return withGroup(all, group, name, colors);
	}, text);
}

type Written = { readonly key: string; readonly color: string; readonly same: boolean };

/** The color a theme has for what `sets` says. */
export function colorOf(sets: Sets, { palette, editor, terminal, given }: DrawnColors): string | undefined {
	if (sets.given === "line") return given?.line ?? lineOf(palette);
	if (sets.given === "action") return given?.action ?? actionOf(palette);
	if (sets.palette !== undefined) return palette[sets.palette];
	if (sets.editor !== undefined) return editor?.[sets.editor];
	if (terminal === undefined || sets.terminal === undefined) return undefined;
	return typeof sets.terminal === "number" ? terminal.ansi[sets.terminal] : terminal[sets.terminal];
}

function withGroup(text: string, group: string, name: string, colors: readonly Written[]): string {
	const all = writtenIn(text, group) ?? "";
	const members = groupIn(all)?.members ?? [];
	const own = members.findLast((member) => member.name.toLowerCase() === `[${name}]`.toLowerCase());
	const block = own === undefined ? "" : all.slice(own.value.start, own.value.end);
	const there = groupIn(block);
	if (own !== undefined && there !== undefined && there.members.length > 0) {
		const known = membersOf(there);
		const more = colors.filter(({ key, same }) => same && !known.has(key));
		const next = more.reduce((written, { key, color }) => withMember(written, key, JSON.stringify(color)), block);
		return withMember(text, group, withMember(all, own.name, next));
	}
	const line = ({ key, color }: Written) => `${JSON.stringify(key)}: ${JSON.stringify(color)},`;
	const others = colors.filter(({ same }) => !same);
	const lines = [
		...colors.filter(({ same }) => same).map(line),
		...(others.length === 0 ? [] : [NOTE, ...others.map((each) => `// ${line(each)}`)]),
	];
	const written = `{\n${lines.map((each) => `\t\t\t${each}\n`).join("")}\t\t}`;
	const key = own?.name ?? `[${name}]`;
	return withMember(
		text,
		group,
		members.length === 0 ? `{\n\t\t${JSON.stringify(key)}: ${written},\n\t}` : withMember(all, key, written),
	);
}

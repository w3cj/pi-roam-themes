// A theme of the person's own, made here, by an agent or by someone who shared it: its colors are changed in the theme
// itself, not laid over it.

import { groupIn, withMember, withoutMembers, writtenIn } from "../json/edit.ts";
import type { DrawnColors } from "../palette.ts";
import { withOverrides } from "./apply.ts";
import { type NamedTheme, partIn, withPart } from "./fill.ts";
import { COLORS, readOverrides, TOKENS } from "./read.ts";

/**
 * What a save of `text` comes to for a theme of one's own: the theme with the colors that its part says, and the text
 * without them. One that the text says for every theme too stays, as it would win over the theme's.
 */
export function savedInto(
	text: string,
	{ colors, names }: NamedTheme,
): { readonly theme: DrawnColors; readonly rest: string } {
	const part = `[${names[0]}]`;
	let [own, rest] = ["{}", text];
	for (const group of [COLORS, TOKENS]) {
		const written = partIn(text, group, part);
		if (written === "") continue;
		own = withMember(own, group, `{ ${JSON.stringify(part)}: ${written} }`);
		const everywhere = new Set(groupIn(writtenIn(text, group) ?? "")?.members.map(({ name }) => name));
		rest = withPart(
			rest,
			group,
			part,
			withoutMembers(written, ({ name }) => !everywhere.has(name)),
		);
	}
	const { overrides } = readOverrides(own);
	return { theme: withOverrides(colors, names, overrides), rest: /^\s*\{\s*\}\s*$/.test(rest) ? "" : rest };
}

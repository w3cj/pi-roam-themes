// Changes to a JSON text that leave the rest of it as it is written, comments too.

import { type JsonNode, lineAt, type Member, membersOf, readJson } from "./read.ts";

type Group = Extract<JsonNode, { kind: "object" }>;

/** The group `text` is; `undefined`: it can't be read, or is something else. */
export function groupIn(text: string): Group | undefined {
	const read = readJson(text);
	return read.kind === "value" && read.node.kind === "object" ? read.node : undefined;
}

/** What is written as the value of `name` in the group `text` is. */
export function writtenIn(text: string, name: string): string | undefined {
	const group = groupIn(text);
	const value = group === undefined ? undefined : membersOf(group).get(name)?.value;
	return value === undefined ? undefined : text.slice(value.start, value.end);
}

/** `text` with `written` as the value of `name`: in its place, or at the end. A text that is no group is begun anew. */
export function withMember(text: string, name: string, written: string): string {
	const group = groupIn(text);
	if (group === undefined) return `{\n\t${JSON.stringify(name)}: ${written}\n}\n`;
	const there = membersOf(group).get(name)?.value;
	if (there !== undefined) return text.slice(0, there.start) + written + text.slice(there.end);
	const last = group.members.at(-1);
	const comma = last !== undefined && commaAfter(text, last.value.end) !== undefined;
	return withLines(text, [`${JSON.stringify(name)}: ${written}${comma ? "," : ""}`]);
}

/** The group `text` is with `lines` at its end, after a comma where it needs one. */
export function withLines(text: string, lines: readonly string[]): string {
	const group = groupIn(text);
	if (group === undefined) return text;
	const brace = group.end - 1;
	const last = group.members.at(-1);
	const before =
		last === undefined || commaAfter(text, last.value.end) !== undefined
			? text.slice(0, brace)
			: `${text.slice(0, last.value.end)},${text.slice(last.value.end, brace)}`;
	const indent = indentOf(text, group);
	// The brace stays as far in as it is.
	const margin = /\n([ \t]*)$/.exec(text.slice(0, brace))?.[1] ?? "";
	return `${before.trimEnd()}\n${lines.map((line) => indent + line).join("\n")}\n${margin}${text.slice(brace)}`;
}

/** `text` without `name`, and without the line it leaves empty. */
export const withoutMember = (text: string, name: string): string =>
	withoutMembers(text, (member) => member.name === name);

/** `text` without those of its members that are `gone`, and without the lines they leave empty. */
export function withoutMembers(text: string, gone: (member: Member) => boolean): string {
	const { members } = groupIn(text) ?? { members: [] };
	const cuts = members.filter(gone).map(({ start, value }): [number, number] => {
		const end = (commaAfter(text, value.end) ?? value.end - 1) + 1;
		const line = text.lastIndexOf("\n", start - 1);
		const next = text.indexOf("\n", end);
		const alone = line >= 0 && next >= 0 && (text.slice(line, start) + text.slice(end, next)).trim() === "";
		return alone ? [line, next] : [start, end];
	});
	const last = members.at(-1);
	const left = members.findLast((member) => !gone(member));
	// The last ones go: the comma before them with them, unless the text ends its lines so.
	if (last !== undefined && left !== undefined && left !== last && commaAfter(text, last.value.end) === undefined) {
		const comma = commaAfter(text, left.value.end);
		if (comma !== undefined) cuts.push([comma, comma + 1]);
	}
	return cuts.toSorted(([a], [b]) => b - a).reduce((all, [start, end]) => all.slice(0, start) + all.slice(end), text);
}

/** Where the comma after `at` is, past white space and comments. */
function commaAfter(text: string, at: number): number | undefined {
	const between = /^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/.exec(text.slice(at))?.[0].length ?? 0;
	return text[at + between] === "," ? at + between : undefined;
}

/** What the group's names are set in by, as its first one on a line of its own is. */
function indentOf(text: string, group: Group): string {
	const first = group.members.find(({ start }) => lineAt(text, start) > lineAt(text, group.start));
	if (first === undefined) return "\t";
	return /[ \t]*$/.exec(text.slice(0, first.start))?.[0] ?? "\t";
}

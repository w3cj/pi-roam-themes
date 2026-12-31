// Changes to a JSON text that leave the rest of it as it is written, comments too.

import { type JsonNode, lineAt, membersOf, readJson } from "./read.ts";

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
	const brace = group.end - 1;
	const last = group.members.at(-1);
	const comma = last === undefined ? undefined : commaAfter(text, last.value.end);
	const before =
		last === undefined || comma !== undefined
			? text.slice(0, brace)
			: `${text.slice(0, last.value.end)},${text.slice(last.value.end, brace)}`;
	const member = `${indentOf(text, group)}${JSON.stringify(name)}: ${written}${comma === undefined ? "" : ","}`;
	return `${before.trimEnd()}\n${member}\n${text.slice(brace)}`;
}

/** `text` without `name`, and without the line it leaves empty. */
export function withoutMember(text: string, name: string): string {
	const group = groupIn(text);
	const index = group?.members.findLastIndex((member) => member.name === name) ?? -1;
	const member = group?.members[index];
	if (group === undefined || member === undefined) return text;
	const comma = commaAfter(text, member.value.end);
	let [start, end] = [member.start, (comma ?? member.value.end - 1) + 1];
	const line = text.lastIndexOf("\n", start - 1);
	const next = text.indexOf("\n", end);
	if (line >= 0 && next >= 0 && (text.slice(line, start) + text.slice(end, next)).trim() === "")
		[start, end] = [line, next];
	let head = text.slice(0, start);
	// The last one goes: the comma of the one before it with it, unless the text ends its lines so.
	const previous = group.members[index - 1];
	if (comma === undefined && previous !== undefined) {
		const left = commaAfter(text, previous.value.end);
		if (left !== undefined) head = head.slice(0, left) + head.slice(left + 1);
	}
	// It may be written twice.
	return withoutMember(head + text.slice(end), name);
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

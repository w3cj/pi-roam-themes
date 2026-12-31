// The person's text of color overrides, in the shape of VS Code's settings, read into the colors it sets. What can't be
// used is left out and told, and the rest still counts.

import { opaque } from "../color.ts";
import { type JsonNode, type JsonProblem, linesIn, membersOf, readJson } from "../json/read.ts";
import { COLOR_KEYS, type Sets, TOKEN_KEYS } from "./keys.ts";

export const COLORS = "workbench.colorCustomizations";
export const TOKENS = "editor.tokenColorCustomizations";

/** A color as written, for every theme or for those named (in lower case). */
export type Override = { readonly sets: Sets; readonly color: string; readonly themes?: readonly string[] };

export type OverrideProblem = {
	readonly line: number;
	readonly kind: "unknownName" | "unknownColor" | "notColor" | "notObject";
	/** The name it is about. */
	readonly name: string;
	/** What is wrong: the name, or its value. */
	readonly from: number;
	readonly to: number;
};

export type ReadOverrides = {
	readonly overrides: readonly Override[];
	readonly problems: readonly OverrideProblem[];
	/** The text can't be read at all. */
	readonly broken?: { readonly problem: JsonProblem | "notObject"; readonly at: number };
};

const NONE: ReadOverrides = { overrides: [], problems: [] };

export function readOverrides(text: string): ReadOverrides {
	if (text.trim() === "") return NONE;
	const read = readJson(text);
	if (read.kind === "problem") return { ...NONE, broken: read };
	if (read.node.kind !== "object") return { ...NONE, broken: { problem: "notObject", at: read.node.start } };
	const overrides: Override[] = [];
	const problems: OverrideProblem[] = [];
	const lineOf = linesIn(text);
	const tell = (kind: OverrideProblem["kind"], name: string, from: number, to: number) => {
		problems.push({ kind, name, from, to, line: lineOf(from) });
	};
	/** The colors in `node`; its parts for one theme come after those for all, to win over them. */
	const group = (name: string, node: JsonNode, keys: Readonly<Record<string, Sets>>, themes?: readonly string[]) => {
		if (node.kind !== "object") return tell("notObject", name, node.start, node.end);
		const own: (() => void)[] = [];
		for (const { name: key, start, nameEnd, value } of membersOf(node).values()) {
			const named = themes === undefined ? themesIn(key) : undefined;
			if (named !== undefined) {
				own.push(() => group(key, value, keys, named));
				continue;
			}
			const sets = Object.hasOwn(keys, key) ? keys[key] : undefined;
			const color = colorIn(value, keys === TOKEN_KEYS);
			if (sets === undefined) tell("unknownColor", key, start, nameEnd);
			else if (color === undefined) tell("notColor", key, value.start, value.end);
			else overrides.push({ sets, color, ...(themes === undefined ? {} : { themes }) });
		}
		for (const each of own) each();
	};
	for (const { name, start, nameEnd, value } of membersOf(read.node).values()) {
		if (name === COLORS) group(name, value, COLOR_KEYS);
		else if (name === TOKENS) group(name, value, TOKEN_KEYS);
		else tell("unknownName", name, start, nameEnd);
	}
	return { overrides, problems: problems.toSorted((a, b) => a.from - b.from) };
}

/** The themes a key such as `[Nord]` or `[Nord][Dracula]` is for; `undefined`: it names none. */
function themesIn(key: string): readonly string[] | undefined {
	if (!/^(?:\[[^\]]+\])+$/.test(key)) return undefined;
	return [...key.matchAll(/\[([^\]]+)\]/g)].map(([, name = ""]) => name.trim().toLowerCase());
}

/** A color's text. The code's may also be written as VS Code's long form, whose color alone is used. */
function colorIn(node: JsonNode, long: boolean): string | undefined {
	if (long && node.kind === "object") {
		const foreground = membersOf(node).get("foreground")?.value;
		return foreground === undefined ? undefined : colorIn(foreground, false);
	}
	return node.kind === "plain" && opaque(node.value) !== undefined ? String(node.value) : undefined;
}

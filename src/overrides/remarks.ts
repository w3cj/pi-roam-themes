// What of the person's text of colors isn't used, and why a text can't be read, in words.

import type { JsonProblem } from "../json/read.ts";
import { messages } from "../messages.ts";
import type { Remark } from "./contract.ts";
import { type OverrideProblem, readOverrides } from "./read.ts";

export const remarksOn = (text: string): readonly Remark[] => inWords(readOverrides(text).problems);

export function inWords(problems: readonly OverrideProblem[]): readonly Remark[] {
	return problems.map(({ line, from, to, kind, name }) => ({
		line,
		from,
		to,
		text: messages.message(kind, name),
	}));
}

export const BROKEN = {
	value: "jsonValue",
	name: "jsonName",
	colon: "jsonColon",
	comma: "jsonComma",
	string: "jsonString",
	comment: "jsonComment",
	end: "jsonEnd",
	deep: "jsonDeep",
	after: "jsonAfter",
	notObject: "jsonObject",
} as const satisfies Readonly<Record<JsonProblem | "notObject", string>>;

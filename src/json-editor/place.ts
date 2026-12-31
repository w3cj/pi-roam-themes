// Where a place in a JSON text is, for what can be written there: which object it is in, and whether a name or a value
// goes there. It counts on nothing being right but what stands before it.

import { saidBy, type Token, tokensOf } from "./tokens.ts";

export type Place = {
	readonly at: "name" | "value";
	/** The names that lead to it: for a value its own is the last. */
	readonly path: readonly string[];
	/** What is written there now; nothing: both are the place itself. */
	readonly from: number;
	readonly to: number;
	/** Where what is said there starts: after its quote. */
	readonly said: number;
	/** The object's other names, before and after. */
	readonly others: ReadonlySet<string>;
	/** What comes next, past space and comments. */
	readonly next: Token["kind"] | undefined;
	/** Where a comma is missing before it. */
	readonly comma?: number;
	/** No object is there yet. */
	readonly bare?: true;
};

type Open = {
	readonly array: boolean;
	/** The name whose value it is. */
	readonly name: string | undefined;
	readonly names: { name: string; from: number }[];
	wants: "name" | "colon" | "value" | "comma";
	key: string | undefined;
	/** Where its last value ends. */
	end: number;
};

/** `undefined`: nothing can be written there, such as in a comment or after a name. */
export function placeIn(text: string, pos: number, tokens = tokensOf(text)): Place | undefined {
	const touches = ({ from, to, kind, ...token }: Token) =>
		from < pos &&
		(kind === "string" || kind === "comment"
			? pos < to || (pos === to && !("closed" in token && token.closed))
			: kind === "word" && pos <= to);
	const own = tokens.find(touches);
	if (own?.kind === "comment") return undefined;
	const start = own?.from ?? pos;
	const stack: Open[] = [];
	const before = tokens.filter(({ to, kind }) => to <= start && kind !== "comment");
	for (const token of before) step(stack, token, text);

	const after = tokens.filter(({ from, kind }) => from >= (own?.to ?? pos) && kind !== "comment");
	const next = after[0]?.kind;
	const written = { from: start, to: own?.to ?? pos, said: own?.kind === "string" ? start + 1 : start, next };
	const inside = stack.at(-1);
	if (inside === undefined)
		return before.length === 0 && after.length === 0
			? { at: "name", path: [], ...written, others: new Set(), bare: true }
			: undefined;
	if (inside.array || inside.wants === "colon") return undefined;
	const path = stack.flatMap(({ name }, index) => (index === 0 || name === undefined ? [] : [name]));
	// An array on the way: nothing known is in there.
	if (stack.some(({ array }) => array)) return undefined;
	const others = new Set([...inside.names.map(({ name }) => name), ...namesAfter(text, after)]);
	if (inside.wants === "value") return { at: "value", path: [...path, inside.key ?? ""], ...written, others };
	const place = { at: "name", path, ...written, others } as const;
	if (inside.wants === "name") return place;
	// After a value without a comma, a new line begins the next name.
	return text.slice(inside.end, start).includes("\n") ? { ...place, comma: inside.end } : undefined;
}

/** Takes one more part of the text in. */
function step(stack: Open[], token: Token, text: string): void {
	const inside = stack.at(-1);
	const ended = (end: number) => {
		const now = stack.at(-1);
		if (now === undefined) return;
		now.wants = "comma";
		now.end = end;
	};
	switch (token.kind) {
		case "{":
		case "[":
			stack.push({
				array: token.kind === "[",
				name: inside?.key,
				names: [],
				wants: token.kind === "[" ? "value" : "name",
				key: undefined,
				end: token.to,
			});
			return;
		case "}":
		case "]":
			stack.pop();
			return ended(token.to);
		case ":":
			if (inside?.wants === "colon") inside.wants = "value";
			return;
		case ",":
			if (inside !== undefined) inside.wants = inside.array ? "value" : "name";
			return;
		case "string":
		case "word":
			if (inside === undefined) return;
			if (inside.array || inside.wants === "value") return ended(token.to);
			// Also where a comma is missing before it.
			inside.key = saidBy(text, token);
			inside.names.push({ name: inside.key, from: token.from });
			inside.wants = "colon";
			return;
		case "comment":
	}
}

/** The names that follow in the same object. */
function namesAfter(text: string, after: readonly Token[]): readonly string[] {
	const names: string[] = [];
	let depth = 0;
	for (const [index, token] of after.entries()) {
		if (token.kind === "{" || token.kind === "[") depth += 1;
		else if (token.kind === "}" || token.kind === "]") depth -= 1;
		else if (depth === 0 && token.kind === "string" && after[index + 1]?.kind === ":")
			names.push(saidBy(text, token));
		if (depth < 0) break;
	}
	return names;
}

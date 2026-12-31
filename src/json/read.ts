// JSON as people write it: with comments and trailing commas. Each value keeps its place in the text, so an error can
// name its line and a change can leave the rest as it is written. Styles and Themes each have this same file.

export type JsonNode = { readonly start: number; readonly end: number } & (
	| { readonly kind: "object"; readonly members: readonly Member[] }
	| { readonly kind: "array"; readonly items: readonly JsonNode[] }
	| { readonly kind: "plain"; readonly value: string | number | boolean | null }
);

/** `start` and `nameEnd`: where its name does, quotes and all. */
export type Member = {
	readonly name: string;
	readonly start: number;
	readonly nameEnd: number;
	readonly value: JsonNode;
};

/** What is wrong with a text, in the order it is read: only the first is told. */
export type JsonProblem = "value" | "name" | "colon" | "comma" | "string" | "comment" | "end" | "deep" | "after";

export type ReadJson =
	| { readonly kind: "value"; readonly node: JsonNode }
	| { readonly kind: "problem"; readonly problem: JsonProblem; readonly at: number };

/** No one nests settings so deep; a hostile text could exhaust the stack. */
const DEEPEST = 50;

class Wrong extends Error {
	readonly problem: JsonProblem;
	readonly at: number;
	constructor(problem: JsonProblem, at: number) {
		super(problem);
		this.problem = problem;
		this.at = at;
	}
}

export function readJson(text: string): ReadJson {
	let at = text.startsWith("\uFEFF") ? 1 : 0;

	/** Moves past white space and comments. */
	const skip = () => {
		for (;;) {
			while (/\s/.test(text[at] ?? "")) at += 1;
			if (text.startsWith("//", at)) {
				const end = text.indexOf("\n", at);
				at = end < 0 ? text.length : end;
			} else if (text.startsWith("/*", at)) {
				const end = text.indexOf("*/", at + 2);
				if (end < 0) throw new Wrong("comment", at);
				at = end + 2;
			} else return;
		}
	};
	const string = (): string => {
		const start = at;
		at += 1;
		while (text[at] !== '"') {
			if (at >= text.length || text[at] === "\n") throw new Wrong("string", start);
			at += text[at] === "\\" ? 2 : 1;
		}
		at += 1;
		try {
			return JSON.parse(text.slice(start, at)) as string;
		} catch {
			throw new Wrong("string", start);
		}
	};
	/** The parts between `open`, where the text is, and `close`, each read by `part`. */
	const parts = (close: string, part: () => void) => {
		at += 1;
		for (;;) {
			skip();
			if (text[at] === close) break;
			part();
			skip();
			if (text[at] === close) break;
			if (at >= text.length) throw new Wrong("end", at);
			if (text[at] !== ",") throw new Wrong("comma", at);
			at += 1;
		}
		at += 1;
	};
	const value = (depth: number): JsonNode => {
		if (depth > DEEPEST) throw new Wrong("deep", at);
		const start = at;
		if (text[at] === "{") {
			const members: Member[] = [];
			parts("}", () => {
				const named = at;
				if (at >= text.length) throw new Wrong("end", at);
				if (text[at] !== '"') throw new Wrong("name", at);
				const name = string();
				const nameEnd = at;
				skip();
				if (text[at] !== ":") throw new Wrong("colon", at);
				at += 1;
				skip();
				members.push({ name, start: named, nameEnd, value: value(depth + 1) });
			});
			return { kind: "object", members, start, end: at };
		}
		if (text[at] === "[") {
			const items: JsonNode[] = [];
			parts("]", () => items.push(value(depth + 1)));
			return { kind: "array", items, start, end: at };
		}
		if (text[at] === '"') return { kind: "plain", value: string(), start, end: at };
		if (at >= text.length) throw new Wrong("end", at);
		const word = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w.])/.exec(
			text.slice(at, at + 400),
		)?.[0];
		if (word === undefined) throw new Wrong("value", at);
		at += word.length;
		return { kind: "plain", value: JSON.parse(word) as number | boolean | null, start, end: at };
	};

	try {
		skip();
		const node = value(0);
		skip();
		if (at < text.length) throw new Wrong("after", at);
		return { kind: "value", node };
	} catch (error) {
		if (error instanceof Wrong)
			return { kind: "problem", problem: error.problem, at: Math.min(error.at, text.length) };
		throw error;
	}
}

/** The line `at` is on, the first being 1. */
export function lineAt(text: string, at: number): number {
	return text.slice(0, at).split("\n").length;
}

/** The same for many places in one text, which isn't gone through anew for each. */
export function linesIn(text: string): (at: number) => number {
	const ends: number[] = [];
	for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) ends.push(at);
	return (at) => {
		let [low, high] = [0, ends.length];
		while (low < high) {
			const middle = (low + high) >> 1;
			if (ends[middle]! < at) low = middle + 1;
			else high = middle;
		}
		return low + 1;
	};
}

/** The members of an object by their names, where one is named twice the last, as `JSON.parse` has it. */
export function membersOf(node: JsonNode): ReadonlyMap<string, Member> {
	return new Map(node.kind === "object" ? node.members.map((member) => [member.name, member]) : []);
}

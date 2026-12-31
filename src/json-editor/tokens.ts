// A JSON text taken apart as it is while someone writes it, comments and mistakes too: no text is refused.

export type Token = { readonly from: number; readonly to: number } & (
	| { readonly kind: "{" | "}" | "[" | "]" | ":" | "," }
	/** `closed`: it has its second quote. */
	| { readonly kind: "string"; readonly closed: boolean }
	/** `closed`: nothing written right after it belongs to it. */
	| { readonly kind: "comment"; readonly closed: boolean }
	/** A number, `true`, or whatever is written without quotes. */
	| { readonly kind: "word" }
);

const PART = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*\\?"?|[{}[\]:,]|(?:(?!\/[/*])[^\s"{}[\]:,])+/g;

export function tokensOf(text: string): readonly Token[] {
	return [...text.matchAll(PART)].map((match): Token => {
		const part = match[0];
		const place = { from: match.index, to: match.index + part.length };
		if (part.startsWith('"')) return { ...place, kind: "string", closed: /^"(?:\\.|[^"\\])*"$/.test(part) };
		if (part.startsWith("//")) return { ...place, kind: "comment", closed: false };
		if (part.startsWith("/*")) return { ...place, kind: "comment", closed: /^\/\*[\s\S]*\*\/$/.test(part) };
		return /^[{}[\]:,]$/.test(part)
			? { ...place, kind: part as "{" | "}" | "[" | "]" | ":" | "," }
			: { ...place, kind: "word" };
	});
}

export type Look = "name" | "string" | "number" | "keyword" | "comment" | "punctuation";

/** What `tokens[index]` is drawn as: a string before a colon is a name. */
export function lookOf(text: string, tokens: readonly Token[], index: number): Look {
	const token = tokens[index]!;
	if (token.kind === "comment") return "comment";
	if (token.kind === "string") {
		let after = index + 1;
		while (tokens[after]?.kind === "comment") after += 1;
		return tokens[after]?.kind === ":" ? "name" : "string";
	}
	if (token.kind !== "word") return "punctuation";
	return /^-?\d/.test(text.slice(token.from, token.to)) ? "number" : "keyword";
}

/** What a string or a word says, without its quotes. */
export function saidBy(text: string, { from, to, kind }: Token): string {
	const part = text.slice(from, to);
	if (kind !== "string") return part;
	try {
		return JSON.parse(part) as string;
	} catch {
		return part.replace(/^"|"$/g, "");
	}
}

// Where in a text a mistake is, for the line under it.

import { type Token, tokensOf } from "./tokens.ts";

/** A mistake, in words. */
export type Mark = { readonly from: number; readonly to: number; readonly text: string };

/** What stands at `at`, in full; past the last of it, that. */
export function rangeAt(text: string, at: number, tokens: readonly Token[] = tokensOf(text)) {
	const own = tokens.find(({ to }) => to > at) ?? tokens.at(-1);
	return own === undefined ? { from: 0, to: text.length } : { from: own.from, to: own.to };
}

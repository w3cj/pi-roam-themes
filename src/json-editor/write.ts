// Writing a name or a value that was picked, with the quotes, the colon and the commas it takes there.

import type { Place } from "./place.ts";
import type { Shape } from "./shape.ts";

export type Written = {
	readonly changes: readonly { readonly from: number; readonly to?: number; readonly insert: string }[];
	/** Where to write on, in the changed text. */
	readonly at: number;
};

export function withName(text: string, place: Place, name: string, shape: Shape | undefined): Written {
	const { from, to, next } = place;
	const key = JSON.stringify(name);
	// Another name for a value that is there.
	if (next === ":") return { changes: [{ from, to, insert: key }], at: from + key.length };
	if (place.bare) {
		const { before, after } = member(key, shape, "\t", ",");
		const start = `{\n\t${before}`;
		return { changes: [{ from, to, insert: `${start}${after}\n}\n` }], at: from + start.length };
	}
	const margin = /^[\t ]*/.exec(text.slice(text.lastIndexOf("\n", from - 1) + 1, from))?.[0] ?? "";
	const { before, after } = member(key, shape, margin, next === "," ? "" : ",");
	const missing = place.comma === undefined ? [] : [{ from: place.comma, insert: "," }];
	return {
		changes: [...missing, { from, to, insert: before + after }],
		at: from + missing.length + before.length,
	};
}

/** A name with room for its value, which goes between the two parts. */
function member(key: string, shape: Shape | undefined, margin: string, comma: string) {
	return shape?.kind === "group"
		? { before: `${key}: {\n${margin}\t`, after: `\n${margin}}${comma}` }
		: { before: `${key}: `, after: comma };
}

export function withValue({ from, to, next }: Place, value: string | number | boolean): Written {
	const insert = JSON.stringify(value) + (next === "," ? "" : ",");
	return { changes: [{ from, to, insert }], at: from + insert.length };
}

// A set's icons by name, for people to pick from.

import type { Icon } from "./pack.ts";

/** An icon by its place in the set, with a name to read: `file_type_rust` is "rust", `folder-src` "src folder". */
export type Named = { readonly id: number; readonly title: string };

/** The icons with `text` in their names, those that start with it first; all of them for no text. */
export function iconsNamed(icons: readonly Pick<Icon, "name">[], text: string): Named[] {
	const wanted = wordsOf(text);
	// Of names that have the text as well, the shorter has less else.
	const byLength = (a: Named, b: Named) => (wanted.length === 0 ? 0 : a.title.length - b.title.length);
	return icons
		.flatMap(({ name }, id) => {
			const words = wordsOf(name);
			// The same icon for light mode, or of an open folder.
			if (/^(light|open|opened)$/.test(words.at(-1) ?? "") && words.length > 1) return [];
			const title = titleOf(words);
			const ranks = wanted.map((word) => rankOf(words, word));
			return ranks.includes(NOT_IN) ? [] : [{ id, title, rank: Math.max(0, ...ranks) }];
		})
		.toSorted(
			(a, b) => a.rank - b.rank || byLength(a, b) || (a.title < b.title ? -1 : a.title > b.title ? 1 : a.id - b.id),
		)
		.map(({ id, title }) => ({ id, title }));
}

const NOT_IN = 3;

/** How well `words` have `word`: 0 as one of them, 1 at the start of one, 2 inside one. */
function rankOf(words: readonly string[], word: string): number {
	if (words.includes(word)) return 0;
	if (words.some((each) => each.startsWith(word))) return 1;
	return words.some((each) => each.includes(word)) ? 2 : NOT_IN;
}

function wordsOf(name: string): string[] {
	return name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function titleOf(words: readonly string[]): string {
	const own = words.filter((word) => !/^(file|type|folder)$/.test(word));
	if (own.length === 0) return words.join(" ");
	return [...own, ...(words.includes("folder") ? ["folder"] : [])].join(" ");
}

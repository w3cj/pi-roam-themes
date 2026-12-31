// The icon a session gets from its name: by whole words that are in the lists, and by no other. What makes it what it is
// wins ("Fix the login bug" is a bug), then a technology, then its topic, then what is done. Of two alike, the first.

import { QUIET, RANKED } from "./icon-words.ts";
import { AFTER, BEFORE, PLAIN, TECHNOLOGIES } from "./technologies.ts";
import { formsOf, wordsOf } from "./words.ts";

export type Suggestion = {
	/** A built-in icon's id. */
	readonly icon: string;
	/** Files whose icon in the person's set goes before it (`technologies.ts`). */
	readonly files: readonly string[];
};

type Known = Suggestion & { readonly rank: number };

const NO_FILES: readonly string[] = [];
const [KIND, TECHNOLOGY, TOPIC, ACTION] = [0, 1, 2, 3];

const listed = (icon: string, words: string, rank: number, files = NO_FILES) =>
	words.split(" ").map((word): [string, Known] => [word, { icon, files, rank: QUIET.has(word) ? ACTION : rank }]);

const KNOWN = new Map([
	...RANKED.actions.flatMap(([icon, , words]) => listed(icon, words, ACTION)),
	...RANKED.topics.flatMap(([icon, , words]) => listed(icon, words, TOPIC)),
	...TECHNOLOGIES.flatMap(({ icon, words, files }) =>
		listed(icon, words, TECHNOLOGY, files === "" ? NO_FILES : files.split(" ")),
	),
	...RANKED.kinds.flatMap(([icon, , words]) => listed(icon, words, KIND)),
]);

/** For a session called `name`; `undefined`: nothing in it says one. */
export function suggestionFor(name: string): Suggestion | undefined {
	const words = wordsOf(name);
	const found = words.flatMap((word, at) => {
		const next = words[at + 1];
		// Two words that make one, such as "dark mode", say more than either.
		const known =
			(next === undefined ? undefined : KNOWN.get(word + next)) ?? technologyAt(words, at) ?? knownAs(word);
		return known ?? [];
	});
	return found.toSorted((a, b) => a.rank - b.rank)[0];
}

function knownAs(word: string): Known | undefined {
	for (const form of formsOf(word)) {
		const known = KNOWN.get(form);
		if (known !== undefined) return known;
	}
	return undefined;
}

/** The technology whose name is a plain word too, where those around it say it is meant. */
function technologyAt(words: readonly string[], at: number): Known | undefined {
	const word = words[at] ?? "";
	const name = Object.hasOwn(PLAIN, word) ? PLAIN[word] : undefined;
	if (name === undefined) return undefined;
	const [before, after] = [words[at - 1] ?? "", words[at + 1] ?? ""];
	const said =
		// A version.
		(/^\d+$/.test(after) && word.length > 1 && word !== "next") ||
		formsOf(after).some((form) => AFTER.has(form)) ||
		(before === "learn" && after === "") ||
		(["in", "to", "with"].includes(before) &&
			after === "" &&
			words.some((each) => formsOf(each).some((form) => BEFORE.has(form))));
	return said ? KNOWN.get(name) : undefined;
}

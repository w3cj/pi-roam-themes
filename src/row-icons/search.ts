// Finding a built-in icon by name.

import { ICON_WORDS } from "./icon-words.ts";
import { TECHNOLOGIES } from "./technologies.ts";

export type LineIcon = { readonly id: string; readonly title: string };

const ICONS = ICON_WORDS.map(([id, title, words]) => ({
	id,
	title,
	names: title.toLowerCase().split(" "),
	words: [words, ...TECHNOLOGIES.filter(({ icon }) => icon === id).map((each) => each.words)].join(" ").split(" "),
}));

/** The built-in icon called `name`, by its title or its id. */
export const lineCalled = (name: string): LineIcon | undefined =>
	ICONS.find(({ id, title }) => [id, title.toLowerCase()].includes(name.trim().toLowerCase()));

/** The built-in icons with every word of `text` at the start of one of theirs. */
export function linesNamed(text: string): readonly LineIcon[] {
	const wanted = text.toLowerCase().split(/\s+/).filter(Boolean);
	const starts = (own: readonly string[]) => wanted.every((word) => own.some((each) => each.startsWith(word)));
	// Those of that name before those only like it.
	return [
		...ICONS.filter(({ names }) => starts(names)),
		...ICONS.filter(({ names, words }) => !starts(names) && starts([...names, ...words])),
	];
}

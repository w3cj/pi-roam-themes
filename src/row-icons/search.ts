// Finding a built-in icon by name.

import { LINE_ICONS, type LineIcon } from "./line-icons.ts";

/** The built-in icons with every word of `text` at the start of one of theirs. */
export function linesNamed(text: string): readonly LineIcon[] {
	const wanted = text.toLowerCase().split(/\s+/).filter(Boolean);
	if (wanted.length === 0) return LINE_ICONS;
	const starts = (words: string) => {
		const own = words.toLowerCase().split(" ");
		return wanted.every((word) => own.some((each) => each.startsWith(word)));
	};
	// Those of that name before those only like it.
	return [
		...LINE_ICONS.filter(({ title }) => starts(title)),
		...LINE_ICONS.filter(({ title, words }) => !starts(title) && starts(`${title} ${words}`)),
	];
}

// A text shown with more in it than is saved: what the person can change is filled in, and only what they do change is
// kept. Whatever is saved meanwhile, the text they work in stays as it is.

import { useEffect, useState } from "react";

export type Filled = {
	/** What is saved, with the rest filled in. */
	readonly text: string;
	/** What of `text`, as the person has it now, is their own. */
	readonly own: (text: string) => Own;
};

export type Own = {
	/** As it is saved. Of an unchanged text: what was filled in to, to the letter. */
	readonly kept: string;
	/** Where it stands in the text; `undefined`: that can't be read now, as while a name is typed. */
	readonly at: readonly number[] | undefined;
};

type Shown = {
	readonly text: string;
	readonly filled: Filled;
	/** What is saved, as far as `text` is about. */
	readonly saved: string;
	readonly key: string;
};

/** Where unsaved text stays when its page is left. */
export type Left = {
	readonly read: () => Shown | undefined;
	readonly keep: (shown: Shown | undefined) => void;
};

export function leftText(): Left {
	let shown: Shown | undefined;
	return {
		read: () => shown,
		keep: (next) => {
			shown = next;
		},
	};
}

/**
 * `key`: what is filled in with, such as a theme. With another, or another text saved elsewhere, the text is filled anew,
 * but never over something unsaved.
 */
export function useFilled(saved: string, key: string, fill: (saved: string) => Filled, left?: Left) {
	const begin = (from: string): Shown => {
		const filled = fill(from);
		return { text: filled.text, filled, saved: from, key };
	};
	const [last, setShown] = useState(() => left?.read() ?? begin(saved));
	let shown = last;
	let own = shown.filled.own(shown.text);
	if (shown.saved !== saved || shown.key !== key) {
		const isSaved = own.kept === saved;
		if (own.kept === shown.saved || (isSaved && shown.key !== key)) {
			shown = begin(saved);
			own = shown.filled.own(shown.text);
		} else if (shown.saved !== saved) shown = { ...shown, saved };
		if (shown !== last) setShown(shown);
	}
	const unsaved = own.kept !== saved;
	useEffect(() => left?.keep(unsaved ? shown : undefined), [left, shown, unsaved]);
	return {
		text: shown.text,
		own,
		unsaved,
		type: (text: string) => setShown((now) => ({ ...now, text })),
		/** The text of what is saved again, or of `from`. */
		startOver: (from = saved) => setShown(begin(from)),
	};
}

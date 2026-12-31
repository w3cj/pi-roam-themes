// A thin line before what is the person's own, in a text with more filled in.

import { type Range, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";

/** The places in the text whose lines are marked. */
export const setOwn = StateEffect.define<readonly number[]>();

const OWN = Decoration.line({ class: "cm-own" });

export const ownLines = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update: (lines, { changes, effects, state }) => {
		const told = effects.find((effect) => effect.is(setOwn));
		if (told === undefined) return lines.map(changes);
		const starts = new Set((told.value as readonly number[]).map((at) => state.doc.lineAt(at).from));
		return Decoration.set(
			[...starts].map((from): Range<Decoration> => OWN.range(from)),
			true,
		);
	},
	provide: (field) => EditorView.decorations.from(field),
});

// What the editor offers at the cursor: the names an object can still have, and a name's values.

import {
	type Completion,
	type CompletionContext,
	type CompletionResult,
	type CompletionSource,
	pickedCompletion,
	startCompletion,
} from "@codemirror/autocomplete";
import type { EditorView } from "@codemirror/view";
import { isColor } from "./colors.ts";
import { type Place, placeIn } from "./place.ts";
import { type Name, type Shape, shapeAt } from "./shape.ts";
import { withName, withValue, type Written } from "./write.ts";

/** A color to show beside the option. */
export type Offered = Completion & { readonly color?: string };

/** `shape`: read each time, as it follows the theme in use. */
export function completionOf(shape: () => Shape): CompletionSource {
	return (context: CompletionContext): CompletionResult | null => {
		const text = context.state.doc.toString();
		const place = placeIn(text, context.pos);
		if (place === undefined) return null;
		// Unasked it comes with a quote or a letter, and after a colon; not with each new line.
		if (!context.explicit && place.from === place.to && place.at === "name") return null;
		const known = shapeAt(shape(), place.path);
		const options = place.at === "name" ? namesOf(known, place) : valuesOf(known, place);
		return options.length === 0 ? null : { from: place.said, options, validFor: /^[^"\n]*$/ };
	};
}

function namesOf(shape: Shape | undefined, place: Place): Offered[] {
	if (shape?.kind !== "group") return [];
	return shape.names
		.filter(({ name }) => !place.others.has(name))
		.map((each, index) => ({
			label: each.name,
			type: each.shape.kind === "group" ? "namespace" : "property",
			info: () => explained(each),
			...inOrder(index),
			apply: (view, picked) => {
				write(view, picked, (now, text) => withName(text, now, each.name, each.shape));
				startCompletion(view);
			},
		}));
}

function valuesOf(shape: Shape | undefined, place: Place): Offered[] {
	if (shape?.kind !== "value" || place.next === "{") return [];
	return shape.options.map(({ value, about }, index) => ({
		label: String(value),
		type: "constant",
		...(about === undefined ? {} : { detail: about }),
		...(isColor(value) ? { color: value } : {}),
		...inOrder(index),
		apply: (view, picked) => write(view, picked, (now) => withValue(now, value)),
	}));
}

/** The shape's own order, where what is typed fits several alike. */
const inOrder = (index: number) => ({ boost: -index / 1000 });

function write(view: EditorView, picked: Completion, written: (place: Place, text: string) => Written): void {
	const { state } = view;
	const text = state.doc.toString();
	const place = placeIn(text, state.selection.main.head);
	if (place === undefined) return;
	const { changes, at } = written(place, text);
	view.dispatch({
		changes: [...changes],
		selection: { anchor: at },
		scrollIntoView: true,
		userEvent: "input.complete",
		annotations: pickedCompletion.of(picked),
	});
}

/** What is known of a name, for the panel beside the list and for a pointer that rests on it. */
export function explained({ about, facts = [] }: Name): HTMLElement | null {
	if (about === undefined && facts.length === 0) return null;
	const element = document.createElement("div");
	for (const [index, line] of [about ?? "", ...facts].entries()) {
		if (line === "") continue;
		const part = element.appendChild(document.createElement("div"));
		part.className = index === 0 ? "cm-about" : "cm-fact";
		part.textContent = line;
	}
	return element;
}

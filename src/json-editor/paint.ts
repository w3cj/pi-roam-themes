// The text's colors, and a small square before each color it says, which opens the browser's color picker.

import { type EditorState, type Extension, type Range, RangeSetBuilder, type Text } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from "@codemirror/view";
import { colorsAmong, inFull } from "./colors.ts";
import { type Token, tokensOf } from "./tokens.ts";

/** Each text is taken apart once, for all who ask. */
const read = new WeakMap<Text, readonly Token[]>();

export function tokensIn({ doc }: EditorState): readonly Token[] {
	const known = read.get(doc) ?? tokensOf(doc.toString());
	read.set(doc, known);
	return known;
}

const MARKS = {
	name: Decoration.mark({ class: "cm-name" }),
	string: Decoration.mark({ class: "cm-string" }),
	number: Decoration.mark({ class: "cm-number" }),
	keyword: Decoration.mark({ class: "cm-keyword" }),
	comment: Decoration.mark({ class: "cm-comment" }),
	punctuation: Decoration.mark({ class: "cm-punctuation" }),
} as const;

const painted = ViewPlugin.fromClass(
	class {
		decorations: DecorationSet;
		constructor(view: EditorView) {
			this.decorations = paint(view);
		}
		update(update: ViewUpdate) {
			if (update.docChanged || update.viewportChanged) this.decorations = paint(update.view);
		}
	},
	{ decorations: (plugin) => plugin.decorations },
);

function paint({ state, viewport }: EditorView): DecorationSet {
	const marks = new RangeSetBuilder<Decoration>();
	const tokens = tokensIn(state);
	for (const [index, token] of tokens.entries()) {
		if (token.to <= viewport.from) continue;
		if (token.from >= viewport.to) break;
		marks.add(token.from, token.to, MARKS[look(state, tokens, index)]);
	}
	return marks.finish();
}

function look(state: EditorState, tokens: readonly Token[], index: number): keyof typeof MARKS {
	const token = tokens[index]!;
	if (token.kind === "comment") return "comment";
	if (token.kind === "string") {
		let after = index + 1;
		while (tokens[after]?.kind === "comment") after += 1;
		return tokens[after]?.kind === ":" ? "name" : "string";
	}
	if (token.kind !== "word") return "punctuation";
	return /^-?\d/.test(state.sliceDoc(token.from, token.to)) ? "number" : "keyword";
}

/** The square before a color. A press on it, or a finger near it, opens the picker. */
class Swatch extends WidgetType {
	readonly color: string;
	readonly label: string;
	readonly fixed: boolean;

	/** `fixed`: the text can't be changed. */
	constructor(color: string, label: string, fixed: boolean) {
		super();
		this.color = color;
		this.label = label;
		this.fixed = fixed;
	}

	override eq(other: Swatch): boolean {
		return other.color === this.color && other.label === this.label && other.fixed === this.fixed;
	}

	toDOM(view: EditorView): HTMLElement {
		const { solid, alpha } = inFull(this.color);
		const square = document.createElement("span");
		square.className = "cm-swatch";
		square.dataset.color = this.color;
		square.style.setProperty("--color", this.color);
		if (this.fixed) return square;
		const input = square.appendChild(document.createElement("input"));
		input.type = "color";
		input.value = solid;
		// The text beside it says the same, and can be changed with the keyboard.
		input.tabIndex = -1;
		input.setAttribute("aria-label", this.label);
		input.addEventListener("input", () => square.style.setProperty("--color", input.value + alpha));
		// Once, when the picker is done: one step to undo.
		input.addEventListener("change", () => {
			const at = view.posAtDOM(square);
			const found = colorsAmong(view.state.doc.toString(), tokensIn(view.state)).find(
				({ token }) => token.from === at,
			);
			if (found === undefined) return;
			const { from, to } = found.token;
			view.dispatch({
				changes: { from, to, insert: JSON.stringify(input.value + alpha) },
				userEvent: "input.color",
			});
		});
		return square;
	}

	override ignoreEvent(): boolean {
		return true;
	}
}

const swatches = (label: string) =>
	ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;
			constructor(view: EditorView) {
				this.decorations = squares(view, label);
			}
			update(update: ViewUpdate) {
				if (update.docChanged || update.viewportChanged) this.decorations = squares(update.view, label);
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	);

function squares({ state, viewport }: EditorView, label: string): DecorationSet {
	const found = colorsAmong(state.doc.toString(), tokensIn(state));
	return Decoration.set(
		found
			.filter(({ token }) => token.to > viewport.from && token.from < viewport.to)
			.map(({ token, color }): Range<Decoration> =>
				Decoration.widget({ widget: new Swatch(color, label, state.readOnly), side: -1 }).range(token.from),
			),
	);
}

/** `pick`: the squares' name for a screen reader. */
export const paintedIn = (pick: string): Extension => [painted, swatches(pick)];

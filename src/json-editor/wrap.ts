// How a line too long for the editor goes on: under its own indent and a little further in, after a space where there is
// one. A color stays in one piece with its square, and so does a word with hyphens in it.

import { type Extension, RangeSetBuilder } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

/** How far in a line goes on at most, in columns: a narrow editor keeps room for the text. */
const MOST = 16;

/** Where a line with this indent goes on, in whole tabs: only then the stops of the tabs before it stay where they are. */
export function hangOf(indent: string, tab: number): number {
	let columns = 0;
	for (const each of indent) columns += each === "\t" ? tab - (columns % tab) : 1;
	return Math.min(MOST, (Math.floor(columns / tab) + 1) * tab);
}

/** Spaces between words, after which a line may break: elsewhere it may only inside of long text (look.ts). */
const GAP = Decoration.mark({ class: "cm-gap" });
/** A hyphen in a word: no line breaks after it. */
const JOINED = Decoration.mark({ class: "cm-joined" });

function wrapped({ state, visibleRanges }: EditorView): DecorationSet {
	const marks = new RangeSetBuilder<Decoration>();
	let next = 0;
	for (const { from, to } of visibleRanges)
		for (let at = Math.max(from, next); at <= to; at = next) {
			const line = state.doc.lineAt(at);
			next = line.to + 1;
			const indent = /^[ \t]*/.exec(line.text)?.[0] ?? "";
			const style = `--hang: ${hangOf(indent, state.tabSize)}ch`;
			marks.add(line.from, line.from, Decoration.line({ attributes: { style } }));
			for (const { 0: found, index } of line.text.matchAll(/(?<=\S)(?:[ \t]+|-)(?=\S)/g))
				marks.add(line.from + index, line.from + index + found.length, found === "-" ? JOINED : GAP);
		}
	return marks.finish();
}

export const wrapping: Extension = [
	EditorView.lineWrapping,
	ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;
			constructor(view: EditorView) {
				this.decorations = wrapped(view);
			}
			update({ docChanged, viewportChanged, view }: ViewUpdate) {
				if (docChanged || viewportChanged) this.decorations = wrapped(view);
			}
		},
		{ decorations: (plugin) => plugin.decorations },
	),
];

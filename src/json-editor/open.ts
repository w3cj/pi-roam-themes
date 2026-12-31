// The editor itself: CodeMirror, set up for JSON with comments.

import {
	acceptCompletion,
	autocompletion,
	closeBrackets,
	closeBracketsKeymap,
	closeCompletion,
	completionKeymap,
} from "@codemirror/autocomplete";
import {
	defaultKeymap,
	history,
	historyKeymap,
	indentWithTab,
	isolateHistory,
	toggleTabFocusMode,
	undoDepth,
} from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, indentOnInput, indentUnit } from "@codemirror/language";
import {
	type Diagnostic,
	forEachDiagnostic,
	linter,
	nextDiagnostic,
	previousDiagnostic,
	setDiagnostics,
} from "@codemirror/lint";
import { Annotation, Compartment, EditorState, type Extension, Prec, Transaction } from "@codemirror/state";
import {
	closeHoverTooltips,
	EditorView,
	hasHoverTooltips,
	hoverTooltip,
	keymap,
	lineNumbers,
	type Rect,
	tooltips,
} from "@codemirror/view";
import { completionOf, explained, type Offered } from "./completion.ts";
import { drawnIn } from "./look.ts";
import type { Mark } from "./marks.ts";
import { ownLines, setOwn } from "./own-lines.ts";
import { paintedIn, tokensIn } from "./paint.ts";
import { placeIn } from "./place.ts";
import { nameAt, type Shape } from "./shape.ts";
import { structure } from "./structure.ts";
import { saidBy } from "./tokens.ts";
import { wrapping } from "./wrap.ts";

/** The editor's own words, in the reader's language. */
export type Words = {
	/** What the text is. */
	readonly label: string;
	/** How to leave it with the keyboard, as Tab indents. */
	readonly leave: string;
	/** What the square before a color does. */
	readonly pick: string;
};

/** What can change while it is open. */
export type Given = { readonly words: Words; readonly disabled: boolean; readonly invalid: boolean };

export type Editor = {
	readonly give: (given: Given) => void;
	/** Shows `text`. `undoable`: the person asked for the change, so they can take it back. */
	readonly show: (text: string, undoable: boolean) => void;
	readonly mark: (text: string, marks: readonly Mark[]) => void;
	/** Marks the lines with these places of `text`. */
	readonly tell: (text: string, own: readonly number[]) => void;
	/** Goes there. */
	readonly select: (from: number, to: number) => void;
	readonly close: () => void;
};

/** Changes that aren't typed, and so aren't told. */
/** More mistakes than this aren't underlined: no one reads them, and a hostile text could have thousands. */
const MOST_MARKS = 200;

const Shown = Annotation.define<true>();

const JSON_RULES = [
	{
		closeBrackets: { brackets: ["{", "[", '"'] },
		commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
		indentOnInput: /^\s*[}\]]$/,
	},
];

export function openEditor(
	host: HTMLElement,
	start: Given & { readonly text: string; readonly shape: () => Shape; readonly onText: (text: string) => void },
): Editor {
	const root = drawnIn(host);
	const given = new Compartment();
	const layer = document.createElement("div");
	layer.className = "layer";
	layer.popover = "manual";
	const raise = () => {
		if (layer.isConnected && !layer.matches(":popover-open")) layer.showPopover();
	};

	const view = new EditorView({
		parent: root,
		root,
		state: EditorState.create({
			doc: start.text,
			extensions: [
				// The text stays as it is written, a Windows line's end too.
				EditorState.lineSeparator.of("\n"),
				EditorState.tabSize.of(2),
				indentUnit.of("\t"),
				EditorState.languageData.of(() => JSON_RULES),
				given.of(givenIn(start)),
				history(),
				lineNumbers(),
				foldGutter({ markerDOM: foldMark }),
				wrapping,
				structure,
				indentOnInput(),
				bracketMatching(),
				closeBrackets(),
				autocompletion({
					override: [completionOf(start.shape)],
					defaultKeymap: false,
					icons: false,
					positionInfo: besideList,
					addToOptions: [{ render: (option) => square((option as Offered).color), position: 20 }],
				}),
				linter(null),
				ownLines,
				changedMarks,
				explaining(start.shape),
				tooltips({ parent: layer, position: "fixed", tooltipSpace: shownSpace }),
				Prec.highest(
					keymap.of([
						// An open list is all that Escape closes, not also the dialog around the editor.
						{ key: "Escape", run: closePopup, stopPropagation: true },
						{ key: "Tab", run: acceptCompletion },
						...completionKeymap.filter(({ key }) => key !== "Escape"),
					]),
				),
				keymap.of([
					// CodeMirror's own key for it on a Mac types a character there.
					{ key: "Ctrl-m", run: toggleTabFocusMode },
					{ key: "F8", run: nextDiagnostic, shift: previousDiagnostic },
					...closeBracketsKeymap,
					...foldKeymap,
					...historyKeymap,
					...defaultKeymap,
					indentWithTab,
				]),
				EditorView.domEventHandlers({ focus: raise, pointerover: raise }),
				EditorView.updateListener.of(({ docChanged, state, transactions }) => {
					if (docChanged && !transactions.every((each) => each.annotation(Shown)))
						start.onText(state.doc.toString());
				}),
			],
		}),
	});
	root.append(layer);
	raise();
	// The page sees only the element around the editor, not a text field: without this its own one-letter keys would answer
	// what is typed.
	const typing = (event: KeyboardEvent) => {
		if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) event.stopPropagation();
	};
	host.addEventListener("keydown", typing);

	let waiting: ReturnType<typeof setTimeout> | undefined;
	return {
		give: (next) => view.dispatch({ effects: given.reconfigure(givenIn(next)) }),
		show: (text, undoable) => {
			const now = view.state.doc.toString();
			if (text === now) return;
			view.dispatch({
				changes: between(now, text),
				annotations: [
					Shown.of(true),
					isolateHistory.of("full"),
					Transaction.addToHistory.of(undoable || undoDepth(view.state) > 0),
				],
			});
		},
		// Not at each key: what is being written is wrong until it is done.
		mark: (text, marks) => {
			clearTimeout(waiting);
			waiting = setTimeout(
				() => {
					if (view.state.doc.toString() !== text) return;
					const found = marks.slice(0, MOST_MARKS).map(({ from, to, text: message }) => ({
						from,
						to,
						message,
						severity: "error" as const,
					}));
					view.dispatch(setDiagnostics(view.state, found));
				},
				marks.length === 0 ? 0 : 400,
			);
		},
		tell: (text, own) => {
			if (view.state.doc.toString() === text) view.dispatch({ effects: setOwn.of(own) });
		},
		select: (from, to) => {
			view.focus();
			view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true });
		},
		close: () => {
			clearTimeout(waiting);
			host.removeEventListener("keydown", typing);
			view.destroy();
			layer.remove();
		},
	};
}

const givenIn = ({ words, disabled, invalid }: Given): Extension => [
	EditorState.readOnly.of(disabled),
	EditorView.editable.of(!disabled),
	EditorView.contentAttributes.of({
		"aria-label": words.label,
		"aria-description": words.leave,
		"aria-invalid": String(invalid),
		"aria-disabled": String(disabled),
	}),
	paintedIn(words.pick),
];

/** A line under what is being changed goes at once: it would grow with what is typed. `mark` tells what is still wrong. */
const changedMarks = EditorState.transactionExtender.of(({ startState, changes, docChanged }) => {
	if (!docChanged) return null;
	const kept: Diagnostic[] = [];
	let gone = false;
	forEachDiagnostic(startState, (mark, from, to) => {
		if (changes.touchesRange(from, to)) gone = true;
		else kept.push({ ...mark, from: changes.mapPos(from), to: changes.mapPos(to) });
	});
	return gone ? { effects: setDiagnostics(startState, kept).effects } : null;
});

/** Where a name is explained: at the list's side, or where there is no room, over or under the whole of it. */
function besideList(view: EditorView, list: Rect, option: Rect, info: Rect, space: Rect) {
	const least = 180;
	const side = (name: "left" | "right", room: number) => ({
		style: `${name}: 100%; top: ${option.top - list.top}px; max-width: ${Math.min(room - 8, 320)}px`,
	});
	if (space.right - list.right > least) return side("left", space.right - list.right);
	if (list.left - space.left > least) return side("right", list.left - space.left);
	const height = info.bottom - info.top;
	const line = view.coordsAtPos(view.state.selection.main.head);
	const under = line === null || list.top >= line.top;
	const room = under ? space.bottom - list.bottom : list.top - space.top;
	const wide = `left: -1px; width: ${list.right - list.left}px`;
	return { style: room < height ? "display: none" : `${wide}; ${under ? "top" : "bottom"}: 100%` };
}

function closePopup(view: EditorView): boolean {
	if (closeCompletion(view)) return true;
	if (!hasHoverTooltips(view.state)) return false;
	view.dispatch({ effects: closeHoverTooltips });
	return true;
}

/** The description of the name the pointer rests on. */
const explaining = (shape: () => Shape): Extension =>
	hoverTooltip(({ state }, pos) => {
		const token = tokensIn(state).find(({ from, to, kind }) => kind === "string" && from <= pos && pos < to);
		if (token === undefined) return null;
		const text = state.doc.toString();
		const place = placeIn(text, token.from + 1, tokensIn(state));
		if (place?.at !== "name") return null;
		const name = nameAt(shape(), [...place.path, saidBy(text, token)]);
		const dom = name === undefined ? null : explained(name);
		if (dom === null) return null;
		dom.classList.add("cm-hover");
		return { pos: token.from, end: token.to, create: () => ({ dom }) };
	});

/** The part of `now` that is another in `next`: the cursor stays where the rest does. */
function between(now: string, next: string) {
	const most = Math.min(now.length, next.length);
	let from = 0;
	while (from < most && now[from] === next[from]) from += 1;
	let same = 0;
	while (same < most - from && now.at(-1 - same) === next.at(-1 - same)) same += 1;
	return { from, to: now.length - same, insert: next.slice(from, next.length - same) };
}

/** What is seen of the page: on a phone, the part its keyboard leaves. */
function shownSpace() {
	const seen = window.visualViewport;
	const [left, top] = [seen?.offsetLeft ?? 0, seen?.offsetTop ?? 0];
	return {
		left,
		top,
		right: left + (seen?.width ?? window.innerWidth),
		bottom: top + (seen?.height ?? window.innerHeight),
	};
}

function square(color: string | undefined): HTMLElement | null {
	if (color === undefined) return null;
	const element = document.createElement("span");
	element.className = "cm-swatch";
	element.style.setProperty("--color", color);
	return element;
}

function foldMark(open: boolean): HTMLElement {
	const mark = document.createElement("span");
	mark.textContent = open ? "⌄" : "›";
	return mark;
}

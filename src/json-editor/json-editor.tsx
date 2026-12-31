// A field for JSON as people write it, with comments and trailing commas: it offers the names and values a shape knows,
// explains them, underlines mistakes and shows colors. It knows nothing of the plugin it is in.
//
// Pi Roam Styles and Themes each have this same folder.

import { type CSSProperties, type Ref, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { Mark } from "./marks.ts";
import { type Editor, openEditor, type Words } from "./open.ts";
import type { Shape } from "./shape.ts";

export type JsonEditorHandle = {
	/** Goes to a part of the text. */
	readonly select: (from: number, to: number) => void;
};

export function JsonEditor({
	ref,
	text,
	onText,
	changed,
	shape,
	marks,
	words,
	disabled = false,
	invalid,
	lines,
}: {
	readonly ref?: Ref<JsonEditorHandle>;
	readonly text: string;
	/** Told what is typed. */
	readonly onText: (text: string) => void;
	/** Whether `text` is the person's own change, and not what is saved: then another text can be undone. */
	readonly changed: boolean;
	readonly shape: Shape;
	/** The mistakes in `text`. */
	readonly marks: readonly Mark[];
	readonly words: Words;
	readonly disabled?: boolean;
	readonly invalid: boolean;
	/** How many lines it is high: at least, and before it scrolls. */
	readonly lines: { readonly least: number; readonly most: number };
}) {
	const host = useRef<HTMLDivElement>(null);
	const editor = useRef<Editor>(undefined);
	const now = useRef({ text, shape, onText, words, disabled, invalid });
	useLayoutEffect(() => {
		now.current = { text, shape, onText, words, disabled, invalid };
	});
	useLayoutEffect(() => {
		if (host.current === null) return undefined;
		const opened = openEditor(host.current, {
			...now.current,
			shape: () => now.current.shape,
			onText: (typed) => now.current.onText(typed),
		});
		editor.current = opened;
		return () => {
			editor.current = undefined;
			opened.close();
		};
	}, []);
	useLayoutEffect(() => editor.current?.show(text, changed), [text, changed]);
	const { label, leave, pick } = words;
	useLayoutEffect(
		() => editor.current?.give({ words: { label, leave, pick }, disabled, invalid }),
		[label, leave, pick, disabled, invalid],
	);
	useLayoutEffect(() => editor.current?.mark(text, marks), [text, marks]);
	useImperativeHandle(ref, () => ({ select: (from, to) => editor.current?.select(from, to) }), []);
	return (
		<div
			data-disabled={disabled ? "" : undefined}
			data-invalid={invalid ? "" : undefined}
			data-json-editor=""
			ref={host}
			style={{ "--least": lines.least, "--most": lines.most } as CSSProperties}
		/>
	);
}

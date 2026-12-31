// JSON to read and copy, in its colors. A line too long for its place goes on under its own indent and a little further in,
// so there is nothing to scroll sideways.

import { CodeSnippet } from "@earendil-works/elanor-react";
import { type ReactNode, useMemo } from "react";
import { lookOf, tokensOf } from "../json-editor/tokens.ts";
import styles from "./json-text.module.css";

/** How many columns a tab takes. */
const TAB = 2;

export function JsonText({ text, className = "" }: { readonly text: string; readonly className?: string | undefined }) {
	const lines = useMemo(() => linesOf(text.trimEnd()), [text]);
	return (
		<CodeSnippet className={`${styles.snippet} ${className}`}>
			{lines.map(({ indent, parts }, index) => (
				<span className={styles.line} key={index} style={{ paddingInlineStart: `${indent + TAB}ch` }}>
					{parts}
					{"\n"}
				</span>
			))}
		</CodeSnippet>
	);
}

function linesOf(text: string): readonly { readonly indent: number; readonly parts: readonly ReactNode[] }[] {
	const tokens = tokensOf(text);
	let end = -1;
	/** The first that isn't wholly before the line. */
	let next = 0;
	return text.split("\n").map((line) => {
		const start = end + 1;
		end = start + line.length;
		const [space = ""] = /^\s*/.exec(line) ?? [];
		const parts: ReactNode[] = [];
		let at = start + space.length;
		while ((tokens[next]?.to ?? Infinity) <= at) next += 1;
		// A comment can go over several lines.
		for (let index = next; index < tokens.length; index += 1) {
			const { from, to } = tokens[index]!;
			if (from >= end) break;
			parts.push(
				text.slice(at, Math.max(at, from)),
				<span className={styles[lookOf(text, tokens, index)]} key={from}>
					{text.slice(Math.max(at, from), Math.min(to, end))}
				</span>,
			);
			at = Math.min(to, end);
		}
		parts.push(text.slice(at, end));
		return { indent: [...space].reduce((columns, each) => columns + (each === "\t" ? TAB : 1), 0), parts };
	});
}

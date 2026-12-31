// What follows from the text's braces: how far a line stands in, and what can be folded away.

import { foldService, indentService } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { tokensIn } from "./paint.ts";

const indented = indentService.of((context, pos) => {
	const { state, unit } = context;
	const line = context.lineAt(pos, -1);
	let depth = 0;
	for (const { kind, from } of tokensIn(state)) {
		if (from >= line.from) break;
		if (kind === "{" || kind === "[") depth += 1;
		if (kind === "}" || kind === "]") depth -= 1;
	}
	return Math.max(0, /^\s*[}\]]/.test(context.textAfterPos(pos)) ? depth - 1 : depth) * unit;
});

const folded = foldService.of((state, start, end) => {
	const open: number[] = [];
	for (const { kind, from, to } of tokensIn(state)) {
		if (kind === "{" || kind === "[") open.push(to);
		if (kind !== "}" && kind !== "]") continue;
		const begun = open.pop();
		// What the line opens and a later one closes.
		if (begun !== undefined && begun > start && begun <= end && from > end) return { from: begun, to: from };
	}
	return null;
});

export const structure: Extension = [indented, folded];

// Which colour a TextMate theme gives a piece of code, by its scopes (`tokenColors`). The rules are vscode-textmate's:
// a longer scope wins, then the more exact parents, then the later rule; a scope with no colour takes its parent's.

import { type Hex, opaque } from "../color.ts";

type Rule = { readonly scope: string; readonly parents: readonly string[]; readonly color: Hex };

/** The theme's rules that set a text colour, in its order. Entries that aren't rules are left out. */
export function colorRules(tokenColors: readonly unknown[]): readonly Rule[] {
	return tokenColors.flatMap((entry) => {
		if (typeof entry !== "object" || entry === null) return [];
		const { scope, settings } = entry as { scope?: unknown; settings?: { foreground?: unknown } | null };
		const color = opaque(settings?.foreground);
		if (color === undefined) return [];
		const selectors = Array.isArray(scope) ? scope : typeof scope === "string" ? scope.split(",") : [];
		return selectors.flatMap((selector) => {
			if (typeof selector !== "string") return [];
			const parents = selector
				.trim()
				.split(/\s+/)
				.filter((part) => part !== ">");
			const leaf = parents.pop();
			return leaf === undefined || leaf === "" ? [] : [{ scope: leaf, parents, color }];
		});
	});
}

/** The colour of code whose scopes are `stack`, the outermost first; `undefined`: the theme names none. */
export function colorOf(rules: readonly Rule[], stack: readonly string[]): Hex | undefined {
	for (let depth = stack.length - 1; depth >= 0; depth -= 1) {
		const scope = stack[depth] ?? "";
		let best: Rule | undefined;
		for (const rule of rules) {
			if (!within(scope, rule.scope) || !parentsMatch(rule.parents, stack.slice(0, depth))) continue;
			if (best === undefined || compare(rule, best) >= 0) best = rule;
		}
		if (best !== undefined) return best.color;
	}
	return undefined;
}

function within(scope: string, selector: string): boolean {
	return scope === selector || scope.startsWith(`${selector}.`);
}

function parentsMatch(parents: readonly string[], stack: readonly string[]): boolean {
	let left = parents.length;
	for (let i = stack.length - 1; i >= 0 && left > 0; i -= 1)
		if (within(stack[i] ?? "", parents[left - 1] ?? "")) left -= 1;
	return left === 0;
}

function compare(a: Rule, b: Rule): number {
	const depth = a.scope.split(".").length - b.scope.split(".").length;
	if (depth !== 0) return depth;
	for (let i = 1; i <= Math.min(a.parents.length, b.parents.length); i += 1) {
		const length = (a.parents.at(-i)?.length ?? 0) - (b.parents.at(-i)?.length ?? 0);
		if (length !== 0) return length;
	}
	return a.parents.length - b.parents.length;
}

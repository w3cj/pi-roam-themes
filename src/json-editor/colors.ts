// Colors as JSON says them: `#rgb`, `#rgba`, `#rrggbb` and `#rrggbbaa`.

import { saidBy, type Token } from "./tokens.ts";

const COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export const isColor = (value: unknown): value is string => typeof value === "string" && COLOR.test(value);

/** `color` in full: its red, green and blue, and what follows them where it is see-through. */
export function inFull(color: string): { readonly solid: string; readonly alpha: string } {
	const digits = color.slice(1).toLowerCase();
	const full = digits.length < 6 ? [...digits].map((digit) => digit + digit).join("") : digits;
	return { solid: `#${full.slice(0, 6)}`, alpha: full.slice(6) };
}

/** The values among `tokens` that are colors: not names, and nothing in comments. */
export function colorsAmong(text: string, tokens: readonly Token[]): readonly { token: Token; color: string }[] {
	const parts = tokens.filter(({ kind }) => kind !== "comment");
	return parts.flatMap((token, index) => {
		if (token.kind !== "string" || !token.closed || parts[index - 1]?.kind !== ":") return [];
		const color = saidBy(text, token);
		return isColor(color) ? [{ token, color }] : [];
	});
}

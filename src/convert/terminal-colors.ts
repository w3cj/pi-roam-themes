// The theme's terminal colors: its `terminal.*` keys, then for those it leaves out the colors of its code and its marks
// that come nearest. VS Code has fixed ones of its own there, which fit no theme.

import { contrast, type Hex, hueOf, legible, mix, readableOn, shownOver } from "../color.ts";
import type { Palette, TerminalColors } from "../palette.ts";

const NAMES = ["Black", "Red", "Green", "Yellow", "Blue", "Magenta", "Cyan", "White"] as const;

export function terminalColors(colors: Readonly<Record<string, unknown>>, p: Palette): TerminalColors {
	// Programs ask what the background is, and Pi Roam tells them the page's: one far from it would mislead them.
	const background =
		shownOver(colors, p.background)("terminal.background").find((color) => contrast(color, p.background) <= 1.5) ??
		p.background;
	const shown = shownOver(colors, background);
	const foreground = legible(shown("terminal.foreground")[0] ?? p.foreground, [background], 4.5);
	const dark = readableOn(background) === "#ffffff";
	/** The code's color nearest to `hue`, where one is near. */
	const code = (hue: number) =>
		[p.codeKeyword, p.codeFunction, p.codeType, p.codeString, p.codeNumber, p.codeVariable]
			.map((color) => ({ color, away: Math.abs((((hueOf(color) ?? hue + 180) - hue + 540) % 360) - 180) }))
			.toSorted((a, b) => a.away - b.away)
			.find(({ away }) => away <= 30)?.color;
	const spare: Readonly<Record<(typeof NAMES)[number], Hex>> = {
		// Black and white keep their names in a light theme too: programs pair them.
		Black: dark ? mix(background, foreground, 0.15) : foreground,
		Red: p.negative,
		Green: p.positive,
		Yellow: p.warning,
		Blue: code(220) ?? p.information,
		Magenta: code(300) ?? p.magenta,
		Cyan: code(180) ?? p.cyan,
		White: mix(foreground, background, dark ? 0.15 : 0.4),
	};
	const normal = NAMES.map((name) => shown(`terminal.ansi${name}`)[0] ?? spare[name]);
	const bright = NAMES.map((name, index) => {
		const own = shown(`terminal.ansiBright${name}`)[0];
		if (own !== undefined) return own;
		if (name === "Black") return p.codeComment;
		if (name === "White") return dark ? readableOn(background) : mix(foreground, background, 0.6);
		return mix(normal[index] ?? foreground, foreground, 0.2);
	});
	return {
		background,
		foreground,
		cursor: shown("terminalCursor.foreground").find((color) => contrast(color, background) >= 1.5) ?? foreground,
		// The text on it keeps its color.
		selection:
			shown("terminal.selectionBackground", "editor.selectionBackground").find(
				(color) => contrast(color, background) >= 1.1 && contrast(color, foreground) >= 3,
			) ?? mix(background, foreground, 0.2),
		ansi: [...normal, ...bright],
	};
}

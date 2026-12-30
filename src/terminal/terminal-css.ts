// The theme's terminal colors in Pi Roam's terminals. Pi Roam works its 16 out from the page's text and background, has
// no setting for others, and writes them on each piece of text as an inline style. So the same 16 are worked out here,
// and a rule for each finds the text that has it and draws the theme's instead. A program's other colors stay. After an
// update that changes the 16 or how they are written nothing is found, and terminals have Pi Roam's own.

import { contrast, type Hex, legible } from "../color.ts";
import type { DrawnColors } from "../palette.ts";
import { piPalette } from "./pi-palette.ts";

/** Where Pi Roam writes the default colors, inline: hence `!important`. */
const SCREEN = "[data-terminal]>:has(>[data-terminal-screen])";

/** Its color is always written on it, so one a program chose gives way too. */
const CURSOR = "[data-terminal-screen]>[data-style]";

/** The rules for the default colors, each after `root`, the mode's selector; none: the theme has no terminal colors. */
export function terminalPalette({ terminal, given }: DrawnColors, root: string): readonly string[] {
	if (terminal === undefined) return [];
	const { background, foreground, selection, cursor, ansi } = terminal;
	const drawn = ansi.flatMap((color, index) => [
		...(isFaint(color, background) && !given?.ansi?.has(index)
			? [`;${readable(index)}:${legible(color, [background], 4.5)}`]
			: []),
		...(isFaint(foreground, color) ? [`;${textOn(index)}:${legible(foreground, [color], 4.5)}`] : []),
	]);
	return [
		`${root} ${SCREEN}{--term-bg:${background}!important;--term-fg:${foreground}!important;--term-selection:${selection}!important${drawn.join("")}}`,
		`${root} ${CURSOR}{--cursor:${cursor}!important}`,
	];
}

const isFaint = (color: Hex, background: Hex) => contrast(color, background) < 4.5;

/** The property with what one of the 16 is as text on the terminal's own background, where it is too faint there. */
const readable = (index: number) => `--cj-themes-readable-${index}`;

/** The property with what plain text is on one of the 16, where it is too faint there. */
const textOn = (index: number) => `--cj-themes-text-on-${index}`;

/**
 * The rules for the 16 of each theme. They aren't kept to their theme's mode, which would double them: the colors they
 * look for are only there in that mode, and the properties they draw with are the mode's own.
 */
export function terminalRules(themes: readonly (DrawnColors | undefined)[]): string {
	// On a mid-gray page Pi Roam draws several of the 16 alike. They can't be told apart, and stay as it draws them.
	const found = new Map<Hex, number>();
	const mixed = new Set<Hex>();
	const faint = new Set<number>();
	const pale = new Set<number>();
	for (const theme of themes) {
		if (theme?.terminal === undefined) continue;
		const { ansi, background, foreground } = theme.terminal;
		for (const [index, theirs] of piPalette(theme.palette).entries()) {
			if ((found.get(theirs) ?? index) !== index) mixed.add(theirs);
			else found.set(theirs, index);
			const ours = ansi[index] ?? theirs;
			if (isFaint(ours, background) && !theme.given?.ansi?.has(index)) faint.add(index);
			if (isFaint(foreground, ours)) pale.add(index);
		}
	}
	const rules = [...found]
		.filter(([theirs]) => !mixed.has(theirs))
		.map(([theirs, index]) => rulesFor(theirs, index, faint.has(index), pale.has(index)));
	return rules.length === 0 ? "" : [...rules, ...SHADES].join("\n");
}

// Written out rather than nested, and block characters found by their class first: a full screen has thousands of these
// spans, drawn anew at every change, and this is what keeps that quick.
const TEXT = "[data-terminal-screen] span";
const BLOCK = `${TEXT}[class]`;

/** How much of its color each shade character has, for the rule that draws it: half where it isn't said. */
const SHADES = [25, 75].map((share) => `${BLOCK}[style*=" ${share}%, transparent"]{--cj-themes-shade:${share}%}`);

/** `faint`: the theme's color is that on its background; `pale`: plain text is that on the color. */
function rulesFor(theirs: Hex, index: number, faint: boolean, pale: boolean): string {
	const rgb = `rgb(${[1, 3, 5].map((at) => Number.parseInt(theirs.slice(at, at + 2), 16)).join(", ")})`;
	const ours = `var(--cj-themes-terminal-${index},${theirs})`;
	const shade = `color-mix(in srgb,${ours} var(--cj-themes-shade,50%),transparent)`;
	const rules = [
		`${TEXT}[style^="color: ${rgb}"]{color:${ours}!important}`,
		// A background: of text, behind a block character, behind a shade.
		`${TEXT}[style*="background: ${rgb}"],${BLOCK}[style*="no-repeat, ${theirs}"],${BLOCK}[style$=", ${rgb};"]{background-color:${ours}!important}`,
		// Block characters are drawn as one rectangle or two: a second image over one is the same again.
		`${BLOCK}[style*="linear-gradient(${theirs},"]{background-image:linear-gradient(${ours},${ours}),linear-gradient(${ours},${ours})!important}`,
		`${BLOCK}[style*="color-mix(in srgb, ${rgb}"]{background-image:linear-gradient(${shade},${shade})!important}`,
	];
	if (faint)
		rules.push(
			`${TEXT}[style^="color: ${rgb}"]:not([style*="background"]){color:var(${readable(index)},${ours})!important}`,
		);
	if (pale) rules.push(`${TEXT}[style^="background: ${rgb}"]{color:var(${textOn(index)},var(--term-fg))}`);
	return rules.join("\n");
}

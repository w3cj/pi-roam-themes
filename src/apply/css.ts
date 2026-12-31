// A palette as Pi Roam's CSS: the values of its color tokens (`--semantic-color-*`), for its dark or its light mode.
// The tokens are Pi Roam's own, not a promised API: every name the plugin relies on is in this file, and
// `test/apply/css.test.ts` checks them against the installed version.

import { faded, type Hex, legible, mix, readableOn } from "../color.ts";
import { actionOf, type DrawnColors, type GivenColors, lineOf, type Mode, type Palette } from "../palette.ts";
import { terminalPalette, terminalRules } from "../terminal/terminal-css.ts";
import { pageColors } from "./page-colors.ts";

/** The style sheet for the themes picked: `undefined` leaves that mode as Pi Roam draws it. */
export function sheetFor(picked: Readonly<Record<Mode, DrawnColors | undefined>>): string {
	const modes = (["dark", "light"] as const).flatMap((mode) => {
		const theme = picked[mode];
		if (theme === undefined) return [];
		const body = [
			...Object.entries(tokensOf(theme.palette, theme.given)).map(
				([name, value]) => `--semantic-color-${name}:${value}`,
			),
			...Object.entries(pageColors(theme)).map(([name, value]) => `${name}:${value}`),
		].join(";");
		// Pi Roam's own two selectors, each with a second `:root` to win over them.
		const rules = (root: string) =>
			[`${root}{${body}}`, chosenRule(root, theme.palette), ...terminalPalette(theme, root)].join("\n");
		return [
			rules(`:root:root[data-color-scheme="${mode}"]`),
			`@media (prefers-color-scheme:${mode}){${rules(":root:root:not([data-color-scheme])")}}`,
		];
	});
	return [...modes, terminalRules([picked.dark, picked.light])].filter((rule) => rule !== "").join("\n");
}

/**
 * The one chosen of a few beside each other, such as the mode in Themes: Pi Roam only gives it the page's color, which in
 * many themes is about that of the others. A line in the theme's accent, or near it, shows on both.
 */
export const CHOSEN = '[class*="segmented-control-module_item"][data-pressed]';
const chosenRule = (root: string, { accent, background, raised }: Palette) =>
	`${root} ${CHOSEN}{box-shadow:inset 0 0 0 1.5px ${legible(accent, [background, raised], 3)}}`;

/** Every token the plugin sets, by its name after `--semantic-color-`. */
export function tokensOf(p: Palette, given: GivenColors = {}): Readonly<Record<string, string>> {
	const line = given.line ?? lineOf(p);
	const tokens: Record<string, string> = {
		"background-canvas": p.background,
		"background-surface": p.surface,
		"background-activity": faded(p.foreground, 0.05),
		"background-skeleton": mix(p.background, p.foreground, 0.18),
		"background-switch": mix(p.background, p.foreground, 0.45),
		"background-switch-knob": p.background,
		"background-fill-inverse": p.foreground,
		"background-fill-inverse-hover": mix(p.foreground, p.background, 0.1),
		"background-fill-inverse-active": mix(p.foreground, p.background, 0.2),
		"text-on-inverse-fill": legible(p.background, [p.foreground], 4.5),
		"border-edge": mix(p.background, line, 0.8),
		"border-secondary": line,
		"border-primary": legible(mix(p.background, p.foreground, 0.4), [p.background], 3),
		"focus-ring": p.focus,
		"focus-halo": faded(p.focus, 0.5),
		"text-primary": p.foreground,
		"text-secondary": p.muted,
		"text-link": p.accent,
		"text-on-primary-fill": p.buttonText,
		"text-on-secondary-fill": p.foreground,
		"icon-on-selected-fill": readableOn(p.accent),
		"text-code": p.codeText,
		"text-code-comment": p.codeComment,
		"text-code-function": p.codeFunction,
		"text-code-keyword": p.codeKeyword,
		"text-code-number": p.codeNumber,
		"text-code-punctuation": p.codePunctuation,
		"text-code-string": p.codeString,
		"text-code-type": p.codeType,
		"text-code-variable": p.codeVariable,
	};
	[p.information, p.negative, p.positive, p.magenta, p.cyan, p.warning].forEach((color, index) => {
		tokens[`text-message-sender-${index + 1}`] = color;
	});
	/** A fill with its hover and pressed steps toward `end`. */
	const fill = (name: string, color: Hex, end: Hex) => {
		tokens[`background-fill-${name}`] = color;
		tokens[`background-fill-${name}-hover`] = mix(color, end, 0.08);
		tokens[`background-fill-${name}-active`] = mix(color, end, 0.16);
	};
	/** The faint fills under a pointer, over whatever they lie on. */
	const ghost = (name: string, color: Hex) => {
		tokens[`background-fill-${name}-hover`] = faded(color, 0.09);
		tokens[`background-fill-${name}-active`] = faded(color, 0.16);
	};
	fill("primary", p.button, p.foreground);
	// Away from the text on it, which every primary fill shares.
	const away = readableOn(p.buttonText);
	fill("primary-neutral", legible(mix(p.background, p.foreground, 0.35), [p.buttonText], 4.5), away);
	fill("secondary", p.raised, p.foreground);
	// The line over the selected tab: it says where you are, as the focus outline does.
	fill("selected", p.focus, p.foreground);
	// What is switched on, which Pi Roam gives the same color as that line.
	for (const control of ["checkbox-selected", "switch-selected", "radio-selected", "slider-progress"])
		tokens[`background-${control}`] = p.accent;
	for (const control of ["radio-selected", "slider-progress"]) {
		tokens[`background-${control}-hover`] = mix(p.accent, p.foreground, 0.08);
		tokens[`background-${control}-active`] = mix(p.accent, p.foreground, 0.16);
	}
	ghost("ghost", p.accent);
	ghost("ghost-neutral", p.foreground);
	for (const status of ["information", "negative", "positive", "warning"] as const) {
		const color = p[status];
		const quiet = mix(p.background, color, 0.18);
		tokens[`text-${status}`] = color;
		tokens[`border-${status}`] = color;
		tokens[`text-on-secondary-fill-${status}`] = legible(color, [mix(quiet, color, 0.16), quiet], 4.5);
		fill(`primary-${status}`, legible(color, [p.buttonText], 4.5), away);
		fill(`secondary-${status}`, quiet, color);
		ghost(`ghost-${status}`, color);
		if (status !== "information") tokens[`focus-ring-${status}`] = color;
	}
	// Pi Roam draws text buttons in its information color. The quiet fills, which notices and mentions have, keep the
	// theme's own.
	const action = given.action ?? actionOf(p);
	tokens["text-information"] = action;
	tokens["border-information"] = action;
	fill("primary-information", legible(action, [p.buttonText], 4.5), away);
	ghost("ghost-information", action);
	tokens["focus-halo-negative"] = faded(p.negative, 0.5);
	if (given.rowSelected !== undefined) tokens["background-fill-ghost-neutral-active"] = given.rowSelected;
	if (given.rowHover !== undefined) tokens["background-fill-ghost-neutral-hover"] = given.rowHover;
	return tokens;
}

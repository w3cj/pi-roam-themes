// A palette as Pi Roam's CSS: the values of its color tokens (`--semantic-color-*`), for its dark or its light mode.
// The tokens are Pi Roam's own, not a promised API: every name the plugin relies on is in this file, and
// `test/apply/css.test.ts` checks them against the installed version.

import { colorfulness, faded, type Hex, legible, mix, readableOn } from "../color.ts";
import { actionOf, type Mode, type Palette } from "../palette.ts";

/** The style sheet for the themes picked: `undefined` leaves that mode as Pi Roam draws it. */
export function sheetFor(picked: Readonly<Record<Mode, Palette | undefined>>): string {
	return (["dark", "light"] as const)
		.flatMap((mode) => {
			const palette = picked[mode];
			if (palette === undefined) return [];
			const body = Object.entries(tokensOf(palette))
				.map(([name, value]) => `--semantic-color-${name}:${value}`)
				.join(";");
			// Pi Roam's own two selectors, each with a second `:root` to win over them.
			return [
				`:root:root[data-color-scheme="${mode}"]{${body}}`,
				`@media (prefers-color-scheme:${mode}){:root:root:not([data-color-scheme]){${body}}}`,
			];
		})
		.join("\n");
}

/**
 * The color of Pi Roam's lines. It draws nearly all of them with one token (rows, dialogs, tabs), where VS Code gives
 * each part its own: a border a theme colors for one or two edges would be on every line, so it gives way to a plain one.
 */
export function lineOf(p: Palette): Hex {
	const plain = mix(p.background, p.foreground, 0.16);
	return colorfulness(p.border) > colorfulness(plain) + 24 ? plain : p.border;
}

/** Every token the plugin sets, by its name after `--semantic-color-`. */
export function tokensOf(p: Palette): Readonly<Record<string, string>> {
	const line = lineOf(p);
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
	const action = actionOf(p);
	tokens["text-information"] = action;
	tokens["border-information"] = action;
	fill("primary-information", legible(action, [p.buttonText], 4.5), away);
	ghost("ghost-information", action);
	tokens["focus-halo-negative"] = faded(p.negative, 0.5);
	return tokens;
}

// Pi Roam's own colors, to start a theme from: as its design tokens have them, which a test compares.

import type { Mode } from "../palette.ts";

/** Each by the token it is, after `--semantic-color-`. */
export const TOKENS: Readonly<Record<string, string>> = {
	"editor.background": "background-canvas",
	foreground: "text-primary",
	"editor.foreground": "text-code",
	descriptionForeground: "text-secondary",
	"textLink.foreground": "text-link",
	"textButton.foreground": "text-information",
	"button.background": "background-fill-primary",
	"button.foreground": "text-on-primary-fill",
	"fill.secondary": "background-fill-secondary",
	"menu.background": "background-surface",
	"panel.border": "border-secondary",
	focusBorder: "focus-ring",
	errorForeground: "text-negative",
	"editorWarning.foreground": "text-warning",
	"editorInfo.foreground": "text-information",
	successForeground: "text-positive",
	comments: "text-code-comment",
	strings: "text-code-string",
	keywords: "text-code-keyword",
	numbers: "text-code-number",
	types: "text-code-type",
	functions: "text-code-function",
	variables: "text-code-variable",
	"input.background": "background-fill-secondary",
	"chat.requestBubbleBackground": "background-fill-secondary",
	"list.activeSelectionBackground": "background-fill-ghost-neutral-active",
	"list.hoverBackground": "background-fill-ghost-neutral-hover",
};

const inOrder = (colors: readonly string[]): Readonly<Record<string, string>> =>
	Object.fromEntries(Object.keys(TOKENS).map((name, index) => [name, colors[index] ?? ""]));

// prettier-ignore
export const PI_ROAM_COLORS: Readonly<Record<Mode, Readonly<Record<string, string>>>> = {
	light: inOrder([
		"#fcfcfc", "#111111", "#464646", "#5e5e5e", "#2a6581", "#2a6581", "#2a6581", "#f6f6f6", "#eeeeee", "#f9f9f9", "#e2e2e2",
		"#3380a4", "#a42c2d", "#795805", "#2a6581", "#2e6c4c", "#5e5e5e", "#a42c2d", "#2a6581", "#2e6c4c", "#6646a9", "#795805",
		"#27696e", "#eeeeee", "#eeeeee", "#11111124", "#11111114",
	]),
	dark: inOrder([
		"#1b1b1b", "#f6f6f6", "#c6c6c6", "#ababab", "#78b5d4", "#78b5d4", "#2a6581", "#f6f6f6", "#2e2e2e", "#161616", "#464646",
		"#4c9bc1", "#e89089", "#d6a22f", "#78b5d4", "#75be95", "#ababab", "#e89089", "#78b5d4", "#75be95", "#afa1dd", "#d6a22f",
		"#6cbac1", "#2e2e2e", "#2e2e2e", "#f6f6f624", "#f6f6f614",
	]),
};

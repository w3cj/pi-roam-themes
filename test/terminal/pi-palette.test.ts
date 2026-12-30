// The copy of Pi Roam's terminal colors is still what the installed Pi Roam draws.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { bundledThemes } from "shiki/themes";
import type { Hex } from "../../src/color.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { piPalette } from "../../src/terminal/pi-palette.ts";

// Not in its API, so its types aren't either.
const TERMINALS = new URL("../../node_modules/@earendil-works/pi-roam/plugins/terminals/", import.meta.url);
type Page = { readonly foreground: number; readonly background: number };
const { terminalPalette } = (await import(new URL("terminal-palette.ts", TERMINALS).href)) as {
	terminalPalette: (page: Page) => { readonly ansi: readonly number[] };
};

const number = (hex: Hex) => Number.parseInt(hex.slice(1), 16);
const hex = (value: number): Hex => `#${value.toString(16).padStart(6, "0")}`;

function same(foreground: Hex, background: Hex) {
	const theirs = terminalPalette({ foreground: number(foreground), background: number(background) }).ansi.map(hex);
	assert.deepEqual(piPalette({ foreground, background }), theirs, `${foreground} on ${background}`);
}

it("is the installed Pi Roam's, for the themes Shiki bundles", async () => {
	for (const load of Object.values(bundledThemes)) {
		const theme = readTheme(JSON.stringify((await load()).default));
		assert.ok(theme.kind === "theme");
		same(theme.palette.foreground, theme.palette.background);
	}
});

it("is the installed Pi Roam's, for backgrounds of every kind", () => {
	// Every gray, the mid ones too, where the levels don't fit; then colors spread over all there are.
	for (let gray = 0; gray < 256; gray += 5)
		for (const text of ["#ffffff", "#000000", "#808080"] as const) same(text, hex(gray * 0x010101));
	for (let step = 0; step < 500; step += 1)
		same(hex((step * 7_368_787) % 0x1000000), hex((step * 9_999_991) % 0x1000000));
});

it("finds the names Pi Roam's terminal has", () => {
	const view = readFileSync(new URL("terminal-view.tsx", TERMINALS), "utf8");
	for (const name of ["data-terminal=", "data-terminal-screen="]) assert.ok(view.includes(name), name);
	const styles = readFileSync(new URL("terminal.module.css", TERMINALS), "utf8");
	for (const name of ["--term-fg", "--term-bg", "--term-selection", "--cursor"])
		assert.ok(styles.includes(name), name);
});

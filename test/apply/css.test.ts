// The style sheet: only tokens the installed Pi Roam has, and text that reads on the fills it lies on.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { bundledThemes } from "shiki/themes";
import { CHOSEN, sheetFor, tokensOf } from "../../src/apply/css.ts";
import { contrast, type Hex } from "../../src/color.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { lineOf } from "../../src/palette.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const abyss = readTheme(JSON.stringify(ABYSS));
assert.ok(abyss.kind === "theme");
const { palette, editor, terminal } = abyss;

const tokensFile = new URL("../../node_modules/@earendil-works/design-tokens/dist/pi/tokens.css", import.meta.url);

it("sets only tokens Pi Roam has", () => {
	const theirs = new Set(readFileSync(tokensFile, "utf8").match(/--semantic-color-[a-z0-9-]+/g));
	const unknown = Object.keys(tokensOf(palette)).filter((name) => !theirs.has(`--semantic-color-${name}`));
	assert.deepEqual(unknown, []);
});

it("knows what Pi Roam calls the one chosen of a few", () => {
	const elanor = new URL("../../node_modules/@earendil-works/elanor-react/dist/elanor.min.css", import.meta.url);
	const [, name = ""] = /"([^"]+)"/.exec(CHOSEN) ?? [];
	assert.ok(readFileSync(elanor, "utf8").includes(`.${name}`));
});

it("covers the modes with a theme and leaves the other alone", () => {
	assert.equal(sheetFor({ dark: undefined, light: undefined }), "");
	const css = sheetFor({ dark: { palette, editor, terminal }, light: undefined });
	assert.match(css, /data-color-scheme="dark"/);
	assert.doesNotMatch(css, /light/);
});

it("draws plain lines where a theme's border is strongly colored, and keeps the others", () => {
	assert.equal(palette.border, "#1c5040");
	assert.equal(lineOf(palette), "#292929");
	assert.equal(lineOf({ ...palette, border: "#30363d" }), "#30363d");
});

it("marks the selected tab as it marks the focus: gray where the theme's own mark is hidden", () => {
	const tokens = tokensOf(palette);
	assert.equal(tokens["background-fill-selected"], "#696969");
	assert.equal(tokens["focus-ring"], "#696969");
	assert.equal(tokens["background-switch-selected"], palette.accent);
});

it("draws text buttons in the keywords' color where it is blue, else in the information color", () => {
	const text = (codeKeyword: Hex) => tokensOf({ ...palette, codeKeyword })["text-information"];
	assert.equal(text("#0088ff"), "#0088ff");
	assert.equal(tokensOf(palette)["text-link"], palette.accent);
	// Red, as errors are; purple; gray.
	for (const other of ["#ff7b72", "#c678dd", "#808890"] as const) assert.equal(text(other), palette.information);
});

it("keeps text readable on its fills, with every theme Shiki bundles", async () => {
	for (const [name, load] of Object.entries(bundledThemes)) {
		const theme = readTheme(JSON.stringify((await load()).default));
		assert.ok(theme.kind === "theme", name);
		const tokens = tokensOf(theme.palette);
		const reads = (text: string, fill: string) => {
			const ratio = contrast(tokens[text] as Hex, tokens[fill] as Hex);
			assert.ok(ratio >= 4.4, `${name}: ${text} on ${fill}: ${ratio.toFixed(2)}`);
		};
		const sheet = sheetFor({ dark: theme, light: undefined });
		const line = /segmented[^{]*\{[^}]*(#\w{6})\}/.exec(sheet)?.[1] as Hex;
		for (const ground of [theme.palette.background, theme.palette.raised])
			assert.ok(contrast(line, ground) >= 3, `${name}: ${line} on ${ground}`);
		reads("text-on-inverse-fill", "background-fill-inverse");
		reads("text-on-primary-fill", "background-fill-primary");
		reads("icon-on-selected-fill", "background-checkbox-selected");
		for (const status of ["information", "negative", "positive", "warning"]) {
			reads("text-on-primary-fill", `background-fill-primary-${status}`);
			reads(`text-on-secondary-fill-${status}`, `background-fill-secondary-${status}`);
			reads(`text-${status}`, "background-canvas");
			reads(`text-${status}`, "background-surface");
		}
	}
});

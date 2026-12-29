// The converter: a whole theme, what VS Code allows in a theme file, what it can't use, and every theme Shiki bundles.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkValue } from "@earendil-works/pi-roam/v1";
import { Theme } from "@shikijs/vscode-textmate";
import { bundledThemes } from "shiki/themes";
import { contrast, opaque } from "../../src/color.ts";
import { colorOf, colorRules } from "../../src/convert/scopes.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { type Palette, PaletteSchema } from "../../src/palette.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const read = (file: unknown) => readTheme(typeof file === "string" ? file : JSON.stringify(file));

function converted(file: unknown) {
	const theme = read(file);
	assert.ok(theme.kind === "theme", JSON.stringify(theme));
	return theme;
}

it("converts a theme: a hidden focus mark to a gray, faded colors to how they look", () => {
	const theme = converted(ABYSS);
	assert.equal(theme.name, "Abyss Walk");
	assert.equal(theme.mode, "dark");
	assert.deepEqual(theme.palette, {
		background: "#000000",
		surface: "#101418",
		raised: "#101418",
		foreground: "#ffffff",
		muted: "#8890a0",
		accent: "#70c8b0",
		button: "#212637",
		buttonText: "#ffffff",
		border: "#1c5040",
		focus: "#696969",
		negative: "#ff5a66",
		warning: "#cca700",
		positive: "#b8e080",
		information: "#75beff",
		magenta: "#d670d6",
		cyan: "#29b8db",
		codeText: "#8890a0",
		codeComment: "#626262",
		codeFunction: "#70f020",
		codeKeyword: "#2080f0",
		codeNumber: "#f0f020",
		codePunctuation: "#2080f0",
		codeString: "#f050e0",
		codeType: "#f08020",
		codeVariable: "#8890a0",
	});
});

describe("a theme file", () => {
	it("may have comments, trailing commas and a byte order mark", () => {
		const theme = converted(`\uFEFF{
			// a line, with a "quote"
			"name": "A // B, }", /* a block */
			"colors": { "editor.background": "#102030", },
			"tokenColors": [ { "scope": "string", "settings": { "foreground": "#ff0" }, }, ],
		}`);
		assert.equal(theme.name, "A // B, }");
		assert.equal(theme.palette.background, "#102030");
		assert.equal(theme.palette.codeString, "#ffff00");
	});

	it("is dark or light by its type, else by its background", () => {
		const colors = (background: string) => ({ "editor.background": background });
		assert.equal(converted({ type: "light", colors: colors("#ffffff") }).mode, "light");
		assert.equal(converted({ colors: colors("#fdf6e3") }).mode, "light");
		assert.equal(converted({ colors: colors("#002b36") }).mode, "dark");
	});

	it("that can't be used says why", () => {
		const problem = (file: unknown) => {
			const theme = read(file);
			return theme.kind === "problem" ? theme.problem : undefined;
		};
		assert.equal(problem("not a theme"), "notJson");
		assert.equal(problem([]), "notTheme");
		assert.equal(problem({ name: "package.json" }), "notTheme");
		assert.equal(problem({ type: "module", name: "a-package" }), "notTheme");
		assert.equal(problem({ include: "./dark.json", colors: { "editor.background": "#000" } }), "needsInclude");
		assert.equal(problem({ colors: { "editor.background": "#000" }, tokenColors: "./a.tmTheme" }), "needsTokenFile");
	});

	it("without a link color has the text buttons' instead", () => {
		const colors = { "editor.background": "#000000", "editorInfo.foreground": "#50b0ff", focusBorder: "#666666" };
		assert.equal(converted({ colors }).palette.accent, "#50b0ff");
		const link = { ...colors, "textLink.foreground": "#80cbc4" };
		assert.equal(converted({ colors: link }).palette.accent, "#80cbc4");
	});

	it("survives values that are no colors", () => {
		const theme = converted({
			colors: { "editor.background": "#000", foreground: null, "button.background": "red;}body{", focusBorder: 4 },
			tokenColors: [null, 3, {}, { scope: 4 }, { scope: ["a", 1], settings: null }],
		});
		assert.equal(checkValue(PaletteSchema, theme.palette), undefined);
	});

	it("with dark menus on a light page keeps the page's text readable on them", () => {
		const { palette } = converted({
			colors: { "editor.background": "#ffffff", "editor.foreground": "#222222", "menu.background": "#111111" },
		});
		assert.ok(contrast(palette.foreground, palette.surface) >= 4.5);
	});
});

describe("each theme Shiki bundles", async () => {
	const stacks = [
		"comment.line.double-slash.ts",
		"meta.function-call.ts entity.name.function.ts",
		"keyword.control.ts",
		"constant.numeric.decimal.ts",
		"punctuation.separator.comma.ts",
		"string.quoted.double.ts",
		"entity.name.type.ts",
		"variable.other.readwrite.ts",
	].map((scopes) => ["source.ts", ...scopes.split(" ")]);
	for (const [name, load] of Object.entries(bundledThemes)) {
		const { default: file } = await load();
		it(`${name}: converts, readable everywhere`, () => {
			const { palette: p, mode } = converted(file);
			assert.equal(checkValue(PaletteSchema, p), undefined);
			assert.equal(mode, file.type);
			const least = (color: keyof Palette, ground: keyof Palette, ratio: number) =>
				assert.ok(
					contrast(p[color], p[ground]) >= ratio,
					`${color} ${p[color]} on ${ground} ${p[ground]}: ${contrast(p[color], p[ground]).toFixed(2)}`,
				);
			for (const ground of ["background", "surface", "raised"] as const) {
				for (const text of ["foreground", "muted", "accent", "negative", "codeText"] as const)
					least(text, ground, 4.4);
				for (const code of ["codeComment", "codeString", "codeKeyword", "focus"] as const) least(code, ground, 3);
			}
			least("buttonText", "button", 4.5);
		});
		it(`${name}: colors code as VS Code's own matcher does`, () => {
			const tokenColors = file.tokenColors ?? file.settings ?? [];
			const rules = colorRules(tokenColors);
			const colors: string[] = [];
			const theme = Theme.createFromRawTheme({ name, settings: tokenColors as never });
			colors.push(...theme.getColorMap());
			for (const stack of stacks) {
				let path: unknown = null;
				let theirs: number = 0;
				for (const scopeName of stack) {
					path = { parent: path, scopeName };
					theirs = theme.match(path as never)?.foregroundId || theirs;
				}
				assert.equal(colorOf(rules, stack), theirs === 0 ? undefined : opaque(colors[theirs]), stack.join(" "));
			}
		});
	}
});

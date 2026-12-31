// The theme's colors filled into the person's text: nothing looks different, and only what they change is kept.
import assert from "node:assert/strict";
import { it } from "node:test";
import { sheetFor } from "../../src/apply/css.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { withOverrides } from "../../src/overrides/apply.ts";
import { filledIn } from "../../src/overrides/fill.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../../src/overrides/keys.ts";
import { readOverrides } from "../../src/overrides/read.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const read = readTheme(JSON.stringify(ABYSS));
assert.ok(read.kind === "theme");
const { palette } = read;
const fill = (saved: string) => filledIn(saved, { colors: read, names: ["Abyss"] });
const look = (text: string) => {
	const { overrides, problems, broken } = readOverrides(text);
	assert.deepEqual([problems, broken], [[], undefined], text);
	return sheetFor({ dark: withOverrides(read, ["Abyss"], overrides), light: undefined });
};
const NAMES = [...Object.keys(COLOR_KEYS), ...Object.keys(TOKEN_KEYS)];

const MINE = `{
	// Mine
	"workbench.colorCustomizations": {
		"editor.background": "#101010", // everywhere
		"[ABYSS]": {
			// Warmer
			"focusBorder": "#ff0000",
		},
		"[Other]": { "foreground": "#eeeeee" },
	},
}
`;

it("fills in every color there is, and changes nothing by it", () => {
	for (const saved of ["", MINE]) {
		const { text, own } = fill(saved);
		assert.equal(look(text), look(saved));
		for (const name of NAMES) assert.ok(text.includes(`"${name}": "#`), name);
		assert.equal(own(text).kept, saved);
	}
	assert.deepEqual(fill("").own(fill("").text).at, []);
	// What was there stays, with its comments, and nothing is there twice.
	const { text, own } = fill(MINE);
	for (const part of ["// Mine", "// everywhere", "// Warmer", '"[Other]"']) assert.ok(text.includes(part), text);
	assert.equal(text.split('"focusBorder"').length, 2);
	const lines = own(text).at?.map((at) => text.slice(at, text.indexOf(":", at)));
	assert.deepEqual(lines, ['"editor.background"', '"focusBorder"', '"foreground"']);
});

it("keeps the one color that is changed, and none once it is changed back", () => {
	const { text, own } = fill("");
	const line = `"editor.background": "${palette.background}"`;
	const changed = text.replace(line, '"editor.background": "#123456"');
	assert.equal(
		own(changed).kept,
		'{\n\t"workbench.colorCustomizations": {\n\t\t"[Abyss]": {\n\t\t\t"editor.background": "#123456",\n\t\t},\n\t}\n}\n',
	);
	assert.deepEqual(own(changed).at, [changed.indexOf('"editor.background"')]);
	assert.ok(look(own(changed).kept).includes("--semantic-color-background-canvas:#123456"));
	assert.equal(own(changed.replace("#123456", palette.background.toUpperCase())).kept, "");
	// Taken out, or a comment added and taken out again.
	assert.equal(own(text.replace(`${line},`, "")).kept, "");
	// Filled in anew, the parts that follow the page's color are not changes either, but one changed from that is.
	const again = fill(own(changed).kept);
	assert.equal(again.own(`${again.text}\n`).kept.trim(), own(changed).kept.trim());
	const apart = again.text.replace(/"terminal.background": "#\w+"/, '"terminal.background": "#000001"');
	assert.ok(again.own(apart).kept.includes('"terminal.background": "#000001"'));
	assert.equal(again.own(apart).at?.length, 2);
	// Put back to the theme's own.
	assert.equal(again.own(again.text.replace("#123456", palette.background)).kept, "");
});

it("keeps what the person wrote themselves", () => {
	const { text, own } = fill(MINE);
	const next = own(text.replace("#ff0000", "#00ff00")).kept;
	assert.equal(next, MINE.replace("#ff0000", "#00ff00"));
	assert.equal(own(text.replace('"focusBorder": "#ff0000",', "")).kept.replace(/\s/g, "").includes("//Warmer"), true);
	// A mistake, a comment and a color for every theme, written among the filled-in ones.
	const more = text.replace(
		'"[Other]"',
		'// All\n\t\t"foreground": "#abcdef",\n\t\t"foregroun": "#fff",\n\t\t"[Other]"',
	);
	for (const part of ["// All", '"foreground": "#abcdef"', '"foregroun"']) assert.ok(own(more).kept.includes(part));
	// A color that also changes others, without its slashes.
	const [, both = ""] = /\t\/\/ ("[\w.]+": "#\w+",)/.exec(text) ?? [];
	assert.notEqual(both, "");
	assert.ok(own(text.replace(`// ${both}`, both)).kept.includes(both));
});

it("leaves a text alone that can't be filled in", () => {
	for (const [saved, theme] of [
		["{ no", { colors: read, names: ["Abyss"] }],
		["", { colors: read, names: ["A [b]"] }],
		[MINE, undefined],
	] as const) {
		const { text, own } = filledIn(saved, theme);
		assert.equal(text, saved);
		assert.equal(own("{ x").kept, "{ x");
	}
	// Broken while it is written.
	assert.equal(fill("").own("{ x").kept, "{ x");
});

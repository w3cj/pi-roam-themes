// The theme's colors written into the text: nothing looks different, and what was there stays.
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
const { palette, editor, terminal } = read;
const theme = { palette, editor, terminal };
const fill = (text: string, from: Parameters<typeof filledIn>[1] = theme) =>
	filledIn(text, from, "Abyss", ["Abyss"]) ?? assert.fail();
const look = (text: string, from = theme) => {
	const { overrides, problems, broken } = readOverrides(text);
	assert.deepEqual([problems, broken], [[], undefined], text);
	return sheetFor({ dark: withOverrides(from, ["Abyss"], overrides), light: undefined });
};

it("writes every color there is, and changes nothing by it", () => {
	const text = fill("");
	assert.equal(look(text), look(""));
	for (const name of [...Object.keys(COLOR_KEYS), ...Object.keys(TOKEN_KEYS)])
		assert.ok(text.includes(`"${name}": "#`));
	assert.ok(readOverrides(text).overrides.length > 35, text);
	assert.equal(fill(text), text);
	// One changed shows.
	const changed = text.replace(`"editor.background": "${palette.background}"`, `"editor.background": "#123456"`);
	assert.ok(look(changed).includes("--semantic-color-background-canvas:#123456"));
	// A theme saved before terminals had colors.
	assert.doesNotMatch(fill("", { palette }), /ansi|undefined/);
});

it("keeps what is written, and writes the rest as it looks now", () => {
	const text = `{
	// Mine
	"chat.fontSize": 14,
	"workbench.colorCustomizations": {
		"editor.background": "#101010", // everywhere
		"[ABYSS]": {
			"focusBorder": "#ff0000"
		},
	},
}
`;
	const next = fill(text);
	for (const kept of ["// Mine", '"chat.fontSize": 14', "// everywhere", '"focusBorder": "#ff0000"'])
		assert.ok(next.includes(kept), next);
	assert.equal(next.split('"focusBorder"').length, 2);
	assert.match(next, /"\[ABYSS\]": \{[^}]*"editor.background": "#101010"/);
	assert.ok(next.includes('"[Abyss]": {\n\t\t\t"comments"'), next);
	const drawn = (each: string) =>
		sheetFor({ dark: withOverrides(theme, ["Abyss"], readOverrides(each).overrides), light: undefined });
	assert.equal(drawn(next), drawn(text));
});

it("leaves a text alone that can't be read", () => {
	assert.equal(filledIn("{ no", theme, "Abyss", ["Abyss"]), undefined);
	assert.equal(filledIn("", theme, "A [b]", ["A [b]"]), undefined);
});

// What the editor offers for the person's own colors: every name, explained, with the theme's own color.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { nameAt, shapeAt } from "../../src/json-editor/shape.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../../src/overrides/keys.ts";
import { COLORS, readOverrides, TOKENS } from "../../src/overrides/read.ts";
import { remarksOn } from "../../src/overrides/remarks.ts";
import { shapeOf } from "../../src/overrides/shape.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const read = readTheme(JSON.stringify(ABYSS));
assert.ok(read.kind === "theme");
const words = {
	about: (name: string) => `about ${name}`,
	themeHas: (color: string) => `has ${color}`,
	onlyWithStyles: "styles",
	oneTheme: "one",
};
const shape = shapeOf(words, read, [
	{ name: "Abyss", colors: read },
	{ name: "Odd [x]", colors: read },
]);

it("knows each name that is read, in both groups and in a theme's part", () => {
	for (const [group, keys] of [
		[COLORS, COLOR_KEYS],
		[TOKENS, TOKEN_KEYS],
	] as const)
		for (const inside of [[group], [group, "[Abyss]"], [group, "[Other][Two]"]]) {
			const known = shapeAt(shape, inside);
			assert.ok(known?.kind === "group");
			const names = known.names.map(({ name }) => name).filter((name) => !name.startsWith("["));
			assert.deepEqual(names, Object.keys(keys));
		}
	assert.equal(nameAt(shape, [COLORS, "[Odd [x]]"]), undefined);
});

it("offers the theme's own color first, and only colors that can be used", () => {
	const name = nameAt(shape, [COLORS, "editor.background"]);
	assert.ok(name?.shape.kind === "value");
	assert.equal(name.shape.options[0]?.value, read.palette.background);
	assert.deepEqual(name.facts, [`has ${read.palette.background}`]);
	const values = name.shape.options.map(({ value }) => value);
	assert.equal(new Set(values).size, values.length);
	for (const value of values)
		assert.deepEqual(readOverrides(JSON.stringify({ [COLORS]: { foreground: value } })).problems, []);
	assert.deepEqual(nameAt(shape, [COLORS, "sideBar.foreground"])?.facts?.at(-1), "styles");
	const without = nameAt(shapeOf(words, undefined, []), [COLORS, "foreground"]);
	assert.deepEqual(without?.shape, { kind: "value", options: [] });
});

it("says of each name what it colors, as the docs do", () => {
	const texts = readFileSync(new URL("../../src/messages.ts", import.meta.url), "utf8");
	const docs = readFileSync(new URL("../../docs/overrides.md", import.meta.url), "utf8");
	const rows = new Map(
		[...docs.matchAll(/^\| `([\w.]+)`(?: ★)? +\| (.+?)(?: \(Styles\))? +\|$/gm)].map(([, name, about]) => [
			name,
			about,
		]),
	);
	for (const name of [COLORS, TOKENS, ...Object.keys(COLOR_KEYS), ...Object.keys(TOKEN_KEYS)]) {
		const about = new RegExp(`"about ${name.replaceAll(".", "\\.")}": "(.+)",`).exec(texts)?.[1];
		assert.ok(about !== undefined, name);
		if (rows.has(name)) assert.equal(rows.get(name), about, name);
		else assert.ok(name === COLORS || name === TOKENS || name.startsWith("terminal.ansi"), name);
	}
});

it("tells which part of the text isn't used", () => {
	const text = `{ "${COLORS}": { "foregroun": "#fff", "foreground": "red", "[Abyss]": 3 }, "x": 1 }`;
	assert.deepEqual(
		remarksOn(text).map(({ from, to }) => text.slice(from, to)),
		['"foregroun"', '"red"', "3", '"x"'],
	);
});

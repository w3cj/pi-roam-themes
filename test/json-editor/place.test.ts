// What can be written at a place of a JSON text, and what picking it writes: also while the text is half done.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type Place, placeIn } from "../../src/json-editor/place.ts";
import type { Shape } from "../../src/json-editor/shape.ts";
import { nameAt, shapeAt } from "../../src/json-editor/shape.ts";
import { withName, withValue, type Written } from "../../src/json-editor/write.ts";
import { readJson } from "../../src/json/read.ts";

/** The text and the place of its `|`. */
const cut = (marked: string) => ({ text: marked.replace("|", ""), pos: marked.indexOf("|") });
const at = (marked: string) => {
	const { text, pos } = cut(marked);
	return placeIn(text, pos);
};
const short = (marked: string) => {
	const place = at(marked);
	return place && `${place.at} ${place.path.join(" > ")}`.trim();
};

it("knows whether a name or a value goes there, and in what", () => {
	const cases: Record<string, string | undefined> = {
		"|": "name",
		"{|}": "name",
		'{ "fo|" }': "name",
		'{ "fo|': "name",
		"{ fo| }": "name",
		'{ "a": | }': "value a",
		'{ "a": "x|" }': "value a",
		'{ "a": tr| }': "value a",
		'{ "a": 1, "|" }': "name",
		'{ "a": { "|" } }': "name a",
		'{ "a": { "[Nord]": { | } } }': "name a > [Nord]",
		'{ "a": { "[Nord]": { "b": "#f|" } } }': "value a > [Nord] > b",
		'{ "a": {}, // {\n | }': "name",
		// Broken further up or down.
		'{ "a" 1 "b": { "c": { "|" }': "name b > c",
		'{ "|"\n "b": 1 }': "name",
		'{ "a": 1\n "|" }': "name",
		// Nothing can be written there.
		'{ "a": 1 | }': undefined,
		'{ "a"| }': undefined,
		'{ // "a|\n }': undefined,
		'{ /* "|" */ }': undefined,
		'{ /* "|': undefined,
		'{ "a": [{ "|" }] }': undefined,
		'{ "a": 1 } |': undefined,
	};
	for (const [text, expected] of Object.entries(cases)) assert.equal(short(text), expected, text);
});

it("knows the object's other names, not its own", () => {
	const place = at('{ "a": { "x": 1 }, "|b": 2, "c": { "y": 1 }, "d": 3 }');
	assert.deepEqual([...(place?.others ?? [])], ["a", "c", "d"]);
	assert.equal(place?.next, ":");
});

const GROUP: Shape = { kind: "group", names: [] };
const VALUE: Shape = { kind: "value", options: [] };

/** The text after `write`, with a `|` where the cursor is. */
function after(marked: string, write: (place: Place, text: string) => Written): string {
	const { text, pos } = cut(marked);
	const { changes, at: cursor } = write(placeIn(text, pos) ?? assert.fail(marked), text);
	const next = changes.reduceRight(
		(all, { from, to = from, insert }) => all.slice(0, from) + insert + all.slice(to),
		text,
	);
	return `${next.slice(0, cursor)}|${next.slice(cursor)}`;
}

it("writes a name with what it takes", () => {
	const value = (text: string) => after(text, (place, all) => withName(all, place, "n", VALUE));
	const group = (text: string) => after(text, (place, all) => withName(all, place, "n", GROUP));
	assert.equal(value('{\n\t"|"\n}'), '{\n\t"n": |,\n}');
	assert.equal(value('{ "|", "b": 1 }'), '{ "n": |, "b": 1 }');
	assert.equal(value('{\n\t"a": 1\n\t"|"\n}'), '{\n\t"a": 1,\n\t"n": |,\n}');
	assert.equal(value('{ "a|": 1 }'), '{ "n"|: 1 }');
	assert.equal(value("|"), '{\n\t"n": |,\n}\n');
	assert.equal(group("|"), '{\n\t"n": {\n\t\t|\n\t},\n}\n');
	assert.equal(group('{\n\t"|"\n}'), '{\n\t"n": {\n\t\t|\n\t},\n}');
});

it("writes a value that leaves the text right", () => {
	for (const [text, expected] of [
		['{ "a": | }', '{ "a": "x",| }'],
		['{ "a": "|" }', '{ "a": "x",| }'],
		['{ "a": |, "b": 1 }', '{ "a": "x"|, "b": 1 }'],
		['{ "a": 1|2, }', '{ "a": "x"|, }'],
	] as const) {
		const written = after(text, (place) => withValue(place, "x"));
		assert.equal(written, expected);
		assert.equal(readJson(written.replace("|", "")).kind, "value");
	}
	assert.equal(
		after('{ "a": | }', (place) => withValue(place, 1.5)),
		'{ "a": 1.5,| }',
	);
});

it("finds a name's shape, also by its form", () => {
	const root: Shape = {
		kind: "group",
		names: [
			{
				name: "a",
				shape: {
					kind: "group",
					names: [{ name: "b", about: "B", shape: VALUE }],
					others: { pattern: "^\\[.+\\]$", shape: { kind: "group", names: [{ name: "c", shape: VALUE }] } },
				},
			},
		],
	};
	assert.equal(nameAt(root, ["a", "b"])?.about, "B");
	assert.equal(nameAt(root, ["a", "[x]", "c"])?.name, "c");
	assert.equal(shapeAt(root, ["a", "x"]), undefined);
	assert.equal(shapeAt(root, []), root);
});

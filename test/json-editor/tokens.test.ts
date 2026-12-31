// A text's parts, its colors and the place of a mistake.
import assert from "node:assert/strict";
import { it } from "node:test";
import { colorsAmong, inFull, isColor } from "../../src/json-editor/colors.ts";
import { rangeAt } from "../../src/json-editor/marks.ts";
import { tokensOf } from "../../src/json-editor/tokens.ts";

const parts = (text: string) => tokensOf(text).map(({ kind, from, to }) => `${kind} ${text.slice(from, to)}`);

it("takes any text apart", () => {
	assert.deepEqual(parts('{ "a\\"": -1.5, // "b"\n/* { */ true }'), [
		"{ {",
		'string "a\\""',
		": :",
		"word -1.5",
		", ,",
		'comment // "b"',
		"comment /* { */",
		"word true",
		"} }",
	]);
	// A string ends with its line.
	assert.deepEqual(parts('"a\n"b\\'), ['string "a', 'string "b\\']);
	assert.deepEqual(parts("/* a"), ["comment /* a"]);
	assert.deepEqual(parts("a//b"), ["word a", "comment //b"]);
	for (const char of ["/", "\\", "'", "é", "\r"]) assert.doesNotThrow(() => parts(char));
});

it("finds the values that are colors", () => {
	const text = '{ "#fff": "#abc", "b": "#11223344", // "c": "#fff"\n "d": "red", "e": "#12345" }';
	const colors = colorsAmong(text, tokensOf(text));
	assert.deepEqual(
		colors.map(({ color }) => color),
		["#abc", "#11223344"],
	);
	assert.deepEqual(inFull("#AbC8"), { solid: "#aabbcc", alpha: "88" });
	assert.deepEqual(inFull("#112233"), { solid: "#112233", alpha: "" });
	assert.ok(isColor("#ABCDEF") && !isColor("abc") && !isColor(1));
});

it("underlines what a mistake is about", () => {
	const at = (text: string, pos: number) => {
		const { from, to } = rangeAt(text, pos);
		return text.slice(from, to);
	};
	assert.equal(at('{ "a" "b" }', 6), '"b"');
	assert.equal(at("{ a: 1 }", 2), "a");
	assert.equal(at('{ "a": 1  ', 10), "1");
	assert.equal(at("", 0), "");
});

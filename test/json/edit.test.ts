// One value of a JSON text changed, and nothing else in it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { withMember, withoutMember, writtenIn } from "../../src/json/edit.ts";
import { readJson } from "../../src/json/read.ts";

const TEXT = `{
	// About a.
	"a": 1, // mine
	/* b */ "b": { "c": [1, 2,] },
	"d": "x" // last
}
`;

it("changes a value where it is", () => {
	assert.equal(withMember(TEXT, "a", "2"), TEXT.replace('"a": 1', '"a": 2'));
	assert.equal(withMember(TEXT, "b", "{}"), TEXT.replace('{ "c": [1, 2,] }', "{}"));
	assert.equal(writtenIn(TEXT, "b"), '{ "c": [1, 2,] }');
	assert.equal(writtenIn(TEXT, "c"), undefined);
});

it("adds one at the end, in the way the text is written", () => {
	assert.equal(withMember(TEXT, "e", "3"), TEXT.replace('"x" // last\n', '"x", // last\n\t"e": 3\n'));
	assert.equal(withMember('{\n  "a": 1,\n}', "b", "2"), '{\n  "a": 1,\n  "b": 2,\n}');
	assert.equal(withMember("", "a", "1"), '{\n\t"a": 1\n}\n');
	assert.equal(withMember("{}", "a", "1"), '{\n\t"a": 1\n}');
	assert.equal(withMember("{\n\t// Nothing yet\n}\n", "a", "1"), '{\n\t// Nothing yet\n\t"a": 1\n}\n');
	assert.equal(withMember("{\n\t// { }, no comma\n}", "a", "1"), '{\n\t// { }, no comma\n\t"a": 1\n}');
});

it("takes one out, and keeps comments that aren't its own", () => {
	assert.equal(withoutMember('{\n\t// Sizes\n\t"a": 1,\n\t"b": 2\n}', "a"), '{\n\t// Sizes\n\t"b": 2\n}');
	assert.equal(withoutMember('{\n\t"a": 1,\n\t"b": 2\n}', "b"), '{\n\t"a": 1\n}');
	assert.equal(withoutMember('{\n\t"a": 1,\n\t"b": 2,\n}', "b"), '{\n\t"a": 1,\n}');
	assert.equal(withoutMember('{ "a": 1, "a": 2 }', "a").replaceAll(" ", ""), "{}");
	assert.equal(withoutMember(TEXT, "z"), TEXT);
});

it("always leaves a text that can be read, and only what was meant changed", () => {
	const texts = [
		TEXT,
		"{}",
		'{"a":1}',
		'{"a":1,"b":2}',
		'{"a":1,"b":2,}',
		'{ /* , */ "a": 1 /* , */ , "b": 2 // ,\n}',
		'{\n"a": 1\n// "b": 2,\n}',
	];
	for (const text of texts)
		for (const name of ["a", "b", "new"]) {
			for (const next of [withMember(text, name, "7"), withoutMember(text, name)])
				assert.equal(readJson(next).kind, "value", `${text}\n->\n${next}`);
			assert.equal(writtenIn(withMember(text, name, "7"), name), "7");
			assert.equal(writtenIn(withoutMember(text, name), name), undefined);
			for (const other of ["a", "b"])
				if (other !== name)
					for (const next of [withMember(text, name, "7"), withoutMember(text, name)])
						assert.equal(writtenIn(next, other), writtenIn(text, other), `${text}\n->\n${next}`);
		}
});

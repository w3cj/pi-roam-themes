// JSON with comments and trailing commas, where each value and each mistake is.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type JsonNode, lineAt, linesIn, membersOf, readJson } from "../../src/json/read.ts";

const plain = (node: JsonNode): unknown => {
	if (node.kind === "plain") return node.value;
	if (node.kind === "array") return node.items.map(plain);
	return Object.fromEntries([...membersOf(node)].map(([name, { value }]) => [name, plain(value)]));
};

it("reads what JSON.parse does, with comments and trailing commas", () => {
	for (const text of ['{"a":[1,-2.5e3,"x\\n\\u0041",true,null],"b":{"c":{}}}', "[]", ' "a" ', "0"]) {
		const read = readJson(text);
		assert.ok(read.kind === "value");
		assert.deepEqual(plain(read.node), JSON.parse(text));
	}
	const read = readJson('\uFEFF// one\n{ "a": "//no", /* two */ "b": [1, 2,], } // end');
	assert.ok(read.kind === "value");
	assert.deepEqual(plain(read.node), { a: "//no", b: [1, 2] });
});

it("knows where each value is, and takes the last of a name written twice", () => {
	const text = '{\n\t"a": 1,\n\t"a": { "b": 2 }\n}';
	const read = readJson(text);
	assert.ok(read.kind === "value");
	const member = membersOf(read.node).get("a");
	assert.ok(member);
	assert.equal(text.slice(member.value.start, member.value.end), '{ "b": 2 }');
	assert.equal(lineAt(text, member.start), 3);
});

it("says what is wrong, and where", () => {
	const wrong = (text: string) => {
		const read = readJson(text);
		assert.ok(read.kind === "problem", text);
		return [read.problem, lineAt(text, read.at)];
	};
	assert.deepEqual(wrong('{\n"a": 1\n"b": 2 }'), ["comma", 3]);
	assert.deepEqual(wrong('{\n"a" 1 }'), ["colon", 2]);
	assert.deepEqual(wrong("{ a: 1 }"), ["name", 1]);
	assert.deepEqual(wrong('{ "a": red }'), ["value", 1]);
	assert.deepEqual(wrong('{ "a": 012 }'), ["value", 1]);
	assert.deepEqual(wrong('{ "a": 1'), ["end", 1]);
	assert.deepEqual(wrong(""), ["end", 1]);
	assert.deepEqual(wrong('{ "a": "b\n" }'), ["string", 1]);
	assert.deepEqual(wrong("{} /* no end"), ["comment", 1]);
	assert.deepEqual(wrong("{} {}"), ["after", 1]);
	assert.deepEqual(wrong(`${"[".repeat(100_000)}`), ["deep", 1]);
});

it("knows the line of each place", () => {
	const text = "a\n\nbc\r\nd\n";
	const lineOf = linesIn(text);
	for (let at = 0; at <= text.length; at += 1) assert.equal(lineOf(at), lineAt(text, at), String(at));
	assert.equal(linesIn("")(0), 1);
});

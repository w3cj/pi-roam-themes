// The zip reader: sound packages, and the broken and hostile ones it must give up on at once.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ProblemError } from "../../src/install/problem.ts";
import { zipReader } from "../../src/install/zip.ts";
import { fakeZip } from "./fake-zip.ts";

const FILES = { "extension/a.json": "one", "extension/b/ü.json": "two", "other/c.json": "three" };

const problem = (read: () => unknown) => {
	try {
		read();
	} catch (error) {
		assert.ok(error instanceof ProblemError, String(error));
		return error.problem;
	}
	return undefined;
};

it("reads the files of a folder, packed or not, behind a comment or none", () => {
	for (const zip of [fakeZip(FILES), fakeZip(FILES, { method: 0 }), fakeZip(FILES, { comment: "signed" })]) {
		const { file, list } = zipReader(zip, "extension/", 100);
		assert.deepEqual(list, ["a.json", "b/ü.json"]);
		assert.equal(file("a.json"), "one");
		assert.equal(file("b/ü.json"), "two");
		assert.equal(file("../other/c.json"), undefined);
	}
});

it("refuses what is no zip, or has a directory that isn't there", () => {
	const whole = fakeZip(FILES);
	for (const zip of [
		Buffer.alloc(0),
		Buffer.from("PK"),
		Buffer.alloc(100_000),
		whole.subarray(0, whole.length - 30),
		fakeZip(FILES, { count: 4 }),
		fakeZip(FILES, { directory: 0 }),
		fakeZip(FILES, { directory: 0xfffffff0 }),
		// The marks of zip64.
		fakeZip(FILES, { count: 0xffff }),
		fakeZip(FILES, { directory: 0xffffffff }),
	])
		assert.equal(
			problem(() => zipReader(zip, "extension/", 100)),
			"badPackage",
		);
	assert.equal(
		problem(() => zipReader(fakeZip(FILES, { count: 30_000 }), "extension/", 100)),
		"tooBig",
	);
});

it("refuses a file that is encrypted, damaged, or packed another way", () => {
	for (const fault of [
		{ flags: 1 },
		{ method: 12 },
		{ offset: 5 },
		{ offset: 0xfffffff0 },
		{ size: 0xfffffff0 },
		{ size: 1 },
	])
		assert.equal(
			problem(() => zipReader(fakeZip(FILES, fault), "extension/", 100).file("a.json")),
			"badPackage",
			JSON.stringify(fault),
		);
});

it("stops a file that grows too large, and many that do together", () => {
	const bomb = { "extension/a.json": Buffer.alloc(50_000_000) };
	for (const zip of [fakeZip(bomb), fakeZip(bomb, { method: 0 })])
		assert.equal(
			problem(() => zipReader(zip, "extension/", 1_000_000).file("a.json")),
			"tooBig",
		);
	// Each within its bound, all of them in the same few bytes.
	const many = Object.fromEntries(
		Array.from({ length: 100 }, (_, index) => [`extension/${index}`, Buffer.alloc(1_000_000)]),
	);
	const { file } = zipReader(fakeZip(many, { offset: 0 }), "extension/", 1_000_000);
	assert.equal(
		problem(() => {
			for (let index = 0; index < 100; index += 1) file(String(index));
		}),
		"tooBig",
	);
});

it("gives a file as it is, up to a size of its own", () => {
	const data = Buffer.from([0, 255, 128, 10]);
	const { bytes } = zipReader(fakeZip({ "extension/a.woff": data }), "extension/", 1);
	assert.deepEqual(bytes("a.woff", 4), data);
	assert.equal(bytes("b.woff", 4), undefined);
	assert.equal(
		problem(() => bytes("a.woff", 3)),
		"tooBig",
	);
});

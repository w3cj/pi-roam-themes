// Where a line too long for the editor goes on.
import assert from "node:assert/strict";
import { it } from "node:test";
import { hangOf } from "../../src/json-editor/wrap.ts";

it("goes on one tab further in than the line, and not too far", () => {
	assert.deepEqual(
		["", "\t", "\t\t", "  ", "    ", "   ", " \t"].map((indent) => hangOf(indent, 2)),
		[2, 4, 6, 4, 6, 4, 4],
	);
	assert.equal(hangOf("\t".repeat(40), 2), 16);
});

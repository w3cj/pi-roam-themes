// Answers kept: shared, for a time, so many, and never a failure.
import assert from "node:assert/strict";
import { it } from "node:test";
import { keptAnswers } from "../../src/browse/kept.ts";

it("asks once for the same thing until its time is over", async () => {
	let now = 0;
	let asked = 0;
	const kept = keptAnswers<number>(2, 100, () => now);
	const ask = async () => (asked += 1);
	assert.deepEqual(await Promise.all([kept("a", ask), kept("a", ask)]), [1, 1]);
	now = 100;
	assert.equal(await kept("a", ask), 2);
	// The oldest goes for a third.
	await kept("b", ask);
	await kept("c", ask);
	assert.equal(asked, 4);
	await kept("b", ask);
	assert.equal(asked, 4);
	await kept("a", ask);
	assert.equal(asked, 5);
});

it("asks again after a failure", async () => {
	const kept = keptAnswers<number>(2, 100);
	await assert.rejects(kept("a", () => Promise.reject(new Error("away"))));
	assert.equal(await kept("a", async () => 1), 1);
});

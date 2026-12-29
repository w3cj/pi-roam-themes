// Which of the site's variants a theme found is: the right one, or none.
import assert from "node:assert/strict";
import { it } from "node:test";
import { matchVariants, themeNamed } from "../../src/browse/match.ts";

const named = (names: readonly string[]) => names.map((name) => ({ name }));

/** The variant each of `themes` gets, by name. */
const match = (themes: readonly string[], variants: readonly string[], total = variants.length) => {
	const found = named(themes);
	const matched = matchVariants(found, named(variants), total);
	return found.map((theme) => matched.get(theme)?.name);
};

it("matches by the name, else by its letters and digits, whatever the order", () => {
	assert.deepEqual(match(["Day", "Rosé Night"], ["Rose-Night", "Day"]), ["Day", "Rose-Night"]);
	assert.deepEqual(match(["C", "C++"], ["C++", "C"]), ["C", "C++"]);
	assert.deepEqual(match(["海", "山"], ["山"], 2), [undefined, "山"]);
});

it("leaves a theme without a variant where the names don't say which", () => {
	// Either of the two could be the site's.
	assert.deepEqual(match(["Sea +", "Sea -"], ["Sea"], 2), [undefined, undefined]);
	assert.deepEqual(match(["Sea"], ["SEA", "S.E.A."]), [undefined]);
	assert.deepEqual(match(["Sea", "Sea"], ["Sea", "Reef"]), [undefined, undefined]);
	assert.deepEqual(match(["Sea", "Reef"], ["Foam"]), [undefined, undefined]);
	// A name taken exactly is no longer free for a likeness.
	assert.deepEqual(match(["Sea", "Sea!"], ["Sea"], 2), ["Sea", undefined]);
});

it("takes an extension's only theme for the site's only one", () => {
	assert.deepEqual(match(["βui"], ["bui"]), ["bui"]);
	// Only one read or listed, of several, is not that.
	assert.deepEqual(match(["Sea"], ["Reef"], 2), [undefined]);
});

it("finds the theme an address names, however it is written there", () => {
	const themes = named(["Sea", "Rosé & Pine (no italics)", "GitHub Dark", "C", "C++", "海"]);
	const start = (slug?: string) => themeNamed(themes, slug)?.name;
	assert.equal(start("rose-and-pine-no-italics"), "Rosé & Pine (no italics)");
	assert.equal(start("git-hub-dark"), "GitHub Dark");
	assert.equal(start("github-dark"), "GitHub Dark");
	// None, or not one alone: the first.
	for (const slug of [undefined, "", "dracula", "c", "hai"]) assert.equal(start(slug), "Sea", slug);
});

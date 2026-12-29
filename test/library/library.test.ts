// The person's themes: one per name, a pick that stays with a replaced theme, and none for a theme that is gone.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { labelOf, offered, pickedPalette, withTheme } from "../../src/library/library.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const read = readTheme(JSON.stringify(ABYSS));
assert.ok(read.kind === "theme");
const { palette } = read;
const theme = (name: string, background = palette.background) =>
	({ name, mode: "dark", palette: { ...palette, background } }) as const;

it("adds a theme, replacing the one of its name in place", () => {
	const two = withTheme(withTheme([], theme("One")), theme("Two"));
	assert.deepEqual(
		two.map((entry) => entry.id),
		["theme-1", "theme-2"],
	);
	const replaced = withTheme(two, theme("ONE", "#111111"));
	assert.equal(replaced.length, 2);
	assert.equal(replaced[0]?.id, "theme-1");
	assert.equal(replaced[0]?.palette.background, "#111111");
});

it("keeps themes of one name from two extensions, and tells them apart", () => {
	const one = { ...theme("Nord"), from: "a.nord" };
	const both = withTheme(withTheme([], one), { ...theme("nord"), from: "b.nord" });
	assert.deepEqual(
		both.map((entry) => labelOf(both, entry)),
		["Nord (a.nord)", "nord (b.nord)"],
	);
	assert.equal(withTheme(both, one).length, 2);
	const alone = withTheme([], one);
	assert.equal(labelOf(alone, alone[0]!), "Nord");
});

it("shows Pi Roam's own look for a theme that is gone or of the other mode", () => {
	const library = withTheme([], theme("One"));
	assert.ok(pickedPalette(library, "dark", "theme-1"));
	assert.equal(pickedPalette(library, "light", "theme-1"), undefined);
	assert.equal(pickedPalette([], "dark", "theme-1"), undefined);
	// A theme the plugin once came with, still picked.
	assert.equal(pickedPalette(library, "dark", "builtin:just-black"), undefined);
	assert.deepEqual(offered([], "dark"), []);
});

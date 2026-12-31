// A theme of one's own takes its colors into itself; what is for every theme stays in the person's text.
import assert from "node:assert/strict";
import { it } from "node:test";
import { colorNamed } from "../../src/agent/contrast.ts";
import { makeTheme } from "../../src/agent/make-theme.ts";
import { isFreeName, numberedName } from "../../src/library/library.ts";
import { filledIn, type NamedTheme } from "../../src/overrides/fill.ts";
import { savedInto } from "../../src/overrides/own-theme.ts";

const made = makeTheme("Mine", "dark", { "editor.background": "#101010", foreground: "#eeeeee" });
assert.ok(made.kind === "made");
const mine: NamedTheme = { colors: made.theme, names: ["Mine"] };

it("changes the theme itself, and leaves no change over it", () => {
	const { text, own } = filledIn("", mine);
	const typed = text
		.replace('"editor.background": "#101010"', '"editor.background": "#202020"')
		.replace(/"comments": "#\w+"/, '"comments": "#777788"');
	const { theme, rest } = savedInto(own(typed).kept, mine);
	assert.equal(rest, "");
	assert.equal(colorNamed(theme, "editor.background"), "#202020");
	assert.equal(colorNamed(theme, "comments"), "#777788");
	// Filled in again, nothing of it is a change any more.
	const again = filledIn("", { ...mine, colors: theme });
	assert.deepEqual(again.own(again.text), { kept: "", at: [] });
});

it("leaves what the text says of others, and what would win over the theme", () => {
	const text = `{
	"workbench.colorCustomizations": {
		// everywhere
		"focusBorder": "#ff0000",
		"[Nord]": { "foreground": "#aaaaaa" },
		"[Mine]": { "foreground": "#bbbbbb", "focusBorder": "#00ff00" }
	}
}`;
	const { theme, rest } = savedInto(text, mine);
	assert.equal(colorNamed(theme, "foreground"), "#bbbbbb");
	assert.ok(rest.includes("// everywhere") && rest.includes('"[Nord]"'));
	assert.ok(!rest.includes("#bbbbbb") && rest.includes("#00ff00"), rest);
	assert.deepEqual(savedInto("", mine), { theme: made.theme, rest: "" });
});

it("knows which names a theme can have", () => {
	const library = [{ ...made.theme, id: "theme-1" }];
	assert.deepEqual(
		[" ", "mine", "a[b]", "x".repeat(61)].map((name) => isFreeName(name, library)),
		[false, false, false, false],
	);
	assert.equal(numberedName("Mine", library), "Mine 2");
});

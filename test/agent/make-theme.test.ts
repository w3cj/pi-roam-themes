// A theme made from an agent's colors: those as given, the rest worked out, and what is wrong or hard to read told.
import assert from "node:assert/strict";
import { it } from "node:test";
import { colorNamed, faintTexts } from "../../src/agent/contrast.ts";
import { colorProblems, makeTheme } from "../../src/agent/make-theme.ts";
import { colorsText, DESCRIPTION, GUIDE, INSTRUCTIONS } from "../../src/agent/words.ts";
import { isBlue } from "../../src/color.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../../src/overrides/keys.ts";

const PAPER = {
	"editor.background": "#fdfbf6",
	foreground: "#2b2620",
	"sideBar.background": "#f3eee3",
	"button.background": "#8a4b2f",
	keywords: "#8a4b2f",
};

it("uses the colors as they are, and works the others out", () => {
	const made = makeTheme("Paper", "light", PAPER);
	assert.ok(made.kind === "made");
	for (const [name, color] of Object.entries(PAPER)) assert.equal(colorNamed(made.theme, name), color, name);
	const action = makeTheme("Paper", "light", { ...PAPER, "textButton.foreground": "#123456" });
	assert.ok(action.kind === "made" && colorNamed(action.theme, "textButton.foreground") === "#123456");
	const accent = makeTheme("Paper", "light", { ...PAPER, "textLink.foreground": "#8a4b2f" });
	assert.ok(accent.kind === "made" && isBlue(accent.theme.palette.information));
	assert.equal(colorNamed(accent.theme, "textButton.foreground"), "#8a4b2f");
	assert.deepEqual(made.faint, []);
	assert.equal("foreground" in made.workedOut, false);
	assert.match(made.workedOut.descriptionForeground ?? "", /^#[0-9a-f]{6}$/);
	assert.equal(Object.values(made.workedOut).includes(""), false);
	assert.equal(made.theme.palette.codeKeyword, "#8a4b2f");
	assert.equal(made.workedOut["textPreformat.foreground"], PAPER.foreground);
});

it("tells which texts are hard to read, with their contrast", () => {
	const made = makeTheme("Paper", "light", { ...PAPER, descriptionForeground: "#b5aea0" });
	assert.ok(made.kind === "made");
	assert.match(
		made.faint[0] ?? "",
		/^descriptionForeground #b5aea0 on editor\.background #fdfbf6: 2\.\d, should be 4\.5/,
	);
	assert.deepEqual(faintTexts(made.theme, ["button.background"]), []);
	assert.equal(faintTexts(made.theme, ["descriptionForeground"]).length, 2);
});

it("tells all that is wrong", () => {
	const problems = (colors: Readonly<Record<string, string>>, mode: "dark" | "light" = "light") => {
		const made = makeTheme("Paper", mode, colors);
		return made.kind === "problems" ? made.problems : [];
	};
	assert.equal(problems({ background: "#fff", foreground: "red" }).length, 3);
	assert.match(problems(PAPER, "dark")[0] ?? "", /isn't that of a dark theme/);
	assert.deepEqual(colorProblems({ comments: "#777", foreground: "#1118" }), []);
});

it("tells every color, and keeps short", () => {
	const all = colorsText();
	for (const name of [...Object.keys(COLOR_KEYS), ...Object.keys(TOKEN_KEYS)])
		assert.ok(name.startsWith("terminal.ansi") || all.includes(`\n${name}: `), name);
	// In every request of every session.
	assert.ok(DESCRIPTION.length < 180, String(DESCRIPTION.length));
	// Code mode leaves out longer ones.
	assert.ok(INSTRUCTIONS.length < 400, String(INSTRUCTIONS.length));
	assert.ok(GUIDE.length < 5500, String(GUIDE.length));
});

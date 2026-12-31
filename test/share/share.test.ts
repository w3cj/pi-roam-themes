// A theme shared as a text and made a theme again: the same one, whoever has what installed.
import assert from "node:assert/strict";
import { it } from "node:test";
import { sheetFor } from "../../src/apply/css.ts";
import { readTheme } from "../../src/convert/vscode-theme.ts";
import { withOverrides } from "../../src/overrides/apply.ts";
import { colorOf, filledIn } from "../../src/overrides/fill.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../../src/overrides/keys.ts";
import { readOverrides } from "../../src/overrides/read.ts";
import { type DrawnColors, MOST_THEMES, type ThemeEntry } from "../../src/palette.ts";
import { freeName, isShared, readShared } from "../../src/share/read-shared.ts";
import { readFiles, readText } from "../../src/share/read-text.ts";
import { fileOf, sharedText } from "../../src/share/shared-text.ts";
import { ABYSS } from "../fixtures/abyss.ts";

const themeOf = (json: object) => {
	const read = readTheme(JSON.stringify(json));
	assert.ok(read.kind === "theme");
	const { palette, editor, terminal } = read;
	return { palette, editor, terminal };
};
const abyss = themeOf(ABYSS);
const paper = themeOf({ colors: { "editor.background": "#fdfbf6", "terminal.ansiYellow": "#fff2a0" } });
const KEYS = { ...COLOR_KEYS, ...TOKEN_KEYS };
const CHANGES = `{
	"workbench.colorCustomizations": {
		"foreground": "#eeddcc",
		"[Abyss]": {
			"editor.background": "#101418",
			"fill.secondary": "#33221180",
			"panel.border": "#ff0000",
			"list.activeSelectionBackground": "#204060",
			"terminal.ansiBlue": "#111122",
			"textButton.foreground": "#00ff88",
		},
		"[Other]": { "editor.background": "#ffffff" },
	},
	"editor.tokenColorCustomizations": { "comments": "#778899" },
}`;
const changed = withOverrides(abyss, ["Abyss"], readOverrides(CHANGES).overrides);

const look = (theme: DrawnColors) => sheetFor({ dark: theme, light: undefined });
const colors = ({ palette, editor, terminal }: DrawnColors) => ({ palette, editor, terminal });
const entry = (theme: DrawnColors, name: string): ThemeEntry => ({ ...theme, id: "theme-1", name, mode: "dark" });
function read(text: string, library: readonly ThemeEntry[] = []) {
	const answer = readShared(text, library, "Untitled");
	assert.ok(answer.kind === "themes", JSON.stringify(answer));
	return answer;
}

it("brings a shared theme over whole", () => {
	for (const theme of [abyss, paper, changed]) {
		const text = sharedText("Abyss", theme);
		assert.ok(text.startsWith("// Pi Roam theme: Abyss\n{\n"));
		assert.ok(isShared(text));
		// What the other person has by that name doesn't matter.
		for (const library of [[], [entry(paper, "Abyss")]]) {
			const { themes, workedOut, problems } = read(text, library);
			const [made] = themes;
			assert.ok(made !== undefined && themes.length === 1);
			assert.deepEqual(colors(made), colors(theme));
			assert.equal(look(made), look(theme));
			assert.deepEqual([made.name, workedOut, problems], ["Abyss", false, []]);
		}
		// Shared again by who installed it, nothing gets lost either.
		assert.equal(look(read(sharedText("B", read(text).themes[0]!)).themes[0]!), look(theme));
	}
	assert.equal(read(sharedText("Paper", paper)).themes[0]?.mode, "light");
	assert.equal(read(sharedText("A [b]\nc", abyss)).themes[0]?.name, "A (b) c");
});

it("makes themes of what stands in the editor", () => {
	const { text } = filledIn(CHANGES, { colors: abyss, names: ["Abyss"] });
	for (const library of [[], [entry(abyss, "abyss")]]) {
		const { themes, workedOut } = read(text, library);
		assert.deepEqual(
			themes.map(({ name, mode }) => [name, mode]),
			[
				["Abyss", "dark"],
				["Other", "light"],
			],
		);
		// Each color as the editor said it, those in its comments too.
		for (const [name, sets] of Object.entries(KEYS))
			assert.equal(colorOf(sets, themes[0]!), colorOf(sets, changed), name);
		if (library.length > 0) assert.deepEqual(colors(themes[0]!), colors(changed));
		// The other one has only a few.
		assert.equal(workedOut, true);
		assert.equal(themes[1]?.palette.foreground, "#eeddcc");
	}
});

it("lays few colors over the installed theme, or works the others out", () => {
	const few = '{ "workbench.colorCustomizations": { "[ABYSS]": { "button.background": "#2f9e8f" } } }';
	const over = read(few, [entry(abyss, "Abyss")]);
	assert.deepEqual(over.themes[0]?.palette, { ...abyss.palette, button: "#2f9e8f" });
	assert.equal(over.workedOut, false);
	const alone = read(few);
	assert.deepEqual([alone.themes[0]?.palette.button, alone.workedOut], ["#2f9e8f", true]);
	const code = read('{ "editor.tokenColorCustomizations": { "strings": "#a5d6a7" } }');
	assert.deepEqual([code.themes[0]?.name, code.themes[0]?.palette.codeString], ["Untitled", "#a5d6a7"]);
	assert.equal(read('{ "workbench.colorCustomizations": { "foreground": "#222" } }').themes[0]?.mode, "light");
});

it("tells what it can't use, and uses the rest", () => {
	const text = `{
	"files.exclude": {},
	"workbench.colorCustomizations": { "foregroun": "#fff", "focusBorder": "red", "foreground": "#eee" }, // mine
}`;
	assert.deepEqual(
		read(text).problems.map(({ kind, name }) => [kind, name]),
		[
			["unknownColor", "foregroun"],
			["notColor", "focusBorder"],
		],
	);
	assert.equal(readShared('{ "workbench.colorCustomizations": { "[A]": {} } }', [], "").kind, "empty");
	const broken = readShared('{\n"workbench.colorCustomizations" {}\n}', [], "");
	assert.deepEqual(broken, { kind: "broken", line: 2, problem: "colon" });
	assert.ok(isShared('{\n"workbench.colorCustomizations" {}\n}'));
	assert.equal(isShared(JSON.stringify(ABYSS)), false);
	// A hostile name does nothing.
	const names = '"piRoamThemes.otherColors": { "__proto__": "#ffffff", "constructor": "#ffffff", "muted": "#abcdef" }';
	const odd = read(`{ "workbench.colorCustomizations": { "foreground": "#eee" }, ${names} }`);
	assert.equal(odd.themes[0]?.palette.muted, "#abcdef");
});

it("finds names for a theme and its file", () => {
	assert.equal(freeName("Nord", ["Dracula"]), "Nord");
	assert.equal(freeName("Nord", ["nord"]), "Nord (edited)");
	assert.equal(freeName("Nord", ["nord", "Nord (Edited)"]), "Nord (edited 2)");
	assert.ok(freeName("x".repeat(100), ["x".repeat(100)]).length <= 100);
	assert.deepEqual(["Tokyo Night", "Café / 日本", "!?"].map(fileOf), [
		"tokyo-night.json",
		"cafe-日本.json",
		"theme.json",
	]);
});

it("gives a theme of the person's own a name that is free, and leaves VS Code's as it is", () => {
	const library = [entry(abyss, "Abyss")];
	const own = readText(sharedText("Abyss", changed), "x", library);
	assert.ok(own.kind === "themes");
	assert.deepEqual([own.themes[0]?.name, own.own, own.notes], ["Abyss (edited)", true, []]);
	const theirs = readText(JSON.stringify(ABYSS), "x", library);
	assert.ok(theirs.kind === "themes" && !theirs.own);
	assert.equal(theirs.themes[0]?.palette.background, abyss.palette.background);
	const files = [
		{ name: "a.json", text: sharedText("Reef", abyss) },
		{ name: "note.json", text: "{}" },
		{ name: "b-color-theme.json", text: JSON.stringify({ colors: { "editor.background": "#fff" } }) },
	];
	const both = readFiles(files, "Untitled", []);
	assert.ok(both.kind === "themes");
	assert.deepEqual(
		both.themes.map(({ name }) => name),
		["Reef", "b"],
	);
	assert.equal(readFiles(files.slice(1, 2), "Untitled", []).kind, "failed");
});

it("says where a theme's JSON is broken", () => {
	const read = readText('{\n\t"type": "dark",\n\t"colors" {}\n}', "x", []);
	assert.equal(read.kind === "failed" && read.why.line, 3);
	const other = readText("PK not JSON", "x", []);
	assert.equal(other.kind === "failed" && other.why.line, undefined);
});

it("reads a hostile text in no time", () => {
	const many = (count: number, each: (index: number) => string) =>
		Array.from({ length: count }, (_, i) => each(i)).join("");
	const texts = [
		many(4000, (i) => `"[T${i}]": { "foreground": "#ffffff" },\n`),
		many(4000, (i) => `"[T${i}]": {},\n`),
		many(40_000, (i) => `"wrong${i}": 1,\n`),
		`"[T]": { "foreground": "#ffffff",\n// These also change other parts. Remove the slashes to use one.\n${"\n".repeat(200_000)} },`,
		`"${"[a]".repeat(60_000)}": { "foreground": "#ffffff" },`,
	];
	const start = performance.now();
	const [first, empty, wrong] = texts.map((each) =>
		readText(`{ "workbench.colorCustomizations": {\n"foreground": "#eeeeee",\n${each}\n} }`, "x", []),
	);
	const took = performance.now() - start;
	assert.ok(took < 3000, `${Math.round(took)} ms`);
	assert.ok(first?.kind === "themes" && empty?.kind === "themes" && wrong?.kind === "themes");
	assert.deepEqual([first.themes.length, first.more, empty.more], [MOST_THEMES, true, true]);
	// What is wrong is counted, not listed whole.
	assert.ok(wrong.notes.length < 30);
	const files = Array.from({ length: 20 }, (_, i) => ({ name: `${i}.json`, text: sharedText(`T${i}`, abyss) }));
	const all = readFiles([...files, ...files, ...files], "x", []);
	assert.ok(all.kind === "themes" && all.themes.length === MOST_THEMES && all.more);
});

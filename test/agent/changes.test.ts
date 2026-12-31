// What a card changes in the themes a person has when they press it, and the way back.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { RequestId } from "@earendil-works/pi-roam/v1";
import {
	afterAsk,
	type Around,
	leavesFaint,
	notesOn,
	nowOf,
	rowsAsked,
	rowsBack,
	type Themes,
} from "../../src/agent/changes.ts";
import type { Ask } from "../../src/agent/contract.ts";
import { makeTheme } from "../../src/agent/make-theme.ts";
import type { FoundTheme } from "../../src/install/install.ts";
import type { Mode } from "../../src/palette.ts";

function theme(name: string, mode: Mode, background: string): FoundTheme {
	const foreground = mode === "dark" ? "#eeeeee" : "#111111";
	const made = makeTheme(name, mode, { "editor.background": background, foreground });
	return made.kind === "made" ? made.theme : assert.fail(made.problems.join());
}
const NORD = { ...theme("Nord", "dark", "#2e3440"), id: "theme-1" };
const START: Themes = {
	picks: { mode: "dark", dark: "theme-1", light: "", overrides: "", fileIcons: "", interfaceIcons: "" },
	library: [NORD, { ...theme("Paper", "light", "#fdfbf6"), id: "theme-2" }],
	before: [],
};
const SEEDS = { set: "a.seeds/seeds", name: "Seeds", from: "a.seeds", rev: "1" };
const AROUND: Around = { device: "light", sets: [SEEDS] };

let cards = 0;
function press(themes: Themes, ask: Ask, around: Partial<Around> = {}) {
	const card = `card-${(cards += 1)}` as RequestId;
	const all = { ...AROUND, ...around };
	const after = afterAsk(themes, ask, card, all);
	return { ...after, card, picks: after.themes.picks, notes: notesOn(after.themes, ask, all) };
}
const change = (rest: Omit<Extract<Ask, { kind: "change" }>, "kind">): Ask => ({ kind: "change", ...rest });

it("picks a theme for the mode it is made for, icons and the mode", () => {
	const { picks } = press(
		START,
		change({ theme: "paper", mode: "light", fileIcons: "seeds", interfaceIcons: "Codicons" }),
	);
	assert.deepEqual(picks, {
		...START.picks,
		mode: "light",
		light: "theme-2",
		fileIcons: SEEDS.set,
		interfaceIcons: "codicons",
	});
	assert.equal(press(START, change({ theme: "none" })).picks.dark, "");
	assert.match(
		press(START, change({ theme: "Dracula" })).problem ?? "",
		/no theme “Dracula”\. Theirs: Nord \(dark\), Paper/,
	);
	assert.match(press(START, change({ fileIcons: "Codicons" })).problem ?? "", /no such icons/);
	assert.equal(press(START, change({ theme: "Dracula", mode: "light" })).themes, START);
});

it("tells when a theme from elsewhere doesn't show", () => {
	const found = { ...theme("Sea", "light", "#f0f8ff"), from: "a.sea" };
	const { themes, notes } = press(START, change({ theme: "https://…" }), { found });
	assert.equal(themes.library.at(-1)?.name, "Sea");
	assert.equal(themes.picks.light, "theme-3");
	assert.match(notes[0] ?? "", /light theme and they use dark mode/);
	assert.deepEqual(press(START, change({ theme: "https://…", mode: "light" }), { found }).notes, []);
});

it("changes colors over the theme in use, and leaves the text as it is written", () => {
	const mine = '{\n\t// mine\n\t"workbench.colorCustomizations": { "focusBorder": "#ff0000" }\n}\n';
	const start = { ...START, picks: { ...START.picks, overrides: mine } };
	const one = press(start, change({ colors: { foreground: "#dddddd", comments: "#888888" } }));
	assert.ok(one.picks.overrides.includes("// mine"));
	const text = () => JSON.parse(one.picks.overrides.replace("// mine", "").replace(/,(\s*\})/g, "$1"));
	assert.deepEqual(text(), {
		"workbench.colorCustomizations": { focusBorder: "#ff0000", "[Nord]": { foreground: "#dddddd" } },
		"editor.tokenColorCustomizations": { "[Nord]": { comments: "#888888" } },
	});
	assert.equal(nowOf(one.themes, AROUND, true).colors?.foreground, "#dddddd");
	const off = press(one.themes, change({ colors: { foreground: null, comments: null } }));
	assert.deepEqual(JSON.parse(off.picks.overrides.replace("// mine", "").replace(/,(\s*\})/g, "$1")), {
		"workbench.colorCustomizations": { focusBorder: "#ff0000" },
	});
	const every = press(START, change({ colors: { foreground: "#3b4252" }, over: "every theme" }));
	assert.deepEqual(JSON.parse(every.picks.overrides), { "workbench.colorCustomizations": { foreground: "#3b4252" } });
	assert.match(every.notes[0] ?? "", /^Hard to read: foreground #3b4252 on editor\.background/);
	assert.match(
		press(START, change({ mode: "light", colors: { foreground: "#111" } })).problem ?? "",
		/no light theme/,
	);
});

it("puts all back, also some changes later, and that back again", () => {
	const make = (background: string): Ask => ({
		kind: "create",
		theme: theme("Mine", "dark", background),
		mode: "dark",
	});
	const first = press(START, make("#101010"));
	assert.equal(first.picks.dark, "theme-3");
	// It goes on following the device where the mode shows already.
	const follows = { ...START, picks: { ...START.picks, mode: "system" as const } };
	assert.equal(press(follows, make("#101010"), { device: "dark" }).picks.mode, "system");
	assert.equal(press(follows, make("#101010"), { device: "light" }).picks.mode, "dark");
	const second = press(first.themes, make("#202020"));
	// Never over one of theirs.
	assert.deepEqual(
		second.themes.library.map(({ name }) => name),
		["Nord", "Paper", "Mine", "Mine (edited)"],
	);
	assert.equal(second.picks.dark, "theme-4");
	const back = press(second.themes, { kind: "undo" });
	assert.equal(back.picks.dark, "theme-3");
	assert.equal(press(back.themes, { kind: "undo", card: back.card }).picks.dark, "theme-4");
	const more = press(second.themes, change({ mode: "system", colors: { foreground: "#111111" }, theme: "Paper" }));
	assert.equal(more.problem, undefined);
	const start = press(second.themes, { kind: "undo", card: first.card });
	assert.deepEqual(start.picks, START.picks);
	assert.match(press(start.themes, { kind: "undo" }).problem ?? "", /no change/);
});

it("gives icons to all sessions and projects of a name, and says which there are none of", () => {
	const places = [
		{ workspace: "w1", name: "Harbor" },
		{ workspace: "w2", name: "Trip" },
		{ workspace: "w3", name: "trip" },
	];
	const rocket = { id: "rocket-launch", color: "red" } as const;
	const asked = change({ rowIcons: { Trip: rocket, "This session": null, Gone: rocket } });
	assert.deepEqual(rowsAsked(asked, places, "w1"), {
		rows: [
			{ workspace: "w2", icon: { kind: "line", ...rocket } },
			{ workspace: "w3", icon: { kind: "line", ...rocket } },
			{ workspace: "w1", icon: { kind: "own" } },
		],
		missing: ["Gone"],
	});
});

it("gives sessions back the icons they had first, and icons with a new theme", () => {
	const own = { workspace: "w1", icon: { kind: "own" } } as const;
	const bug = { workspace: "w1", icon: { kind: "line", id: "bug-report", color: "red" } } as const;
	const made = theme("Mine", "dark", "#101010");
	const first = press(
		START,
		{ kind: "create", theme: made, fileIcons: "Seeds", sessionIcons: "none" },
		{ rows: [own] },
	);
	assert.deepEqual(
		[first.picks.fileIcons, first.picks.sessionIcons, first.picks.dark],
		[SEEDS.set, "none", "theme-3"],
	);
	const second = press(first.themes, change({ sessionIcons: "bubble" }), { rows: [bug] });
	assert.deepEqual(rowsBack(second.themes.before), [bug]);
	assert.deepEqual(rowsBack(second.themes.before, first.card), [own]);
	assert.equal(press(second.themes, { kind: "undo", card: second.card }).picks.sessionIcons, "none");
});

it("knows before the press whether a text will be hard to read", () => {
	const faint = (ask: Ask) => leavesFaint(START, ask, "dark");
	// Nearly the color of the theme in use.
	assert.equal(faint(change({ colors: { foreground: "#3b4252" } })), true);
	assert.equal(faint(change({ colors: { "editor.background": "#e0e0e0" }, over: "every theme" })), true);
	assert.equal(faint(change({ colors: { foreground: "#ffffff" } })), false);
	// Over another theme it can be read.
	assert.equal(faint(change({ colors: { foreground: "#3b4252" }, theme: "Paper", mode: "light" })), false);
	assert.equal(faint(change({ theme: "Paper", fileIcons: "none" })), false);
	// Of a theme behind a link nothing is known yet, but of two colors that go together.
	const link = "https://github.com/a/sea";
	assert.equal(faint(change({ theme: link, colors: { foreground: "#3b4252" } })), false);
	const both = { foreground: "#3b4252", "editor.background": "#2e3440" };
	assert.equal(faint(change({ theme: link, colors: both })), true);
});

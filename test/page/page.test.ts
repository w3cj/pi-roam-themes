// The whole page in a real browser: themes added, picked, kept over a reload and removed; found by links and browsing.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { type Browser, DESKTOP, ids, openPage, owner, PHONE } from "@earendil-works/pi-roam/v1/testing";
import {
	fakeFetch,
	listed,
	repo,
	siteAnswer,
	siteExtension,
	sitePlace,
	siteSearch,
	siteThemes,
	theme,
	tree,
} from "../install/fake-fetch.ts";

const PICTURE = `<svg viewBox="0 0 460 331" xmlns="http://www.w3.org/2000/svg"><rect width="460" height="331" fill="#112233"/></svg>`;

/** The site lists the first two of the three themes it has, and the extension has a fourth it lacks. */
const { themes: TIDES, ...TIDE } = siteExtension("a.tide", ["High Tide", "Low Tide", "Mid Tide"]);
const LISTED = { ...TIDE, themes: TIDES.slice(0, 2) };

/** The sites links lead to, for the server: it runs in this process. Its other requests go where they went. */
const SITES = fakeFetch({
	...listed("https://github.com/a/tide"),
	[siteSearch("", "installs", 1)]: siteAnswer([LISTED, siteExtension("a.reef", ["Reef"])], 40),
	[siteSearch("", "installs", 2)]: siteAnswer([siteExtension("a.foam", ["Foam"])], 40),
	[siteSearch("tide", "installs", 1)]: siteAnswer([LISTED]),
	[siteSearch("reef", "installs", 1)]: siteAnswer([siteExtension("a.reef", ["Reef"])]),
	[siteThemes("a.tide", "high-tide", 1)]: siteAnswer([{ ...TIDE, theme: TIDES[0], themes: TIDES.slice(1) }]),
	...sitePlace("a.tide", "high-tide"),
	[siteSearch("storm", "installs", 1)]: 500,
	"https://images.vscodethemes.com/a.tide/high-tide.svg": PICTURE,
	"https://images.vscodethemes.com/a.tide/low-tide.svg": PICTURE,
	"https://images.vscodethemes.com/a.tide/mid-tide.svg": PICTURE,
	"https://images.vscodethemes.com/a.reef/reef.svg": PICTURE,
	...repo("a/seas", {
		"package.json": {
			contributes: { themes: Array.from({ length: 47 }, (_, at) => ({ label: `sea-${at + 1}`, path: "sea.json" })) },
		},
		"sea.json": theme("#203040"),
	}),
	// The two extensions share a repo.
	...tree("a/tide", ["package.json", "reef/package.json"]),
	...repo("a/tide", {
		"reef/package.json": {
			publisher: "a",
			name: "reef",
			contributes: { themes: [{ label: "Reef", uiTheme: "vs-dark", path: "reef.json" }] },
		},
		"reef/reef.json": theme("#334455"),
		"package.json": {
			publisher: "a",
			name: "tide",
			contributes: {
				themes: [
					{ label: "High Tide", uiTheme: "vs-dark", path: "high.json" },
					{ label: "Low Tide", uiTheme: "vs", path: "low.json" },
					{ label: "MID-TIDE", uiTheme: "vs-dark", path: "mid.json" },
					{ label: "Secret Tide", uiTheme: "vs-dark", path: "mid.json" },
					{ label: "No Tide", uiTheme: "vs", path: "none.json" },
				],
			},
		},
		"high.json": theme("#112233"),
		"low.json": theme("#ddeeff"),
		"mid.json": theme("#223344"),
	}),
});
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
	typeof input === "string" &&
	/^https:\/\/(marketplace\.visualstudio|raw\.githubusercontent|api\.github|(images\.)?vscodethemes)\.com\//.test(
		input,
	)
		? SITES.fetch(input, init ?? {})
		: realFetch(input, init);

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// A copy without `node_modules`: Pi Roam refuses to build a plugin whose folder holds the Pi Roam it runs in.
const PLUGIN = join(mkdtempSync(join(tmpdir(), "cj-themes-")), "themes");
mkdirSync(PLUGIN);
for (const name of ["src", "plugin.json", "README.md", "package.json"])
	cpSync(join(ROOT, name), join(PLUGIN, name), { recursive: true });

const SHOTS = process.env.THEME_SHOTS;

after(() => rmSync(join(PLUGIN, ".."), { recursive: true, force: true }));

const CANVAS = `getComputedStyle(document.body).backgroundColor`;
const DARK_ROW = `[data-preference-choice="cj.themes.dark"]`;

const shot = async (browser: Browser, name: string) => {
	if (SHOTS === undefined) return;
	mkdirSync(SHOTS, { recursive: true });
	await browser.screenshot(`${SHOTS}/${name}.png`);
};

/** Picks `name` from the dark theme's menu. */
async function pick(browser: Browser, name: string) {
	await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);
	await browser.click(`${DARK_ROW} button, button${DARK_ROW}`);
	const option = `[...document.querySelectorAll('[role^="menuitem"],[role="option"]')].find((e) => e.textContent.includes(${JSON.stringify(name)}))`;
	await browser.wait(`${option} !== undefined`);
	await browser.evaluate(`${option}.click()`);
}

/** Presses the button that says `text`, once it is there. */
async function press(browser: Browser, text: string) {
	const button = `[...document.querySelectorAll("button:enabled")].find((e) => e.textContent === ${JSON.stringify(text)})`;
	await browser.wait(`${button} !== undefined`);
	await browser.evaluate(`${button}.click()`);
}

/** Presses `name` on the keyboard, where the focus is. */
async function key(browser: Browser, name: "Escape" | "ArrowUp" | "ArrowDown") {
	const code = { Escape: 27, ArrowUp: 38, ArrowDown: 40 }[name];
	await browser.call("Input.dispatchKeyEvent", {
		type: "keyDown",
		key: name,
		code: name,
		windowsVirtualKeyCode: code,
	});
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", key: name, code: name, windowsVirtualKeyCode: code });
}

/** Searches for `text` in place of what was searched for. */
async function searchFor(browser: Browser, text: string) {
	await browser.click('input[placeholder^="Search names"]');
	await browser.evaluate("document.activeElement.select()");
	await browser.call("Input.insertText", { text });
}

/** The focus is on the button named `label` once it is there, and stays: a popup takes a lost focus a frame later. */
async function focused(browser: Browser, label: string) {
	await browser.wait(`document.querySelector('button[aria-label="${label}"]') !== null`);
	const after = await browser.evaluate(
		`new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(document.activeElement?.ariaLabel))))`,
	);
	assert.equal(after, label);
}

/** Pastes `text`, a link or a theme, in place of what was there, and asks to see it. */
async function paste(browser: Browser, text: string) {
	await browser.wait(`document.querySelector('textarea[aria-label="Link or theme JSON"]') !== null`);
	await browser.click('textarea[aria-label="Link or theme JSON"]');
	await browser.evaluate("document.activeElement.select()");
	await browser.call("Input.insertText", { text });
	await press(browser, "Preview");
}

/** Adds the theme `name` from the sheet that shows it, and closes that. */
async function addShown(browser: Browser, name: string) {
	await browser.click(`button[aria-label="Add ${name}"]`);
	await browser.wait(`document.querySelector('[data-sheet-frame] button[aria-label$=": ${name}"]') !== null`);
	await browser.click("[data-sheet-close]");
	await browser.wait(`document.querySelector("[data-sheet-frame]") === null`);
}

it("picks, adds, keeps and removes themes", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	try {
		await page.open("/?modal=pi.chrome.me/preferences");
		await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);
		const own = await browser.evaluate(CANVAS);
		// With none added there is nothing to pick, and the section points to browsing.
		await page.open("/?modal=pi.chrome.me/themes");
		await browser.wait(`document.body.textContent.includes("None yet.")`);
		await paste(browser, `{ "name": "Night", "colors": { "editor.background": "#000000" } }`);
		await browser.click(`button[aria-label="Add Night"]`);
		await press(browser, "Use now");
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);
		await page.open("/?modal=pi.chrome.me/preferences");
		await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);
		await shot(browser, "preferences");

		// The first paint after a reload has the theme: the head script put it on before any plugin ran.
		await browser.reload();
		assert.equal(await browser.evaluate(`${CANVAS}`), "rgb(0, 0, 0)");
		await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);

		// Light mode has a pick of its own.
		await browser.colorScheme("light");
		await browser.wait(`${CANVAS} !== "rgb(0, 0, 0)"`);
		await browser.colorScheme("dark");
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);

		await page.open("/?modal=pi.chrome.me/themes");
		await paste(browser, `{ "colors": {} }`);
		await browser.wait(
			`document.querySelector("[data-error-line]")?.textContent.includes("isn't a VS Code") === true`,
		);
		await page.open("/?modal=pi.chrome.me/themes");
		await paste(browser, `{ "name": "Deep Sea", "colors": { "editor.background": "#102030" } }`);
		await addShown(browser, "Deep Sea");
		await pick(browser, "Deep Sea");
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);
		await shot(browser, "themes");

		// A file names its theme where the theme doesn't, and a whole library is kept.
		await browser.evaluate(`window.schemes = 0; new MutationObserver(() => { window.schemes += 1; })
			.observe(document.documentElement, { attributeFilter: ["data-color-scheme"] })`);
		await browser.evaluate(`(() => {
			const input = document.querySelector('input[type="file"]');
			const files = new DataTransfer();
			files.items.add(new File(['{ "colors": { "editor.background": "#203040" } }'], "sea-0-color-theme.json"));
			input.files = files.files;
			input.dispatchEvent(new Event("change", { bubbles: true }));
		})()`);
		await addShown(browser, "sea-0");
		await paste(browser, "https://github.com/a/seas");
		await press(browser, "Add all");
		await browser.wait(`document.querySelector('button[aria-label="Use now: sea-47"]') !== null`);
		await browser.click("[data-sheet-close]");
		await browser.wait(`document.querySelectorAll('button[aria-label^="Remove "]').length === 50`);
		await pick(browser, "sea-47");
		await browser.wait(`${CANVAS} === "rgb(32, 48, 64)"`);
		assert.ok(Number(await browser.evaluate("window.schemes")) > 0, "terminals are told to read the colors again");
		await pick(browser, "Deep Sea");
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);

		await browser.click(`button[aria-label="Remove Deep Sea"]`);
		await browser.wait(`${CANVAS} === ${JSON.stringify(own)}`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("browses vscodethemes.com, installs from it and uses what it installed", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const card = (id: string) => `document.querySelector('[data-theme-card="${id}"]')`;
	const asked = (part: string) => SITES.asked.filter((url) => url.includes(part)).length;
	try {
		await page.open("/?modal=pi.chrome.me/themes");
		await press(browser, "Browse themes");
		await browser.wait(`${card("a.tide")} !== null`);
		await browser.wait(`${card("a.tide")}.querySelector("img")?.naturalWidth > 0`);
		assert.equal(await browser.evaluate(`document.body.textContent.includes("Themes from vscodethemes.com")`), true);
		await shot(browser, "browse");

		// The next page comes after the first, and a search replaces both.
		await press(browser, "Show more");
		await browser.wait(`${card("a.foam")} !== null && ${card("a.tide")} !== null`);
		await searchFor(browser, "tide");
		await browser.wait(`${card("a.foam")} === null && ${card("a.tide")} !== null`);
		assert.equal(asked("vscodethemes.com/?index"), 3);

		// One theme: added at once, and the button it was pressed with is the one that uses it.
		await searchFor(browser, "reef");
		await browser.click(`button[aria-label="Install Reef"]`);
		await focused(browser, "Use now: Reef");
		await searchFor(browser, "tide");
		await browser.wait(`${card("a.tide")} !== null`);

		// Several themes: the list opens beside the card, at the one shown, and points the card at each.
		const shown = (picture: string) =>
			browser.wait(
				`${card("a.tide")}.querySelector("[data-theme-picture]")?.dataset.themePicture === "a.tide/${picture}.svg"`,
			);
		const row = (name: string) =>
			`[...document.querySelectorAll("[data-theme-show]")].find((e) => e.textContent.startsWith("${name}"))`;
		await browser.click(`button[aria-label="Low Tide"]`);
		await shown("low-tide");
		assert.equal(asked("vscodethemes.com/e/"), 0);
		await browser.click(`button[aria-label="Install a.tide"]`);
		await browser.wait(`document.activeElement === ${row("Low Tide")}`);
		assert.equal(await browser.evaluate(`document.body.textContent.includes("Left out: No Tide.")`), true);
		await browser.settled("[data-theme-show]");
		await shot(browser, "list");
		// The keyboard: the variant the search didn't give, by a name written another way, then one the site lacks.
		await key(browser, "ArrowDown");
		await shown("mid-tide");
		assert.equal(await browser.evaluate(`${card("a.tide")}.querySelector("a").textContent`), "MID-TIDE");
		await key(browser, "ArrowDown");
		await browser.wait(`${card("a.tide")}.querySelector("[data-theme-sample]") !== null`);
		await key(browser, "ArrowUp");
		await shown("mid-tide");
		assert.equal(asked("vscodethemes.com/e/"), 1);

		// Added and used, one after another, without leaving: a light one, while the page is dark.
		await browser.click(`button[aria-label="Add Low Tide"]`);
		await focused(browser, "Use when light: Low Tide");
		await shown("low-tide");
		await browser.click(`button[aria-label="Use when light: Low Tide"]`);
		await focused(browser, "In use when light: Low Tide");
		await browser.click(`button[aria-label="Add High Tide"]`);
		await browser.click(`button[aria-label="Use now: High Tide"]`);
		await browser.wait(`${CANVAS} === "rgb(17, 34, 51)"`);
		await press(browser, "Add all");
		await browser.wait(`document.querySelectorAll('button[aria-label^="Add "]').length === 0`);
		await key(browser, "Escape");
		await browser.wait(`document.activeElement?.ariaLabel === "Install a.tide"`);
		assert.equal(await browser.evaluate(`${card("a.tide")} !== null`), true);

		// The site away: said, with the way that still works.
		await searchFor(browser, "storm");
		await browser.wait(
			`document.querySelector("[data-error-line]")?.textContent.includes("by its link still works") === true`,
		);
		await press(browser, "Back");
		await browser.wait(`document.querySelector('button[aria-label="Remove High Tide"]') !== null`);

		// Coming back asks the site for nothing it has answered.
		const before = asked("vscodethemes.com");
		await browser.click(`[data-themes-browse] button, button[data-themes-browse]`);
		await browser.wait(`${card("a.tide")}?.querySelector("img")?.naturalWidth > 0`);
		assert.equal(asked("vscodethemes.com"), before);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("shows what a link leads to before anything is added", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const large = `document.querySelector("[data-theme-preview]")`;
	const pictured = (slug: string) =>
		browser.wait(`${large}?.querySelector("[data-theme-picture]")?.dataset.themePicture === "a.tide/${slug}.svg"`);
	const row = (name: string) =>
		`[...document.querySelectorAll("[data-theme-show]")].find((e) => e.textContent.startsWith("${name}"))`;
	const added = `document.querySelectorAll('button[aria-label^="Remove "]').length`;
	const close = async () => {
		await key(browser, "Escape");
		await browser.wait(`document.querySelector("[data-sheet-frame]") === null`);
	};
	try {
		await page.open("/?modal=pi.chrome.me/themes");
		// A link that leads nowhere is said beside the box, which keeps it.
		await paste(browser, "https://example.com/a.tide");
		await browser.wait(`document.querySelector("[data-error-line]")?.textContent.includes("isn't a link") === true`);
		assert.equal(await browser.evaluate(`document.querySelector("textarea").value`), "https://example.com/a.tide");

		// Several themes: the first shown, its picture following the rows.
		await paste(browser, "https://marketplace.visualstudio.com/items?itemName=a.tide");
		await pictured("high-tide");
		await browser.wait(`document.activeElement === ${row("High Tide")}`);
		assert.equal(await browser.evaluate(`document.body.textContent.includes("Left out: No Tide.")`), true);
		await browser.settled("[data-theme-show]");
		await shot(browser, "link");
		await key(browser, "ArrowDown");
		await pictured("low-tide");
		assert.equal(await browser.evaluate(added), 0);
		await close();
		await browser.wait(`document.activeElement?.textContent === "Preview"`);

		// A link that names a theme starts at it.
		await paste(browser, "https://vscodethemes.com/e/a.tide/mid-tide");
		await pictured("mid-tide");
		await browser.wait(`document.activeElement === ${row("MID-TIDE")}`);
		await browser.click(`button[aria-label="Add MID-TIDE"]`);
		await focused(browser, "Use now: MID-TIDE");
		await browser.click(`button[aria-label="Use now: MID-TIDE"]`);
		await focused(browser, "In use: MID-TIDE");
		await browser.wait(`${CANVAS} === "rgb(34, 51, 68)"`);
		await close();
		assert.equal(await browser.evaluate(added), 1);
		// What was added from is done with.
		await browser.wait(`document.querySelector("textarea").value === ""`);

		// One theme, of an extension the site doesn't know: a drawn sample, and one button.
		await paste(browser, "https://github.com/a/tide/tree/HEAD/reef");
		await focused(browser, "Add Reef");
		assert.equal(await browser.evaluate(`${large}.querySelector("[data-theme-sample]") !== null`), true);
		assert.equal(await browser.evaluate(`${large}.textContent.includes("reef by a")`), true);
		await browser.click(`button[aria-label="Add Reef"]`);
		await focused(browser, "Use now: Reef");
		await close();
		assert.equal(await browser.evaluate(added), 2);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("lists an extension's themes in a sheet on a phone, the one tapped shown above them", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: PHONE, colorScheme: "dark" }, context);
	const { browser } = page;
	try {
		await page.open("/?modal=pi.chrome.me/themes/browse");
		// A new Pi asks for a model provider first, over everything.
		await browser.settled("[data-act-sheet]");
		await browser.escape();
		await browser.wait(`document.querySelector("[data-act-sheet]") === null`);
		await browser.click(`button[aria-label="Install a.tide"]`);
		await browser.settled("[data-sheet-frame]");
		const row = `[...document.querySelectorAll("[data-theme-show]")].find((e) => e.textContent.startsWith("MID-TIDE"))`;
		// The sheet opens before its themes are read.
		await browser.wait(`${row} !== undefined`);
		await browser.evaluate(`${row}.click()`);
		await browser.wait(
			`document.querySelector("[data-sheet-frame] [data-theme-picture]").dataset.themePicture === "a.tide/mid-tide.svg"`,
		);
		await browser.click(`button[aria-label="Add MID-TIDE"]`);
		await focused(browser, "Use now: MID-TIDE");
		// The second time its themes are there at once.
		for (const again of [true, false]) {
			await browser.click("[data-sheet-close]");
			await browser.wait(`document.querySelector("[data-sheet-frame]") === null`);
			await focused(browser, "Install a.tide");
			if (!again) break;
			await browser.click(`button[aria-label="Install a.tide"]`);
			await browser.settled("[data-sheet-frame]");
			await browser.wait(`document.activeElement === ${row}`);
		}
		assert.equal(
			await browser.evaluate(
				`document.querySelector('[data-theme-card="a.tide"]').textContent.includes("MID-TIDE")`,
			),
			true,
		);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("draws terminals in the theme's colors, and in Pi Roam's own without one", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	/** The color and background of the piece of the terminal's output that says `text`. */
	const drawn = async (text: string) => {
		const piece = `[...document.querySelectorAll("[data-terminal-screen] span")].find((e) => e.textContent.trim() === ${JSON.stringify(text)})`;
		await browser.wait(`${piece} !== undefined`);
		return String(
			await browser.evaluate(
				`(({ color, backgroundColor }) => color + " on " + backgroundColor)(getComputedStyle(${piece}))`,
			),
		);
	};
	const NONE = "rgba(0, 0, 0, 0)";
	try {
		const by = { kind: "person", person: page.as.person } as const;
		const session = await page.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const pi = await things.pi({}, ctx);
			const folder = ids.folder(ROOT);
			const project = await makeWorkspace(
				things,
				Project,
				{ workspace: pi, name: "Tide", input: { folder }, by },
				ctx,
			);
			const made = { workspace: project.workspace, name: "Colors", input: {}, by };
			return (await makeWorkspace(things, SessionWorkspace, made, ctx)).workspace;
		}, context);
		await page.open("/?modal=pi.chrome.me/themes");
		const colors = {
			"editor.background": "#101820",
			"terminal.background": "#101010",
			"terminal.foreground": "#e0e0d0",
			"terminal.ansiBlack": "#000000",
			"terminal.ansiRed": "#ff5060",
			"terminal.ansiBlue": "#7090ff",
			"terminal.ansiBrightGreen": "#a0ff70",
			"terminalCursor.foreground": "#ffcc00",
		};
		await paste(browser, JSON.stringify({ name: "Harbor", colors }));
		await addShown(browser, "Harbor");
		await page.open("/?modal=pi.chrome.me/preferences");
		await pick(browser, "Harbor");
		await browser.wait(`${CANVAS} === "rgb(16, 24, 32)"`);

		await page.open(`/at/w/${session}?app=pi.coding.app`);
		await browser.click("[data-coding-add]");
		await browser.wait(`document.querySelector('[role="menuitem"]') !== null`);
		await browser.evaluate(
			`[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent === "Terminals").click()`,
		);
		await press(browser, "New terminal");
		await browser.wait(`(document.querySelector("[data-terminal-screen]")?.innerText ?? "").trim() !== ""`);
		await browser.evaluate(`document.querySelector("[data-terminal-input]").focus()`);
		// Made of octal codes and a changing number, so the line typed is never taken for what it prints.
		const say = (code: string, text: string) => `\\033[${code}m${text}\\033[0m `;
		const text = [
			say("31", "red%d"),
			say("92", "green%d"),
			say("30", "black%d"),
			say("30;44", "both%d"),
			say("7;31", "turned%d"),
			say("44", "plain%d"),
			say("38;2;1;2;3", "exact%d"),
			say("31", "█"),
			say("34", "░"),
		].join("");
		await browser.call("Input.insertText", { text: `clear; printf '${text}\\n' 1 2 3 4 5 6 7` });
		await browser.enter();
		assert.equal(await drawn("red1"), `rgb(255, 80, 96) on ${NONE}`);
		assert.equal(await drawn("green2"), `rgb(160, 255, 112) on ${NONE}`);
		// Black on black can't be read: only behind other text is it black.
		assert.notEqual(await drawn("black3"), `rgb(0, 0, 0) on ${NONE}`);
		assert.equal(await drawn("both4"), "rgb(0, 0, 0) on rgb(112, 144, 255)");
		assert.equal(await drawn("turned5"), "rgb(16, 16, 16) on rgb(255, 80, 96)");
		assert.match(await drawn("plain6"), / on rgb\(112, 144, 255\)$/);
		assert.equal(await drawn("exact7"), `rgb(1, 2, 3) on ${NONE}`);
		const blocks = `[...document.querySelectorAll('[data-terminal-screen] span[style*="gradient"]')].map((e) => getComputedStyle(e).backgroundImage).join(" ")`;
		const images = String(await browser.evaluate(blocks));
		assert.ok(images.includes("rgb(255, 80, 96)"), images);
		assert.match(images, /color\(srgb 0\.439\d* 0\.564\d* 1 \/ 0\.25\)/);
		const screen = `getComputedStyle(document.querySelector("[data-terminal-screen]").parentElement)`;
		assert.equal(await browser.evaluate(`${screen}.color`), "rgb(224, 224, 208)");
		assert.equal(await browser.evaluate(`${screen}.backgroundColor`), "rgb(16, 16, 16)");
		assert.equal(
			await browser.evaluate(
				`getComputedStyle(document.querySelector("[data-terminal-screen] > [data-style]")).getPropertyValue("--cursor")`,
			),
			"#ffcc00",
		);
		await shot(browser, "terminal");

		// Light mode has no theme: each piece has the color Pi Roam wrote on it.
		await browser.colorScheme("light");
		await browser.wait(`${screen}.backgroundColor !== "rgb(16, 16, 16)"`);
		await browser.wait(
			`[...document.querySelectorAll("[data-terminal-screen] span")].some((e) => e.textContent.trim() === "red1" && getComputedStyle(e).color === e.style.color)`,
		);
		await shot(browser, "terminal-light");
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("lays the person's own colors over the theme, says what is wrong, and takes them away", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const part = "[data-color-overrides]";
	const type = async (text: string) => {
		await browser.click(`${part} textarea`);
		await browser.evaluate("document.activeElement.select()");
		await browser.call("Input.insertText", { text });
	};
	const says = (text: string) =>
		browser.wait(`document.querySelector("${part}").textContent.includes(${JSON.stringify(text)})`);
	try {
		await page.open("/?modal=pi.chrome.me/themes");
		const reef = {
			name: "Reef",
			type: "dark",
			colors: { "editor.background": "#282a36", "editor.foreground": "#eee" },
		};
		await paste(browser, JSON.stringify(reef));
		await addShown(browser, "Reef");
		await pick(browser, "Reef");
		await browser.wait(`${CANVAS} === "rgb(40, 42, 54)"`);
		await type('{\n\t"workbench.colorCustomizations": {\n\t\t"editor.background" "#102030"\n\t}\n}');
		await press(browser, "Save");
		await says("Line 3: Add a colon after the name.");
		await type(
			'{\n\t"workbench.colorCustomizations": {\n\t\t"editor.background": "#fff",\n\t\t// Mine\n\t\t"[REEF]": { "editor.background": "#102030" },\n\t\t"focusBorder": "red",\n\t},\n}',
		);
		await says("Line 6: “focusBorder” must be a color");
		await press(browser, "Save");
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);
		await shot(browser, "overrides");
		await browser.reload();
		assert.equal(await browser.evaluate(CANVAS), "rgb(16, 32, 48)");
		await browser.wait(`document.querySelector("${part} textarea")?.value.includes("// Mine")`);
		await press(browser, "Reset");
		await browser.wait(
			`document.querySelectorAll("button").length > 0 && document.body.textContent.includes("Remove your color overrides?")`,
		);
		await browser.evaluate(
			`[...document.querySelectorAll("button")].filter((e) => e.textContent === "Reset").at(-1).click()`,
		);
		await browser.wait(`${CANVAS} === "rgb(40, 42, 54)"`);
		await browser.wait(`document.querySelector("${part} textarea").value === ""`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

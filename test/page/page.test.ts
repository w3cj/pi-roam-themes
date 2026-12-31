// The whole page in a real browser: themes added, picked, kept over a reload and removed; found by links and browsing.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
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
import { asFromCatalog } from "./catalog.ts";
import { editorIn, pressKey, takeOffer, typeKeys, write } from "./json-field.ts";
import { crowded } from "./narrow.ts";
import { copyPlugin } from "./plugin-copy.ts";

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

const PLUGIN = copyPlugin(ROOT, join(mkdtempSync(join(tmpdir(), "cj-themes-")), "themes"));

/** Between the chat and the tab beside it. */
const DIVIDER = '[data-pane-divider][data-direction="row"]';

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
	await browser.click('input[placeholder^="Search themes"]');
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

/** Puts `text`, a link or a theme, in the field in place of what was there, and asks to see it. */
async function paste(browser: Browser, text: string) {
	await browser.click("[data-themes-field]");
	await browser.evaluate("document.activeElement.select()");
	await browser.call("Input.insertText", { text });
	await press(browser, "Find");
}

/** Installs the theme `name` from the sheet that shows it, and closes that. */
async function installShown(browser: Browser, name: string) {
	await browser.click(`button[aria-label="Install ${name}"]`);
	await focused(browser, `In use: ${name}`);
	await browser.click("[data-sheet-close]");
	await browser.wait(`document.querySelector("[data-sheet-frame]") === null`);
}

/** Opens the page of the settings that a row of the first one leads to, or goes back to that. */
async function openRow(browser: Browser, row: string) {
	await browser.click(`[data-themes-row="${row}"]`);
	await browser.wait(`document.querySelector('[data-themes-page="${row}"]') !== null`);
}
async function back(browser: Browser) {
	await browser.click("[data-themes-back]");
	await browser.wait(`document.querySelector('[data-themes-page="start"]') !== null`);
}

/** The row of an installed theme. */
const choice = (name: string) => `document.querySelector('[data-choice="${name}"]')`;

/** Does `act` of the "⋯" menu of the theme `name`. */
async function choose(browser: Browser, name: string, act: string) {
	await browser.wait(`${choice(name)} !== null`);
	await browser.evaluate(`${choice(name)}.querySelector("button").click()`);
	const item = `[...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent === "${act}")`;
	await browser.wait(`${item} !== undefined`);
	await browser.evaluate(`${item}.click()`);
}

it("picks, adds, keeps and removes themes", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	try {
		await page.open("/?modal=pi.chrome.me/preferences");
		await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);
		const own = await browser.evaluate(CANVAS);
		// The first page says what is in use, and asks no site for anything.
		await page.open("/?modal=pi.chrome.me/themes");
		await browser.wait(
			`document.querySelector('[data-themes-row="dark"]')?.textContent === "Dark themePi Roam Default"`,
		);
		assert.deepEqual(SITES.asked, []);
		await openRow(browser, "add");
		await browser.wait(`document.activeElement?.matches("[data-themes-field]") === true`);
		// JSON on the clipboard has lines and comments, which a field of one line would run together: it goes to the tab for it.
		const night = '{\n// Mine\n"name": "Night", "colors": { "editor.background": "#000000" } }';
		await browser.evaluate(`(() => {
			const data = new DataTransfer();
			data.setData("text", ${JSON.stringify(night)});
			const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
			document.activeElement.dispatchEvent(event);
		})()`);
		await browser.wait(`document.querySelector("[data-themes-show]:not(:disabled)") !== null`);
		await press(browser, "Preview");
		await installShown(browser, "Night");
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);
		await back(browser);
		// The focus is on the row it came from.
		await browser.wait(`document.activeElement?.dataset.themesRow === "add"`);
		await browser.wait(`document.querySelector('[data-themes-row="dark"]').textContent === "Dark themeNight"`);
		await page.open("/?modal=pi.chrome.me/preferences");
		await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);
		await shot(browser, "preferences");

		// The first paint after a reload has the theme: the head script put it on before any plugin ran.
		await browser.reload();
		assert.equal(await browser.evaluate(`${CANVAS}`), "rgb(0, 0, 0)");
		await browser.wait(`document.querySelector('${DARK_ROW}') !== null`);

		// Preferences pick from the same themes.
		await pick(browser, "Pi Roam Default");
		await browser.wait(`${CANVAS} === ${JSON.stringify(own)}`);
		await pick(browser, "Night");
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);

		// The mode can be changed there too: it is Pi Roam's own setting.
		await page.open("/?modal=pi.chrome.me/themes");
		const mode = (name: string) =>
			`[...document.querySelectorAll("[data-themes-mode] button")].find((e) => e.textContent === "${name}")`;
		await browser.wait(`${mode("Light")}?.matches(":not(:disabled)") === true`);
		await browser.evaluate(`${mode("Light")}.click()`);
		await browser.wait(`document.documentElement.dataset.colorScheme === "light" && ${CANVAS} !== "rgb(0, 0, 0)"`);
		await shot(browser, "mode");
		await browser.evaluate(`${mode("System")}.click()`);
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);

		// Light mode has a pick of its own.
		await browser.colorScheme("light");
		await browser.wait(`${CANVAS} !== "rgb(0, 0, 0)"`);
		await browser.colorScheme("dark");
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);

		await page.open("/?modal=pi.chrome.me/themes/add");
		await paste(browser, `{ "colors": {} }`);
		await browser.wait(
			`document.querySelector("[data-error-line]")?.textContent.includes("isn't a VS Code") === true`,
		);
		await paste(browser, `{ "name": "Deep Sea", "colors": { "editor.background": "#102030" } }`);
		await installShown(browser, "Deep Sea");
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
		await installShown(browser, "sea-0");
		await paste(browser, "https://github.com/a/seas");
		await press(browser, "Install all");
		// All at once put none to use.
		await browser.wait(`document.querySelector('button[aria-label="Use: sea-47"]') !== null`);
		await browser.click("[data-sheet-close]");
		await browser.wait(`document.querySelector("[data-sheet-frame]") === null`);
		await back(browser);
		await openRow(browser, "dark");
		// A long list shows its first few and the one in use.
		await browser.wait(`document.querySelectorAll("[data-choice]").length === 6`);
		await press(browser, "Show all 51");
		await browser.wait(`document.querySelectorAll("[data-choice]").length === 51`);
		await browser.wait(`document.activeElement === ${choice("sea-0")}.querySelector("input")`);
		// The arrow keys put the next one to use.
		await key(browser, "ArrowUp");
		await browser.wait(`${choice("Deep Sea")}.dataset.current === ""`);
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);
		await browser.evaluate(`${choice("sea-47")}.querySelector("label").click()`);
		await browser.wait(`${CANVAS} === "rgb(32, 48, 64)"`);
		assert.ok(Number(await browser.evaluate("window.schemes")) > 0, "terminals are told to read the colors again");
		await browser.evaluate(`${choice("Deep Sea")}.querySelector("label").click()`);
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);

		// One gone, or moved to the other mode, while in use: Default again. The other mode's pick stays.
		await choose(browser, "Deep Sea", "Remove");
		// It was pasted, so it can't be installed again.
		await press(browser, "Remove");
		await browser.wait(`${CANVAS} === ${JSON.stringify(own)}`);
		await browser.wait(`document.activeElement === ${choice("Pi Roam Default")}.querySelector("input")`);
		await browser.evaluate(`${choice("Night")}.querySelector("label").click()`);
		await browser.wait(`${CANVAS} === "rgb(0, 0, 0)"`);
		await choose(browser, "Night", "Move to light themes");
		await browser.wait(`${CANVAS} === ${JSON.stringify(own)}`);
		await back(browser);
		await openRow(browser, "light");
		await browser.wait(`${choice("Night")} !== null && ${choice("Pi Roam Default")}.dataset.current === ""`);
		await browser.wait(`document.body.textContent.includes("You're in dark mode now")`);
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
	const before = SITES.asked.length;
	const asked = (part: string) => SITES.asked.slice(before).filter((url) => url.includes(part)).length;
	try {
		await page.open("/?modal=pi.chrome.me/themes/dark");
		await browser.wait(`${card("a.tide")} !== null`);
		await browser.wait(`${card("a.tide")}.querySelector("img")?.naturalWidth > 0`);
		await shot(browser, "browse");

		// The next page comes after the first, and a search replaces both.
		await press(browser, "Show more");
		await browser.wait(`${card("a.foam")} !== null && ${card("a.tide")} !== null`);
		await searchFor(browser, "tide");
		await browser.wait(`${card("a.foam")} === null && ${card("a.tide")} !== null`);
		assert.equal(asked("vscodethemes.com/?index"), 3);

		// One theme: installed and in use at once, as the button it was pressed with says.
		await searchFor(browser, "reef");
		await browser.click(`button[aria-label="Install Reef"]`);
		await focused(browser, "In use: Reef");
		await browser.wait(`${CANVAS} === "rgb(51, 68, 85)"`);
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

		// One after another, without leaving: a light one, while the page is dark.
		await browser.click(`button[aria-label="Install Low Tide"]`);
		await focused(browser, "Used in light mode: Low Tide");
		await shown("low-tide");
		await browser.click(`button[aria-label="Install High Tide"]`);
		await focused(browser, "In use: High Tide");
		await browser.wait(`${CANVAS} === "rgb(17, 34, 51)"`);
		await press(browser, "Install all");
		await browser.wait(`document.querySelector('button[aria-label="Use: MID-TIDE"]') !== null`);
		await key(browser, "Escape");
		await browser.wait(`document.activeElement?.ariaLabel === "Install a.tide"`);
		assert.equal(await browser.evaluate(`${card("a.tide")} !== null`), true);

		// The site away: said, with the way that still works.
		await searchFor(browser, "storm");
		await browser.wait(
			`document.querySelector("[data-error-line]")?.textContent.includes("from a link, file or JSON") === true`,
		);
		assert.equal(await browser.evaluate(`${choice("High Tide")}.dataset.current`), "");
		await back(browser);

		// Coming back asks the site for nothing it has answered.
		const known = asked("vscodethemes.com");
		await openRow(browser, "dark");
		await browser.wait(`${card("a.tide")}?.querySelector("img")?.naturalWidth > 0`);
		assert.equal(asked("vscodethemes.com"), known);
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
	const inUse = async () => {
		await back(browser);
		const now = await browser.evaluate(`document.querySelector('[data-themes-row="dark"]').textContent`);
		await openRow(browser, "add");
		return now;
	};
	const close = async () => {
		await key(browser, "Escape");
		await browser.wait(`document.querySelector("[data-sheet-frame]") === null`);
	};
	try {
		await page.open("/?modal=pi.chrome.me/themes/add");
		// A link that leads nowhere is said beside the field, which keeps it.
		await paste(browser, "https://example.com/a.tide");
		await browser.wait(`document.querySelector("[data-error-line]")?.textContent.includes("isn't a link") === true`);
		assert.equal(
			await browser.evaluate(`document.querySelector("[data-themes-field]").value`),
			"https://example.com/a.tide",
		);

		// Several themes: the first shown, its picture following the rows.
		await paste(browser, "https://marketplace.visualstudio.com/items?itemName=a.tide");
		await pictured("high-tide");
		await browser.wait(`document.activeElement === ${row("High Tide")}`);
		assert.equal(await browser.evaluate(`document.body.textContent.includes("Left out: No Tide.")`), true);
		await browser.settled("[data-theme-show]");
		await shot(browser, "link");
		await key(browser, "ArrowDown");
		await pictured("low-tide");
		await close();
		await browser.wait(`document.activeElement?.textContent === "Find"`);

		// A link that names a theme starts at it.
		await paste(browser, "https://vscodethemes.com/e/a.tide/mid-tide");
		await pictured("mid-tide");
		await browser.wait(`document.activeElement === ${row("MID-TIDE")}`);
		await browser.click(`button[aria-label="Install MID-TIDE"]`);
		await focused(browser, "In use: MID-TIDE");
		await browser.wait(`${CANVAS} === "rgb(34, 51, 68)"`);
		await close();
		// What was added from is done with.
		await browser.wait(`document.querySelector("[data-themes-field]").value === ""`);
		assert.equal(await inUse(), "Dark themeMID-TIDE");

		// One theme, of an extension the site doesn't know: a drawn sample, and one button.
		await paste(browser, "https://github.com/a/tide/tree/HEAD/reef");
		await focused(browser, "Install Reef");
		assert.equal(await browser.evaluate(`${large}.querySelector("[data-theme-sample]") !== null`), true);
		assert.equal(await browser.evaluate(`${large}.textContent.includes("reef by a")`), true);
		await browser.click(`button[aria-label="Install Reef"]`);
		await focused(browser, "In use: Reef");
		await close();
		assert.equal(await inUse(), "Dark themeReef");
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
		await browser.click(`button[aria-label="Install MID-TIDE"]`);
		await focused(browser, "In use: MID-TIDE");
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
		await page.open("/?modal=pi.chrome.me/themes/add");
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
		await installShown(browser, "Harbor");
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
	const editor = editorIn(part);
	const type = (text: string) => write(browser, part, text);
	const says = (text: string) =>
		browser.wait(`document.querySelector("${part}").textContent.includes(${JSON.stringify(text)})`);
	try {
		await page.open("/?modal=pi.chrome.me/themes/add");
		const reef = {
			name: "Reef",
			type: "dark",
			colors: { "editor.background": "#282a36", "editor.foreground": "#eee" },
		};
		// In its own tab, where all of it can be seen.
		await press(browser, "Paste JSON");
		await write(browser, "[data-themes-add]", `// Mine\n${JSON.stringify(reef)}`);
		await press(browser, "Preview");
		await installShown(browser, "Reef");
		await browser.wait(`${CANVAS} === "rgb(40, 42, 54)"`);
		await asFromCatalog(page);
		await back(browser);
		await openRow(browser, "colors");
		await browser.wait(`document.body.textContent.includes("Only the colors you change are saved.")`);
		await type('{\n\t"workbench.colorCustomizations": {\n\t\t"editor.background" "#102030"\n\t}\n}');
		await press(browser, "Save");
		await says("Line 3: Add a colon after the name.");
		await type(
			'{\n\t"workbench.colorCustomizations": {\n\t\t"editor.background": "#fff",\n\t\t// Mine\n\t\t"[REEF]": { "editor.background": "#102030" },\n\t\t"focusBorder": "red",\n\t},\n}',
		);
		await says("Line 6: “focusBorder” must be a color");
		await press(browser, "Save");
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);
		// The text stays as it was, and is filled in when it is opened again.
		assert.equal(await browser.evaluate(`${editor.text}.includes("errorForeground")`), false);
		await shot(browser, "overrides");
		await browser.reload();
		assert.equal(await browser.evaluate(CANVAS), "rgb(16, 32, 48)");
		await browser.wait(`${editor.text}.includes("// Mine") && ${editor.text}.includes("errorForeground")`);

		// Shared as a text, and installed from it beside the theme it came from.
		await press(browser, "Share theme");
		const shared = `document.querySelector("[data-themes-share]")?.textContent`;
		await browser.wait(`${shared}?.includes("// Pi Roam theme: Reef") && ${shared}.includes("#102030")`);
		await browser.evaluate(
			`navigator.clipboard.writeText = async (text) => { if (window.copied !== undefined) throw new Error("no"); window.copied = text; }`,
		);
		await press(browser, "Copy");
		await browser.wait(`document.querySelector("[data-themes-copy]").textContent === "Copied"`);
		const text = String(await browser.evaluate(`window.copied`));
		await press(browser, "Copied");
		await browser.wait(`${shared}.includes("didn't allow copying")`);
		await back(browser);
		await browser.wait(`document.querySelector('[data-themes-row="share"]') !== null`);
		await openRow(browser, "add");
		await press(browser, "Paste JSON");
		await write(browser, "[data-themes-add]", text);
		await press(browser, "Preview");
		await browser.wait(`document.querySelector("[data-theme-name]")?.value === "Reef (edited)"`);
		await browser.evaluate(`document.querySelector("[data-theme-name]").focus()`);
		await browser.evaluate(`document.querySelector("[data-theme-name]").select()`);
		await browser.call("Input.insertText", { text: "Night Reef" });
		await installShown(browser, "Night Reef");
		// The person's own colors for every theme are over this one too.
		await browser.wait(`${CANVAS} === "rgb(255, 255, 255)"`);
		await back(browser);
		await openRow(browser, "dark");
		await browser.wait(`${choice("Reef")} !== null`);
		await browser.evaluate(`document.querySelector('[data-choice="Reef"] input').click()`);
		await browser.wait(`document.querySelector('[data-choice="Reef"]').dataset.current === ""`);
		await back(browser);
		await openRow(browser, "colors");

		await press(browser, "Reset");
		await browser.wait(
			`document.querySelectorAll("button").length > 0 && document.body.textContent.includes("color change")`,
		);
		await browser.evaluate(
			`[...document.querySelectorAll("button")].filter((e) => e.textContent === "Reset").at(-1).click()`,
		);
		await browser.wait(`${CANVAS} === "rgb(40, 42, 54)"`);
		await browser.wait(`!${editor.text}.includes("// Mine") && ${editor.text}.includes('"[Reef]"')`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("offers colors and themes while typing, and changes a color with the picker", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const editor = editorIn("[data-color-overrides]");
	const offers = async (what: string) => browser.wait(`${editor.offers}.includes(${JSON.stringify(what)})`);
	const reads = async (text: string) => browser.wait(`${editor.text} === ${JSON.stringify(text)}`);
	try {
		await page.open("/?modal=pi.chrome.me/themes/add");
		const reef = {
			name: "Reef",
			type: "dark",
			colors: { "editor.background": "#282a36", "editor.foreground": "#eee" },
		};
		await paste(browser, JSON.stringify(reef));
		await installShown(browser, "Reef");
		await browser.wait(`${CANVAS} === "rgb(40, 42, 54)"`);
		await asFromCatalog(page);
		await back(browser);
		await openRow(browser, "colors");
		await browser.wait(`document.body.textContent.includes("Only the colors you change are saved.")`);
		// The theme's colors are there. One changed is marked and saved, and the page doesn't scroll for the rest.
		await browser.wait(`${editor.text}.includes('"[Reef]"')`);
		const own = `[...${editor.root}.querySelectorAll(".cm-own")].map((line) => line.textContent.trim()).join()`;
		assert.equal(await browser.evaluate(own), "");
		const pick = async (color: string) =>
			browser.evaluate(
				`((input) => { input.value = "${color}"; input.dispatchEvent(new Event("change")); })(${editor.root}.querySelector(".cm-swatch input"))`,
			);
		await pick("#102030");
		await browser.wait(`${own} === '"editor.background": "#102030",'`);
		await press(browser, "Save");
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);
		assert.equal(await browser.evaluate(own), '"editor.background": "#102030",');
		const save = `[...document.querySelectorAll("[data-color-overrides] button")].find((e) => e.textContent === "Save").getBoundingClientRect()`;
		assert.ok(await browser.evaluate(`${save}.bottom <= innerHeight && ${save}.top > innerHeight / 2`));

		// In little room a color goes on the next row as a whole, with its square, further in than its name.
		await browser.evaluate(`document.querySelector("[data-color-overrides]").style.inlineSize = "16rem"`);
		await browser.wait(`(() => {
			const line = [...${editor.root}.querySelectorAll(".cm-line")].find((e) => e.textContent.includes('"editor.background"'));
			const [name, square, color] = [".cm-name", ".cm-swatch", ".cm-string"].map((each) => line.querySelector(each).getClientRects());
			return color.length === 1 && square[0].top > name[0].bottom && color[0].left > square[0].left && square[0].left > name[0].left && square[0].bottom > color[0].top;
		})()`);
		await browser.evaluate(`document.querySelector("[data-color-overrides]").style.inlineSize = ""`);

		// The brace is closed, and the line under it stands in.
		await write(browser, "[data-color-overrides]", " ");
		await pressKey(browser, "Backspace", 8);
		await reads("");
		await typeKeys(browser, "{");
		await browser.enter();
		await reads("{\n\t\n}");
		await typeKeys(browser, '"');
		await offers("workbench.colorCustomizations");
		// Escape closes the list, and not the dialog too.
		await browser.escape();
		await browser.wait(`${editor.offers}.length === 0`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-color-overrides]") === null`), false);
		await typeKeys(browser, "wor");
		await offers("workbench.colorCustomizations");
		await takeOffer(browser);
		// Both the colors and the theme, for the names there.
		await offers("[Reef]");
		await typeKeys(browser, '"editor.ba');
		await offers("editor.background");
		await browser.wait(`${editor.root}.querySelector(".cm-completionInfo")?.textContent.includes("The page")`);
		await takeOffer(browser);
		await offers("#282a36");
		await takeOffer(browser);
		const text = (color: string) =>
			`{\n\t"workbench.colorCustomizations": {\n\t\t"editor.background": "${color}",\n\t},\n}`;
		await reads(text("#282a36"));

		await pick("#102030");
		await reads(text("#102030"));
		await browser.evaluate(`${editor.content}.focus()`);
		await pressKey(browser, "z", 90, { modifiers: process.platform === "darwin" ? 4 : 2 });
		await reads(text("#282a36"));

		await write(browser, "[data-color-overrides]", "{}");
		// Tab indents, and leaves after Control+M.
		await pressKey(browser, "Tab", 9);
		await reads("\t{}");
		await pressKey(browser, "m", 77, { modifiers: 2 });
		await pressKey(browser, "Tab", 9);
		assert.equal(await browser.evaluate(`document.activeElement.hasAttribute("data-json-editor")`), false);

		// A mistake is underlined.
		await write(browser, "[data-color-overrides]", '{ "workbench.colorCustomizations": { "foregroun": "#fff" } }');
		await browser.wait(`${editor.root}.querySelector(".cm-lintRange")?.textContent === '"foregroun"'`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("opens beside the chat, as wide as the tab", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const beside = `document.querySelector("[data-themes-beside]")`;
	try {
		await page.open("/?modal=pi.chrome.me/themes");
		await browser.wait(`${beside}?.textContent.includes("Open a session first")`);
		const by = { kind: "person", person: page.as.person } as const;
		const session = await page.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const pi = await things.pi({}, ctx);
			const input = { folder: ids.folder(ROOT) };
			const { workspace } = await makeWorkspace(things, Project, { workspace: pi, name: "Tide", input, by }, ctx);
			return (await makeWorkspace(things, SessionWorkspace, { workspace, name: "Try", input: {}, by }, ctx))
				.workspace;
		}, context);
		await page.open(`/at/w/${session}?app=pi.coding.app&modal=pi.chrome.me/themes`);
		await browser.wait(`${beside}?.textContent.includes("See your changes")`);
		await browser.evaluate(`${beside}.click()`);
		await browser.wait(`document.querySelector('[role="dialog"]') === null`);
		await browser.wait(`document.querySelector('[data-themes-pane] [data-themes-row="dark"]') !== null`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-themes-pane] [data-themes-beside]")`), null);
		const here = "[data-themes-pane]";
		for (const width of [420, 220]) {
			await browser.drag(DIVIDER, DESKTOP.width - width, 450);
			await browser.wait(`document.querySelector("${here}").clientWidth < ${width}`);
			assert.deepEqual(await browser.evaluate(crowded(here)), [], `start at ${width}`);
			for (const row of ["dark", "light", "file-icons", "interface-icons", "add", "create", "colors"]) {
				await openRow(browser, row);
				if (row === "dark") await browser.wait(`document.querySelector("[data-theme-card]") !== null`);
				assert.deepEqual(await browser.evaluate(crowded(here)), [], `${row} at ${width}`);
				await back(browser);
			}
		}
		await openRow(browser, "interface-icons");
		// The page is a part of the tab's address.
		await browser.reload();
		await browser.wait(`document.querySelector('[data-themes-pane] [data-themes-page="interface-icons"]') !== null`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

it("opens from the command palette", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP }, context);
	const { browser } = page;
	try {
		for (const [name, view] of [
			["Open Themes settings", "start"],
			["Edit current theme", "colors"],
		] as const) {
			await page.open("/?app=pi.coding.app");
			await browser.wait(`document.querySelector("[data-command-menu-button]") !== null`);
			await browser.evaluate(`document.querySelector("[data-command-menu-button]").click()`);
			await browser.wait(`document.querySelector('[role="combobox"]') !== null`);
			await browser.evaluate(`document.querySelector('[role="combobox"]').focus()`);
			await browser.call("Input.insertText", { text: "theme" });
			const item = `document.querySelector('[data-command-row="${name}"]')`;
			await browser.wait(`${item} !== null`);
			await browser.evaluate(`${item}.click()`);
			await browser.wait(`document.querySelector('[data-themes-page="${view}"]') !== null`);
		}
		assert.deepEqual(browser.errors, []);
	} finally {
		await page.close(context);
	}
});

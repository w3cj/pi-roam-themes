// The whole page in a real browser: a theme picked, added, kept over a reload, and taken away with a remove.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { type Browser, DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { fakeFetch, listed, repo, siteAnswer, siteExtension, siteSearch, theme } from "../install/fake-fetch.ts";

const PICTURE = `<svg viewBox="0 0 460 331" xmlns="http://www.w3.org/2000/svg"><rect width="460" height="331" fill="#112233"/></svg>`;

/** The sites links lead to, for the server: it runs in this process. Its other requests go where they went. */
const SITES = fakeFetch({
	...listed("https://github.com/a/tide"),
	[siteSearch("", "installs", 1)]: siteAnswer(
		[siteExtension("a.tide", ["High Tide", "Low Tide"]), siteExtension("a.reef", ["Reef"])],
		40,
	),
	[siteSearch("", "installs", 2)]: siteAnswer([siteExtension("a.foam", ["Foam"])], 40),
	[siteSearch("tide", "installs", 1)]: siteAnswer([siteExtension("a.tide", ["High Tide", "Low Tide"])]),
	[siteSearch("storm", "installs", 1)]: 500,
	"https://images.vscodethemes.com/a.tide/high-tide.svg": PICTURE,
	"https://images.vscodethemes.com/a.tide/low-tide.svg": PICTURE,
	"https://images.vscodethemes.com/a.reef/reef.svg": PICTURE,
	...repo("a/tide", {
		"package.json": {
			publisher: "a",
			name: "tide",
			contributes: {
				themes: [
					{ label: "High Tide", uiTheme: "vs-dark", path: "high.json" },
					{ label: "Low Tide", uiTheme: "vs", path: "low.json" },
					{ label: "No Tide", uiTheme: "vs", path: "none.json" },
				],
			},
		},
		"high.json": theme("#112233"),
		"low.json": theme("#ddeeff"),
	}),
});
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
	typeof input === "string" &&
	/^https:\/\/(marketplace\.visualstudio|raw\.githubusercontent|(images\.)?vscodethemes)\.com\//.test(input)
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

/** Pastes `text`, a link or a theme, and adds it. */
async function paste(browser: Browser, text: string) {
	await browser.wait(`document.querySelector('textarea[aria-label="Link or theme JSON"]') !== null`);
	await browser.type('textarea[aria-label="Link or theme JSON"]', text);
	await press(browser, "Add theme");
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
		await browser.wait(
			`[...document.querySelectorAll("output")].some((e) => e.textContent.includes("Added “Deep Sea”"))`,
		);
		await pick(browser, "Deep Sea");
		await browser.wait(`${CANVAS} === "rgb(16, 32, 48)"`);
		await shot(browser, "themes");

		// A link: its themes are listed, and added one at a time or together.
		await paste(browser, "https://marketplace.visualstudio.com/items?itemName=a.tide");
		await browser.wait(`document.querySelector('button[aria-label="Add Low Tide"]:enabled') !== null`);
		assert.equal(await browser.evaluate(`document.body.textContent.includes("Left out: No Tide.")`), true);
		await shot(browser, "link");
		await browser.click(`button[aria-label="Add Low Tide"]`);
		await browser.wait(`document.querySelector('button[aria-label="Remove Low Tide"]:enabled') !== null`);
		await press(browser, "Add all");
		await browser.wait(`document.querySelector('button[aria-label="Remove High Tide"]:enabled') !== null`);
		await browser.wait(`document.querySelector('button[aria-label="Add Low Tide"]') === null`);
		for (const name of ["High Tide", "Low Tide"]) {
			await browser.click(`button[aria-label="Remove ${name}"]`);
			await browser.wait(`document.querySelector('button[aria-label="Remove ${name}"]') === null`);
			await browser.wait(`document.querySelector('button[aria-label="Remove Deep Sea"]:enabled') !== null`);
		}

		// A file names its theme where the theme doesn't, and a whole library is kept.
		await browser.evaluate(`window.schemes = 0; new MutationObserver(() => { window.schemes += 1; })
			.observe(document.documentElement, { attributeFilter: ["data-color-scheme"] })`);
		for (let number = 2; number <= 49; number += 1) {
			await browser.evaluate(`(() => {
				const input = document.querySelector('input[type="file"]');
				const files = new DataTransfer();
				files.items.add(new File(['{ "colors": { "editor.background": "#203040" } }'], "sea-${number}-color-theme.json"));
				input.files = files.files;
				input.dispatchEvent(new Event("change", { bubbles: true }));
			})()`);
			await browser.wait(`document.querySelector('button[aria-label="Remove sea-${number}"]:enabled') !== null`);
		}
		await pick(browser, "sea-49");
		await browser.wait(`${CANVAS} === "rgb(32, 48, 64)"`);
		assert.ok(Number(await browser.evaluate("window.schemes")) > 0, "terminals are told to read the colours again");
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
		await browser.type('input[placeholder^="Search names"]', "tide");
		await browser.wait(`${card("a.foam")} === null && ${card("a.tide")} !== null`);
		assert.equal(asked("vscodethemes.com/?index"), 3);

		// Another of its themes, installed and put to use: a light one, while the page is dark.
		await browser.click(`button[aria-label="Low Tide"]`);
		await browser.click(`button[aria-label="Install Low Tide"]`);
		await press(browser, "Use when light");
		await browser.wait(`${card("a.tide")}.textContent.includes("In use when light")`);
		await browser.click(`button[aria-label="High Tide"]`);
		await browser.click(`button[aria-label="Install High Tide"]`);
		await press(browser, "Use now");
		await browser.wait(`${CANVAS} === "rgb(17, 34, 51)"`);

		// The site away: said, with the way that still works.
		await browser.type('input[placeholder^="Search names"]', "storm");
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

// Making a theme in the settings and changing it: from the form to the editor, whose Save changes the theme itself, and to its
// removal, which asks first. A full page, as it goes through four pages of the settings.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { Library } from "../../src/library/library.ts";
import { Overrides } from "../../src/overrides/contract.ts";
import type { ThemeEntry } from "../../src/palette.ts";
import { editorIn, write } from "./json-field.ts";
import { copyPlugin } from "./plugin-copy.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
mkdirSync(join(ROOT, ".scratch"), { recursive: true });
const COPY = mkdtempSync(join(ROOT, ".scratch/page-test-"));
const PLUGIN = copyPlugin(ROOT, join(COPY, "themes"));
after(() => rmSync(COPY, { recursive: true, force: true }));

const EDITOR = "[data-color-overrides]";

it("makes a theme, changes it itself, and asks before it removes it", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "light" }, context);
	const { browser } = page;
	const ground = (color: string) => browser.wait(`getComputedStyle(document.body).backgroundColor === "${color}"`);
	const saved = async (key: string) =>
		page.server.host.root(async (ctx) => (await ctx.get(MyPreferences, { key })).current.value.value, context, {
			principal: page.as,
		});
	const pick = async (words: string) => {
		const item = `[...document.querySelectorAll('[role^="menuitem"]')].find((e) => e.textContent.includes("${words}"))`;
		await browser.wait(`${item} !== undefined`);
		await browser.evaluate(`${item}.click()`);
	};
	try {
		await page.open("/?modal=pi.chrome.me/themes");
		await browser.wait(`document.querySelector('[data-themes-row="create"]') !== null`);
		await browser.click('[data-themes-row="create"]');
		await browser.wait(`document.querySelector("[data-themes-field]")?.placeholder === "My theme"`);
		await browser.click("[data-themes-from]");
		await pick("Dark");
		await browser.wait(
			`document.querySelector("[data-themes-create]").textContent.includes("switches to dark mode")`,
		);
		await browser.click("[data-themes-create] button[data-hierarchy=primary]");
		// In use, in its own mode, with its colors to change.
		await ground("rgb(27, 27, 27)");
		await browser.wait(`${editorIn(EDITOR).text}?.includes('"[My theme]"')`);

		await write(
			browser,
			EDITOR,
			`{ "workbench.colorCustomizations": { "[My theme]": { "editor.background": "#202840" } } }`,
		);
		const button = (words: string) =>
			`[...document.querySelectorAll('${EDITOR} button')].find((e) => e.textContent === "${words}")`;
		await browser.wait(`!${button("Save")}.disabled && ${button("Save")}.getAttribute("aria-disabled") !== "true"`);
		await browser.evaluate(`${button("Save")}.click()`);
		await ground("rgb(32, 40, 64)");
		await browser.wait(`document.querySelector('${EDITOR} output').textContent === "Saved"`);
		assert.equal(
			await browser.evaluate(`${button("Reset")} === undefined && ${button("Discard changes")} === undefined`),
			true,
		);
		const [theme] = (await saved(Library.name)) as ThemeEntry[];
		assert.deepEqual([theme?.name, theme?.mode, theme?.palette.background], ["My theme", "dark", "#202840"]);
		assert.equal(await saved(Overrides.name), "");

		await page.open("/?modal=pi.chrome.me/themes/dark");
		const more = `document.querySelector('[data-choice="My theme"] button')`;
		await browser.wait(`${more} != null`);
		await browser.evaluate(`${more}.click()`);
		await pick("Remove");
		const sure = `[...document.querySelectorAll('[role="dialog"] button, [role="alertdialog"] button')].findLast((e) => e.textContent === "Remove")`;
		await browser.wait(`document.body.textContent.includes("Remove My theme?") && ${sure} !== undefined`);
		assert.equal(((await saved(Library.name)) as ThemeEntry[]).length, 1);
		await browser.evaluate(`${sure}.click()`);
		await browser.wait(`document.querySelector('[data-choice="My theme"]') === null`);
		await browser.wait(`getComputedStyle(document.body).backgroundColor !== "rgb(32, 40, 64)"`);
		assert.deepEqual(await saved(Library.name), []);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

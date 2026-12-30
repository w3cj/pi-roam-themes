// Interface icons in a real browser: VS Code's own and a set added from a link in place of Pi Roam's, there from the
// first paint after a reload, given back, and drawn the way for Safari too. A full page, as they are laid over it all.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { STARTS } from "../../src/interface-icons/drawings.ts";
import { fakeFetch, listed, packageOf } from "../install/fake-fetch.ts";
import { fakeZip } from "../install/fake-zip.ts";
import { fakeFont, square } from "../interface-icons/fake-font.ts";

const SITES = fakeFetch({
	...listed(),
	[packageOf("a", "lines")]: fakeZip({
		"extension/package.json": {
			publisher: "a",
			name: "lines",
			contributes: {
				iconThemes: [{ id: "files", label: "Line Files", path: "files.json" }],
				productIconThemes: [{ id: "lines", label: "Lines", path: "lines.json" }],
			},
		},
		"extension/files.json": { iconDefinitions: { ts: { iconPath: "ts.svg" } }, fileExtensions: { ts: "ts" } },
		"extension/ts.svg": `<svg xmlns="http://www.w3.org/2000/svg"/>`,
		"extension/lines.json": {
			fonts: [{ id: "f", src: [{ path: "f.woff" }] }],
			iconDefinitions: { "settings-gear": { fontCharacter: "a" } },
		},
		"extension/f.woff": fakeFont({ a: [square(0, 0, 100)] }, { woff: true }),
	}),
});
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
	typeof input === "string" && input.startsWith("https://marketplace.")
		? SITES.fetch(input, init ?? {})
		: realFetch(input, init);

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OWN = mkdtempSync(join(tmpdir(), "cj-themes-interface-"));
// A copy without `node_modules`: Pi Roam refuses to build a plugin whose folder holds the Pi Roam it runs in.
const PLUGIN = join(OWN, "themes");
mkdirSync(PLUGIN);
for (const name of ["src", "plugin.json", "README.md", "package.json"])
	cpSync(join(ROOT, name), join(PLUGIN, name), { recursive: true });

after(() => {
	globalThis.fetch = realFetch;
	rmSync(OWN, { recursive: true, force: true });
});

/** Around the box of 960 that the set's one drawing fills. */
const SQUARE = 3840;

it("draws VS Code's icons or a set's in place of Pi Roam's, until Default is picked", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const path = (icon: string) => `document.querySelector(${JSON.stringify(`svg > path[d^="${STARTS[icon]![0]}"]`)})`;
	/** How long the line is that an icon is drawn with. */
	const line = async (icon: string) => {
		await browser.wait(`${path(icon)} !== null`);
		return Number(await browser.evaluate(`${path(icon)}.getTotalLength()`));
	};
	const press = async (selector: string) => {
		await browser.wait(`document.querySelector(${JSON.stringify(selector)}) !== null`);
		await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
	};
	const row = `[data-preference-choice="cj.themes.interface-icons"]`;
	const pick = async (name: string) => {
		await browser.wait(`document.querySelector('${row}') !== null`);
		await browser.click(`${row} button, button${row}`);
		const option = `[...document.querySelectorAll('[role^="menuitem"],[role="option"]')].find((e) => e.textContent.includes("${name}"))`;
		await browser.wait(`${option} !== undefined`);
		await browser.evaluate(`${option}.click()`);
	};
	try {
		await page.open("/?modal=pi.chrome.me/themes");
		const own = [await line("settings"), await line("close")] as const;
		await pick("Codicons");
		await browser.wait(`${path("close")}.getTotalLength() !== ${own[1]}`);
		const codicon = await line("close");

		// Installed, it is in use at once; what it lacks is VS Code's.
		await browser.click('textarea[aria-label="Link or theme JSON"]');
		await browser.call("Input.insertText", {
			text: "https://marketplace.visualstudio.com/items?itemName=a.lines",
		});
		await browser.evaluate(
			`[...document.querySelectorAll("button")].find((e) => e.textContent === "Preview").click()`,
		);
		await press('button[aria-label="Install: Lines"]');
		await browser.wait(`document.querySelector('button[aria-label="In use: Lines"]') !== null`);
		await browser.wait(`${path("settings")}.getTotalLength() === ${SQUARE}`);
		assert.equal(await line("close"), codicon);
		await press('button[aria-label="Install: Line Files"]');
		await browser.wait(`document.querySelector('button[aria-label="In use: Line Files"]') !== null`);

		await browser.wait(`localStorage.getItem("cj.themes.interface-icons")?.includes("settings-gear") === true`);
		await browser.reload();
		assert.equal(await line("settings"), SQUARE);

		// Safari takes the property and draws nothing with it: there an icon is a mask, but not below a file's own.
		await browser.call("Page.addScriptToEvaluateOnNewDocument", {
			source: "SVGGeometryElement.prototype.getTotalLength = () => 0",
		});
		await browser.reload();
		await browser.wait(`${path("settings")} !== null`);
		const look = (element: string) =>
			`(({ maskImage, backgroundImage, fill }) => [maskImage !== "none", backgroundImage !== "none", fill])(getComputedStyle(${element}))`;
		assert.deepEqual(await browser.evaluate(look(`${path("settings")}.parentElement`)), [
			true,
			false,
			"rgba(0, 0, 0, 0)",
		]);
		await browser.evaluate(`document.body.insertAdjacentHTML("beforeend", ["a.ts", "b"].map((name) =>
			'<div data-files-entry="' + name + '"><svg class="file-tree-module_icon__x"><path d="${STARTS.description![0]}"/></svg></div>').join(""))`);
		const file = (name: string) => look(`document.querySelector('[data-files-entry="${name}"] svg')`);
		await browser.wait(`${file("a.ts")}[1]`);
		assert.deepEqual(await browser.evaluate(file("a.ts")), [false, true, "rgba(0, 0, 0, 0)"]);
		assert.deepEqual(await browser.evaluate(file("b")), [true, false, "rgba(0, 0, 0, 0)"]);

		await pick("Default");
		await browser.wait(`!${look(`${path("settings")}.parentElement`)}[0]`);
		assert.equal(await browser.evaluate(`localStorage.getItem("cj.themes.interface-icons")`), null);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

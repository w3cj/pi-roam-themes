// File icons in a real browser: a set added from a pasted link, drawn on the Files tree and a file's tab, kept over a
// reload, and taken away again. A full page, as the icons are laid over Pi Roam's own rows.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { DESKTOP, ids, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { fakeFetch, listed, packageOf } from "../install/fake-fetch.ts";
import { fakeZip } from "../install/fake-zip.ts";
import { copyPlugin } from "./plugin-copy.ts";

const svg = (color: string) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="${color}"/></svg>`;
const urlOf = (color: string) => `url("data:image/svg+xml;base64,${Buffer.from(svg(color)).toString("base64")}")`;

const SITES = fakeFetch({
	...listed(),
	[packageOf("a", "shapes")]: fakeZip({
		"extension/package.json": {
			publisher: "a",
			name: "shapes",
			contributes: { iconThemes: [{ id: "shapes", label: "Shapes", path: "icons.json" }] },
		},
		"extension/icons.json": {
			iconDefinitions: Object.fromEntries(
				["red", "blue", "green", "gold", "navy"].map((color) => [color, { iconPath: `${color}.svg` }]),
			),
			file: "red",
			folder: "gold",
			folderExpanded: "navy",
			languageIds: { typescript: "blue" },
			fileNames: { [`odd "].ts`]: "green" },
		},
		...Object.fromEntries(
			["red", "blue", "green", "gold", "navy"].map((color) => [`extension/${color}.svg`, svg(color)]),
		),
	}),
});
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
	typeof input === "string" && input.startsWith("https://marketplace.")
		? SITES.fetch(input, init ?? {})
		: realFetch(input, init);

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OWN = mkdtempSync(join(tmpdir(), "cj-themes-icons-"));
const PLUGIN = copyPlugin(ROOT, join(OWN, "themes"));
const FOLDER = join(OWN, "project");
mkdirSync(join(FOLDER, "src"), { recursive: true });
for (const name of ["main.ts", "notes", `odd "].ts`]) writeFileSync(join(FOLDER, name), "");

after(() => {
	globalThis.fetch = realFetch;
	rmSync(OWN, { recursive: true, force: true });
});

it("draws a set's icons beside files, and Pi Roam's own without one", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const press = async (selector: string) => {
		await browser.wait(`document.querySelector(${JSON.stringify(selector)}) !== null`);
		await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
	};
	const pressText = async (text: string) => {
		const found = `[...document.querySelectorAll("button:enabled,[role=menuitem]")].find((e) => e.textContent === ${JSON.stringify(text)})`;
		await browser.wait(`${found} !== undefined`);
		await browser.evaluate(`${found}.click()`);
	};
	/** Waits until the row called `name` shows `image`. */
	const shows = (name: string, image: string) =>
		browser.wait(
			`(() => {
				const row = [...document.querySelectorAll("[data-files-entry]")].find((e) => e.dataset.filesEntry === ${JSON.stringify(name)});
				const icon = row?.querySelector('svg[class*="file-tree-module_icon__"]');
				if (!icon) return false;
				const { backgroundImage, fill } = getComputedStyle(icon);
				return backgroundImage === ${JSON.stringify(image)} && (fill === "rgba(0, 0, 0, 0)") === ${image !== "none"};
			})()`,
		);
	try {
		const by = { kind: "person", person: page.as.person } as const;
		const session = await page.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const input = { folder: ids.folder(FOLDER) };
			const pi = await things.pi({}, ctx);
			const { workspace } = await makeWorkspace(things, Project, { workspace: pi, name: "Shapes", input, by }, ctx);
			return (
				await makeWorkspace(things, SessionWorkspace, { workspace, name: "TypeScript setup", input: {}, by }, ctx)
			).workspace;
		}, context);
		await page.open("/?modal=pi.chrome.me/themes/add");
		await browser.click("[data-themes-field]");
		await browser.call("Input.insertText", {
			text: "https://marketplace.visualstudio.com/items?itemName=a.shapes",
		});
		await pressText("Find");
		await press('button[aria-label="Install: Shapes"]');
		await browser.wait(`document.querySelector('button[aria-label="In use: Shapes"]') !== null`);

		await page.open(`/at/w/${session}?app=pi.coding.app`);
		await browser.click("[data-coding-add]");
		await pressText("Files");
		await shows("main.ts", urlOf("blue"));
		await shows("notes", urlOf("red"));
		await shows(`odd "].ts`, urlOf("green"));
		await shows("src", urlOf("gold"));
		await press('[data-files-entry="src"]');
		await shows("src", urlOf("navy"));
		await press('[data-files-entry="main.ts"]');
		const tab = `[data-pane-tab*="main.ts"] [role="tab"] svg`;
		await browser.wait(
			`getComputedStyle(document.querySelector('${tab}') ?? document.body).backgroundImage === ${JSON.stringify(urlOf("blue"))}`,
		);

		// A session named after a technology has the set's icon for it.
		const own = `getComputedStyle(document.querySelector('[data-coding-row="${session}"]'), "::before")`;
		await browser.wait(`${own}.backgroundImage === ${JSON.stringify(urlOf("blue"))}`);

		// The next page has them from the browser: its first tab is drawn with its icon.
		await browser.wait(`localStorage.getItem("cj.themes.icons")?.includes("main.ts") === true`);
		await browser.reload();
		await browser.wait(`document.querySelector('${tab}') !== null`);
		assert.equal(
			await browser.evaluate(`getComputedStyle(document.querySelector('${tab}')).backgroundImage`),
			urlOf("blue"),
		);

		await page.open("/?modal=pi.chrome.me/themes/file-icons");
		await press('button[aria-label="Actions for Shapes"]');
		await pressText("Remove");
		await browser.wait(`document.querySelector('[data-choice="Shapes"]') === null`);
		await page.open(`/at/w/${session}?app=pi.coding.app`);
		await browser.wait(`document.querySelector('${tab}') !== null`);
		await browser.wait(`getComputedStyle(document.querySelector('${tab}')).backgroundImage === "none"`);
		await browser.wait(`${own}.backgroundImage === "none" && ${own}.maskImage !== "none"`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

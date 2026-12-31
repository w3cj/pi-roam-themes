// Icons of sessions and projects in a real browser: as the setting has them without a pick, picked with the keyboard and the pointer,
// there from the first paint after a reload, and removed. A full page, as they are laid over the coding app's sidebar.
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
import { DESKTOP, ids, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { copyPlugin } from "./plugin-copy.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OWN = mkdtempSync(join(tmpdir(), "cj-themes-rows-"));
const PLUGIN = copyPlugin(ROOT, join(OWN, "themes"));
const FOLDER = join(OWN, "project");
mkdirSync(FOLDER);

after(() => rmSync(OWN, { recursive: true, force: true }));

it("shows suggested and picked icons, keeps them, and takes them away", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP, colorScheme: "dark" }, context);
	const { browser } = page;
	const run = (code: string) => browser.evaluate(code);
	const press = async (selector: string) => {
		await browser.wait(`document.querySelector(${JSON.stringify(selector)}) !== null`);
		await run(`document.querySelector(${JSON.stringify(selector)}).click()`);
	};
	/** The icon left of a session's name: its color, or "none". */
	const drawn = (session: string) =>
		`(({ content, maskImage, backgroundColor }) => content === "none" || maskImage === "none" ? "none" : backgroundColor)(getComputedStyle(document.querySelector('[data-coding-row="${session}"]'), "::before"))`;
	/** Whether it has one, in its name's own color: not the faint bubble. */
	const solid = (session: string) =>
		`${drawn(session)} === getComputedStyle(document.querySelector('[data-coding-row="${session}"]')).color`;
	const openPicker = async (workspace: string) => {
		await run(
			`document.querySelector('[data-coding-row="${workspace}"]').parentElement.querySelector("[data-coding-more]").click()`,
		);
		await press('[data-coding-action="cj.themes.change-icon"]');
		await browser.wait(`document.querySelector("[data-icon-picker]") !== null`);
	};
	const closed = () => browser.wait(`document.querySelector("[data-icon-picker]") === null`);
	try {
		const by = { kind: "person", person: page.as.person } as const;
		const [project, bug, plain] = await page.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const input = { folder: ids.folder(FOLDER) };
			const pi = await things.pi({}, ctx);
			const { workspace } = await makeWorkspace(things, Project, { workspace: pi, name: "Sea", input, by }, ctx);
			const session = async (name: string) =>
				(await makeWorkspace(things, SessionWorkspace, { workspace, name, input: {}, by }, ctx)).workspace;
			return [workspace, await session("Fix the login bug"), await session("Look around")] as const;
		}, context);
		await page.open(`/at/w/${bug}?app=pi.coding.app`);
		await browser.wait(`document.querySelector('[data-coding-row="${plain}"]') !== null`);
		// The name's own color, in the column left of it.
		await browser.wait(solid(bug));
		// Its name says nothing: a fainter bubble. A new name, as React writes it, says another icon.
		const faint = await run(drawn(plain));
		assert.notEqual(faint, "none");
		assert.equal(await run(solid(plain)), false);
		const name = `document.querySelector('[data-coding-row="${plain}"] [data-coding-row-name]').firstChild`;
		await run(`${name}.data = "Look at the crash"`);
		await browser.wait(solid(plain));
		await run(`${name}.data = "Look around"`);
		await browser.wait(`${drawn(plain)} === ${JSON.stringify(faint)}`);

		// The project's sessions stand one step in from its name, so their icons are below that and not below its folder.
		const startOf = (workspace: string) =>
			`document.querySelector('[data-coding-row="${workspace}"] [data-coding-row-name]').getBoundingClientRect().x`;
		const stepIn = `Math.round(${startOf(bug)} - ${startOf(project)})`;
		assert.equal(await run(stepIn), 28);

		// With the keyboard alone: the search has the focus, and Enter takes the first icon found.
		await openPicker(plain);
		await browser.wait(`document.activeElement?.ariaLabel === "Search icons"`);
		await browser.call("Input.insertText", { text: "rocket" });
		await browser.wait(`document.querySelectorAll("[data-row-icon]").length === 1`);
		await browser.enter();
		await closed();
		await browser.wait(solid(plain));

		// A color, then an icon, for the project: on its folder.
		await openPicker(project);
		await press('[data-icon-color="green"]');
		await press('[data-row-icon="public"]');
		await closed();
		const folder = `getComputedStyle(document.querySelector('[data-coding-fold="${project}"] > :first-child > svg'))`;
		await browser.wait(`${folder}.maskImage !== "none" && ${folder}.fill === "rgba(0, 0, 0, 0)"`);
		const green = await run(`${folder}.backgroundColor`);

		await browser.wait(`localStorage.getItem("cj.themes.row-icons")?.includes("public") === true`);
		await browser.reload();
		await browser.wait(`document.querySelector('[data-coding-row="${plain}"]') !== null`);
		assert.notEqual(await run(drawn(plain)), "none");
		assert.equal(await run(`${folder}.backgroundColor`), green);

		// Without a pick a project has Pi Roam's folder again, a session what the setting gives.
		const removeIcon = async (workspace: string) => {
			await openPicker(workspace);
			await run(`[...document.querySelectorAll("button")].find((e) => e.textContent === "Remove icon").click()`);
			await closed();
		};
		await removeIcon(project);
		await browser.wait(`${folder}.maskImage === "none"`);
		const choose = async (choice: string) => {
			await page.open("/?modal=pi.chrome.me/themes");
			await press("[data-session-icons]");
			const option = `[...document.querySelectorAll('[role^="menuitem"]')].find((e) => e.textContent === "${choice}")`;
			await browser.wait(`${option} !== undefined`);
			await run(`${option}.click()`);
			await browser.wait(`document.querySelector("[data-session-icons]").textContent.includes("${choice}")`);
			await page.open(`/at/w/${bug}?app=pi.coding.app`);
			await browser.wait(`document.querySelector('[data-coding-row="${plain}"]') !== null`);
		};
		await choose("None");
		// Only what was picked shows.
		await browser.wait(`${drawn(bug)} === "none" && ${drawn(plain)} !== "none"`);
		assert.equal(await run(stepIn), 0);
		await removeIcon(plain);
		await browser.wait(`${drawn(plain)} === "none"`);
		await choose("Chat bubble");
		await browser.wait(`${solid(bug)} && ${solid(plain)}`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
	}
});

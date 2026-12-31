// The card an agent asks with, on the person's page: pressing it changes their theme at once, and its button puts it back.
// A full page, as it is the page's own style sheet that changes.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, Request, sessionOf, until } from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { agentAsks, DESKTOP, openPage, owner } from "@earendil-works/pi-roam/v1/testing";
import { type Answer, ThemesAsk } from "../../src/agent/contract.ts";
import { makeTheme } from "../../src/agent/make-theme.ts";
import { RowIcons } from "../../src/row-icons/contract.ts";
import { copyPlugin } from "./plugin-copy.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
mkdirSync(join(ROOT, ".scratch"), { recursive: true });
const COPY = mkdtempSync(join(ROOT, ".scratch/page-test-"));
const PLUGIN = copyPlugin(ROOT, join(COPY, "themes"));
after(() => rmSync(COPY, { recursive: true, force: true }));

it("makes a theme and shows it when the person presses the card, and puts it back", async () => {
	const page = await openPage({ plugins: [PLUGIN], as: owner, viewport: DESKTOP }, context);
	const { browser, server } = page;
	const ground = () => browser.evaluate<string>("getComputedStyle(document.body).backgroundColor");
	const made = makeTheme("Paper", "light", { "editor.background": "#fdf9f0", foreground: "#3a2f26" });
	assert.ok(made.kind === "made");
	try {
		const workspace = await server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const by = { kind: "person", person: page.as.person } as const;
			const session = { workspace: await things.pi({}, ctx), name: "Looks", input: {}, by };
			return (await makeWorkspace(things, SessionWorkspace, session, ctx)).workspace;
		}, context);
		await page.open(`/at/w/${workspace}?app=pi.coding.app`);
		await browser.wait(`document.querySelector("[data-coding-row]") !== null`);
		const before = await ground();
		const request = await agentAsks(
			server.host,
			sessionOf(workspace),
			ThemesAsk,
			{
				input: {
					kind: "create",
					theme: made.theme,
					mode: "light",
					interfaceIcons: "Codicons",
					rowIcons: { Looks: { id: "rocket-launch", color: "red" } },
				},
				why: "Warm paper",
			},
			context,
		);
		const yes = `document.querySelector("[data-ask-yes]")`;
		await browser.wait(`${yes} !== null && !${yes}.disabled`);
		assert.match(
			String(await browser.evaluate(`document.querySelector("[data-ask-card]").textContent`)),
			/New theme: Paper.*Mode: Light.*Codicons.*Icon for Looks: .*Red/,
		);
		assert.equal(await ground(), before);
		await browser.click("[data-ask-yes]");
		await browser.wait(`getComputedStyle(document.body).backgroundColor === "rgb(253, 249, 240)"`);
		const icon = `getComputedStyle(document.querySelector('[data-coding-row="${workspace}"]'), "::before").maskImage`;
		await browser.wait(`document.querySelector("[data-themes-put-back]") !== null`);
		const { icons } = await server.host.root(async (ctx) => ctx.get(RowIcons, {}), context, { principal: page.as });
		assert.deepEqual(icons.value, [{ workspace, icon: { kind: "line", id: "rocket-launch", color: "red" } }]);
		await browser.wait(`${icon} !== "none"`);
		const { outcome } = await server.host.root(
			async (ctx) => (await ctx.get(Request, { request })).read!({}, ctx),
			context,
			{ principal: page.as },
		);
		assert.ok(outcome?.kind === "resolved");
		const answer = outcome.result as Answer;
		assert.deepEqual([answer.now.light, answer.now.mode, answer.notes], ["Paper", "light", []]);
		// A card that would leave a text hard to read says so before it is pressed.
		await agentAsks(
			server.host,
			sessionOf(workspace),
			ThemesAsk,
			{ input: { kind: "change", colors: { foreground: "#f0e8dc" } }, why: "Paler text" },
			context,
		);
		await browser.wait(
			`document.querySelector("[data-ask-faint]")?.textContent === "Some text will be hard to read."`,
		);
		// Drawn anew once the request is read again: found and pressed in one.
		await browser.wait(
			`(() => { const back = document.querySelector("[data-themes-put-back]"); back?.click(); return back !== null; })()`,
		);
		await browser.wait(`getComputedStyle(document.body).backgroundColor === ${JSON.stringify(before)}`);
		await browser.wait(`document.querySelector("[data-themes-put-back]") === null`);
		// They are given back last.
		await server.host.root(
			async (ctx) => until((await ctx.get(RowIcons, {})).icons, (icons) => icons.length === 0, ctx),
			context,
			{ principal: page.as },
		);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(server.errors, []);
	} finally {
		await page.close(context);
	}
});

// The tools as an agent calls them, on a real server. Who is asked, and the answer to a card, are as in Styles,
// whose tests have them (`src/agent-asks/` is the same there); the page's part of it is in the page tests.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import {
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { NOBODY } from "../../src/agent-asks/asker.ts";
import { SWITCHES } from "../../src/agent/contract.ts";
import { siteAnswer, siteExtension, siteSearch } from "../install/fake-fetch.ts";
import { copyPlugin } from "../page/plugin-copy.ts";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
mkdirSync(join(ROOT, ".scratch"), { recursive: true });
const COPY = mkdtempSync(join(ROOT, ".scratch/agent-test-"));

const SHAPES = {
	publisher: { publisherName: "a", displayName: "A" },
	extensionName: "shapes",
	displayName: "Shapes",
	statistics: [],
};

let server: TestServer;
let agent: TestHarness;
const fetched = globalThis.fetch;
before(async () => {
	// The server runs in this process.
	globalThis.fetch = async (input, init) =>
		String(input) === siteSearch("#2e3440", "relevance", 1)
			? Response.json(siteAnswer([siteExtension("arctic.nord", ["Nord", "Nord Deep"])]))
			: String(input).includes("/gallery/extensionquery")
				? Response.json({ results: [{ extensions: [SHAPES] }] })
				: String(input).startsWith("https://images.vscodethemes.com/arctic.nord/")
					? new Response(
							'<svg><path fill="#2E3440"/><path fill="#2e3440"/><path fill="#D8DEE9FF"/><path fill="none"/></svg>',
						)
					: fetched(input, init);
	const plugin = copyPlugin(ROOT, join(COPY, "themes"));
	server = await testServer({ plugins: [plugin, TEST_MODEL_PROVIDER] }, context);
	agent = await testHarness(server, { plugins: [plugin] }, context);
});
after(async () => {
	globalThis.fetch = fetched;
	await agent?.close(context);
	await server?.close(context);
	rmSync(COPY, { recursive: true, force: true });
});

/** What the model gets back for `code`, which it runs. */
async function run(code: string): Promise<string> {
	agent.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	await agent.ask("A theme, please.", context);
	return agent.results().at(-1)?.text ?? "";
}

it("costs one line in every request", async () => {
	const told = await run('return await api("cj__themes__tools")');
	const lines = (agent.sections().get("codemode") ?? "").split("\n").filter((line) => line.includes("cj__themes"));
	assert.equal(lines.length, 1);
	for (const name of SWITCHES) assert.ok(told.includes(`cj__themes__tools__${name}`), name);
	assert.ok(told.includes("only when the person asks"));
});

it("finds themes as the settings do, with links that can be installed", async () => {
	const found = await run('return await tools.cj__themes__tools__find({ text: "#2e3440", mode: "dark" })');
	assert.ok(found.includes('"link":"https://vscodethemes.com/e/arctic.nord/nord-deep"'), found);
	const seen = await run(
		'return await tools.cj__themes__tools__find({ text: "#2e3440", mode: "dark", colors: true })',
	);
	assert.ok(seen.includes('"colors":["#2e3440","#d8dee9"]'), seen);
});

it("finds icon sets and icons for sessions, and knows a wrong name", async () => {
	const sets = await run('return await tools.cj__themes__tools__find({ what: "file icon sets", text: "shapes" })');
	assert.ok(sets.includes('{"icons":[{"name":"Shapes","use":"a.shapes"}]}'), sets);
	const icons = await run('return await tools.cj__themes__tools__find({ what: "session icons", text: "rocket" })');
	assert.ok(icons.includes('{"name":"Rocket","use":"Rocket"}'), icons);
	const wrong = await run(
		'return await tools.cj__themes__tools__change({ about: "x", icons: { rows: { "this session": { icon: "rock" } } } })',
	);
	assert.match(wrong, /There is no icon “rock”\. Like it: .*Rocket/);
});

it("tells every mistake without asking", async () => {
	const made = await run(
		'return await tools.cj__themes__tools__create({ about: "x", name: "x", mode: "light", colors: { foreground: "red", "side.background": "#fff" } })',
	);
	assert.match(
		made,
		/Nothing was changed\.\n“foreground” must be.*\n“side\.background” isn't.*\nA theme needs editor\.background/,
	);
	const faint = await run(
		'return await tools.cj__themes__tools__create({ about: "x", name: "x", mode: "light", colors: { "editor.background": "#fff", foreground: "#999" } })',
	);
	const told = /Nothing was changed\.\nHard to read:\nforeground #999999 on editor\.background #ffffff: 2\.8/;
	assert.match(faint, told);
	const changed = await run(
		'return await tools.cj__themes__tools__change({ about: "x", colors: { "editor.background": "#fff", foreground: "#999" } })',
	);
	assert.match(changed, told);
});

it("asks nobody where no person asked", async () => {
	const { submit, durable } = await agent.harness(context);
	agent.respond([
		fauxAssistantMessage(
			[fauxToolCall("codemode", { code: 'await tools.cj__themes__tools__change({ about: "x", mode: "light" })' })],
			{ stopReason: "toolUse" },
		),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	const author = { kind: "plugin", plugin: "cj.clock" as never, name: "Clock" } as const;
	const id = await submit(undefined, { text: "Light by day.", requestId: "clock", author }, context);
	await (await durable.submission(id, context))?.wait(context);
	assert.ok(agent.results().at(-1)?.text.includes(NOBODY));
});

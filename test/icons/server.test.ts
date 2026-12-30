// The plugin's server side on a real store: installing from the Marketplace, asking for icons, and who has what.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type PiRoamPrincipal, until } from "@earendil-works/pi-roam/v1";
import { owner, person, type TestServer, testServer } from "@earendil-works/pi-roam/v1/testing";
import { IconSets } from "../../src/icons/contract.ts";
import { fakeFetch, MARKETPLACE, packageOf } from "../install/fake-fetch.ts";
import { fakeZip } from "../install/fake-zip.ts";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg"/>`;

const published = (icon: string) =>
	fakeZip({
		"extension/package.json": {
			publisher: "A",
			name: "Shapes",
			contributes: { iconThemes: [{ id: "shapes", label: "%name%", path: "./icons.json" }] },
		},
		"extension/package.nls.json": { name: "Round Shapes" },
		"extension/icons.json": {
			iconDefinitions: { any: { iconPath: "any.svg" }, ts: { iconPath: "ts.svg" } },
			file: "any",
			fileExtensions: { ts: "ts" },
		},
		"extension/any.svg": SVG,
		"extension/ts.svg": icon,
	});

const popular = (id: string, displayName: string, value: number) => {
	const [publisherName, extensionName] = id.split(".");
	const statistics = [{ statisticName: "install", value }];
	return { publisher: { publisherName, displayName: publisherName }, extensionName, displayName, statistics };
};

const pages: Record<string, unknown> = {
	[packageOf("a", "shapes")]: published(SVG),
	[packageOf("a", "colors")]: fakeZip({ "extension/package.json": { publisher: "a", name: "colors" } }),
	[MARKETPLACE]: {
		results: [
			{
				extensions: [
					popular("a.shapes", "Shapes", 1200.5),
					popular("a.old", "Old — Deprecated", 9),
					popular("a/b.c", "Bad", 9),
				],
			},
		],
	},
};
const SITES = fakeFetch(pages);
const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
	typeof input === "string" && input.startsWith("https://marketplace.")
		? SITES.fetch(input, init ?? {})
		: realFetch(input, init);

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
// A copy without `node_modules`: Pi Roam refuses to build a plugin whose folder holds the Pi Roam it runs in.
const PLUGIN = join(mkdtempSync(join(tmpdir(), "cj-themes-")), "themes");
mkdirSync(PLUGIN);
for (const name of ["src", "plugin.json", "README.md", "package.json"])
	cpSync(join(ROOT, name), join(PLUGIN, name), { recursive: true });

let server: TestServer;
before(async () => {
	server = await testServer({ plugins: [PLUGIN] }, context);
});
after(async () => {
	await server.close(context);
	globalThis.fetch = realFetch;
	rmSync(join(PLUGIN, ".."), { recursive: true, force: true });
});

const held = async (principal: PiRoamPrincipal) => (await server.client(principal, context)).get(IconSets, {}, context);

const NAMES = [
	{ name: "a.ts", folder: false },
	{ name: "b", folder: false },
	{ name: "src", folder: true },
];

it("installs a set, answers with its icons, and drops its files with the last who has it", async () => {
	const one = await held(await owner(server, context));
	const two = await held(await person(server, { name: "Bo" }, context));
	assert.deepEqual(await one.add({ extension: "a.shapes" }, context), { kind: "added", sets: ["a.shapes/shapes"] });
	await until(one.sets, (sets) => sets.length === 1, context);
	const [set] = one.sets.value;
	assert.deepEqual({ ...set, rev: "" }, { set: "a.shapes/shapes", name: "Round Shapes", from: "A.Shapes", rev: "" });
	assert.deepEqual(two.sets.value, []);

	const { rev } = set!;
	const answer = await one.look({ rev, light: false, names: NAMES, have: [] }, context);
	assert.deepEqual(answer.found, [
		{ icon: 0, open: 0 },
		{ icon: 1, open: 1 },
		{ icon: -1, open: -1 },
	]);
	const data = Buffer.from(SVG).toString("base64");
	assert.deepEqual(answer.icons, [
		{ kind: "image", id: 0, type: "image/svg+xml", data },
		{ kind: "image", id: 1, type: "image/svg+xml", data },
	]);
	// Those the page has aren't sent again.
	assert.deepEqual((await one.look({ rev, light: true, names: NAMES, have: [0, 1] }, context)).icons, []);
	assert.equal(await one.font({ rev, font: 0 }, context), null);

	// Installed again with another icon, by one of the two who have it.
	const again = await two.add({ extension: "a.shapes", theme: "shapes" }, context);
	assert.deepEqual(again, { kind: "added", sets: ["a.shapes/shapes"] });
	pages[packageOf("a", "shapes")] = published(`${SVG}<!---->`);
	await one.add({ extension: "a.shapes" }, context);
	await until(one.sets, (sets) => sets.length === 1 && sets[0]?.rev !== rev, context);
	assert.equal((await two.look({ rev, light: false, names: NAMES, have: [] }, context)).found.length, 3);
	await two.remove({ set: "a.shapes/shapes" }, context);
	assert.deepEqual(await two.look({ rev, light: false, names: NAMES, have: [] }, context), { found: [], icons: [] });
	const next = one.sets.value[0]!.rev;
	assert.equal((await one.look({ rev: next, light: false, names: NAMES, have: [] }, context)).found.length, 3);
});

it("says why an extension gives none", async () => {
	const sets = await held(await owner(server, context));
	const problem = async (extension: string, theme?: string) => {
		const answer = await sets.add({ extension, ...(theme === undefined ? {} : { theme }) }, context);
		return answer.kind === "problem" ? answer.problem : answer.kind;
	};
	assert.equal(await problem("a.colors"), "noIcons");
	assert.equal(await problem("a.shapes", "other"), "noIcons");
	assert.equal(await problem("a.none"), "noExtension");
	assert.equal(await problem("../a.b"), "noExtension");
});

it("lists what people install most, asked for once", async () => {
	const sets = await held(await owner(server, context));
	const expected = { sets: [{ id: "a.shapes", name: "Shapes", publisher: "a", installs: 1200 }] };
	assert.deepEqual(await sets.popular({}, context), expected);
	assert.deepEqual(await sets.popular({}, context), expected);
	assert.equal(SITES.asked.filter((url) => url === MARKETPLACE).length, 1);
	assert.deepEqual(server.errors, []);
});

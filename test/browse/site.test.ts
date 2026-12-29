// vscodethemes.com's answers: what is asked of it, and what is made of answers that don't fit.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { Search } from "../../src/browse/contract.ts";
import { pictureOf, searchSite } from "../../src/browse/site.ts";
import type { Fetch } from "../../src/install/download.ts";
import { fakeFetch, siteAnswer, siteExtension, siteSearch } from "../install/fake-fetch.ts";

const SEARCH: Search = { text: "", sort: "installs", tone: "any", page: 1 };
const { signal } = new AbortController();

const search = (answer: unknown) =>
	searchSite(fakeFetch({ [siteSearch("", "installs", 1)]: answer }).fetch, SEARCH, signal);

it("asks for a search as the site's own page does, saying who asks", async () => {
	let asked: [string, Headers] | undefined;
	const fetch: Fetch = async (url, init) => {
		asked = [url, new Headers(init.headers)];
		return Response.json(siteAnswer([]));
	};
	await searchSite(fetch, { text: "a&page=9 #1e1e1e", sort: "updatedAt", tone: "dark", page: 2 }, signal);
	assert.equal(
		asked?.[0],
		"https://vscodethemes.com/?index&q=a%26page%3D9+%231e1e1e&sort=updatedAt&page=2&_data=routes%2F_index",
	);
	assert.equal(asked?.[1].get("sec-ch-prefers-color-scheme"), "dark");
	assert.match(asked?.[1].get("user-agent") ?? "", /cj\.themes/);
});

it("reads its extensions and their themes", async () => {
	assert.deepEqual(await search(siteAnswer([siteExtension("a.sea", ["High Sea"], { totalThemes: 12 })], 40)), {
		total: 40,
		extensions: [
			{
				id: "a.sea",
				name: "a.sea",
				publisher: "A",
				total: 12,
				themes: [{ slug: "high-sea", name: "High Sea", background: "#102030", picture: "a.sea/high-sea.svg" }],
			},
		],
	});
	assert.deepEqual((await search(siteAnswer([]))).extensions, []);
});

it("drops what doesn't fit", async () => {
	const good = siteExtension("a.sea", ["Sea"]);
	const [theme] = good.themes;
	const { extensions } = await search(
		siteAnswer([
			null,
			4,
			{},
			{ ...good, name: "../sea" },
			{ ...good, publisherName: undefined },
			{ ...good, themes: "none" },
			{
				...good,
				displayName: 7,
				totalThemes: "many",
				themes: [
					theme,
					null,
					{ ...theme, name: "a/b" },
					{ ...theme, displayName: "" },
					{ ...theme, editorBackground: "red;}" },
					{ ...theme, url: "https://example.com/a.sea/sea.svg" },
					{ ...theme, url: "https://images.vscodethemes.com.example.com/a.sea/sea.svg" },
					{ ...theme, url: "https://images.vscodethemes.com/a.sea/../sea.svg" },
					{ ...theme, url: "https://images.vscodethemes.com/a.sea/sea.svg?x" },
				],
			},
		]),
	);
	assert.equal(extensions.length, 1);
	assert.equal(extensions[0]?.name, "a.sea");
	assert.equal(extensions[0]?.themes.length, 1);
	assert.equal(extensions[0]?.total, 1);
});

it("counts an answer of another shape as no answer", async () => {
	for (const answer of [404, 500, "<html>", [], {}, { results: {} }, { results: { total: "1", extensions: [] } }])
		await assert.rejects(search(answer), { problem: "siteAway" });
	await assert.rejects(search(siteAnswer([{ title: "renamed" }])), { problem: "siteAway" });
	await assert.rejects(search(new Error("offline")), { problem: "siteAway" });
});

it("asks for pictures only where they are kept", async () => {
	const { fetch, asked } = fakeFetch({ "https://images.vscodethemes.com/a.sea/sea.svg": "<svg></svg>" });
	assert.equal(await pictureOf(fetch, "a.sea/sea.svg", signal), "<svg></svg>");
	for (const picture of [
		"",
		"../sea.svg",
		"//example.com/a.svg",
		"a.sea/../../x.svg",
		"a.sea/sea.svg?x",
		"a.sea/x.html",
	])
		assert.equal(await pictureOf(fetch, picture, signal), "");
	assert.equal(asked.length, 1);
	await assert.rejects(pictureOf(fetch, "a.sea/gone.svg", signal), { problem: "siteAway" });
});

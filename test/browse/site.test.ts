// vscodethemes.com's answers: what is asked of it, and what is made of answers that don't fit.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { Search } from "../../src/browse/contract.ts";
import { pictureOf, searchSite, variantsOf } from "../../src/browse/site.ts";
import type { Fetch } from "../../src/install/download.ts";
import { fakeFetch, siteAnswer, siteExtension, sitePlace, siteSearch, siteThemes } from "../install/fake-fetch.ts";

const SEARCH: Search = { text: "", sort: "installs", tone: "light", page: 1 };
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

it("reads an extension's themes page by page, with the one whose page it is", async () => {
	const { themes, ...extension } = siteExtension("a.sea", ["One", "Two", "Three", "Four", "Five"]);
	const [theme, ...others] = themes;
	const page = (listed: unknown) => siteAnswer([{ ...extension, theme, themes: listed }]);
	const { fetch, asked } = fakeFetch({
		[siteThemes("a.sea", "one", 1)]: page(others.slice(0, 2)),
		[siteThemes("a.sea", "one", 2)]: page([...others.slice(2), null, { name: "bad/slug" }]),
	});
	const found = await variantsOf(fetch, "a.sea", "one", signal);
	assert.deepEqual(
		found.map(({ name }) => name),
		["One", "Two", "Three", "Four", "Five"],
	);
	assert.equal(asked.length, 2);
	// One that never says it is done is not followed for ever.
	const endless = fakeFetch({});
	const always = async (url: string, init: RequestInit) => {
		await endless.fetch(url, init);
		return Response.json(siteAnswer([{ ...extension, totalThemes: 1e9, theme, themes: others }]));
	};
	assert.equal((await variantsOf(always, "a.sea", "one", signal)).length, 5);
	assert.equal(endless.asked.length, 7);
});

it("finds an extension's themes without knowing one, whatever its capitals", async () => {
	const { themes, ...extension } = siteExtension("a.sea", ["Sea"]);
	const pages = {
		...sitePlace("a.sea", "sea"),
		[siteThemes("a.sea", "sea", 1)]: siteAnswer([{ ...extension, theme: themes[0], themes: [] }]),
	};
	for (const id of ["a.sea", "A.Sea"])
		assert.equal((await variantsOf(fakeFetch(pages).fetch, id, undefined, signal))[0]?.name, "Sea");
	const unknown = fakeFetch({});
	await assert.rejects(variantsOf(unknown.fetch, "a.reef", undefined, signal), { problem: "siteAway" });
	assert.equal(unknown.asked.length, 1);
	// Sent anywhere else, it isn't followed.
	for (const slug of ["../../x", "sea?x", "%2e%2e", ""])
		await assert.rejects(
			variantsOf(fakeFetch({ ...pages, ...sitePlace("a.sea", slug) }).fetch, "a.sea", undefined, signal),
			{
				problem: "siteAway",
			},
		);
});

it("takes an extension's themes only from an answer about it", async () => {
	const sea = siteExtension("a.sea", ["Sea"]);
	for (const answer of [
		404,
		"<html>",
		{},
		siteAnswer([]),
		siteAnswer([null]),
		siteAnswer([{ ...sea, themes: undefined }]),
		siteAnswer([siteExtension("a.reef", ["Sea"])]),
	])
		await assert.rejects(
			variantsOf(fakeFetch({ [siteThemes("a.sea", "sea", 1)]: answer }).fetch, "a.sea", "sea", signal),
			{
				problem: "siteAway",
			},
		);
	const { fetch, asked } = fakeFetch({});
	for (const [id, slug] of [
		["../x", "sea"],
		["a.sea", "../x"],
		["a.sea", "sea?x"],
	] as const)
		await assert.rejects(variantsOf(fetch, id, slug, signal), { problem: "siteAway" });
	assert.equal(asked.length, 0);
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

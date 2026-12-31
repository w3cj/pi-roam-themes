// From a link to its themes, on made-up sites: the way there, files that build on others, and each thing that goes wrong.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type Installed, installFrom } from "../../src/install/install.ts";
import { fakeFetch, listed, MARKETPLACE, packageOf, type Pages, repo, theme, tree } from "./fake-fetch.ts";
import { fakeZip } from "./fake-zip.ts";

const ITEM = "https://marketplace.visualstudio.com/items?itemName=a.sea";
const REPO = "https://github.com/a/sea";
const LIST = "https://api.github.com/repos/a/sea/git/trees/HEAD?recursive=1";

const PACKAGE = packageOf("a", "sea");

/** The extension's package, with `files` in it. */
const published = (files: Pages) => ({
	[PACKAGE]: fakeZip(
		Object.fromEntries(Object.entries(files).map(([path, file]) => [`extension/${path}`, file as object])),
	),
});

const manifest = (...themes: object[]) => ({ publisher: "A", name: "Sea", contributes: { themes } });

async function read(link: string, ...pages: readonly Pages[]) {
	const { fetch, asked } = fakeFetch(Object.assign({}, ...pages));
	return { asked, answer: await installFrom(fetch, link, AbortSignal.timeout(5000)) };
}

function themesOf(answer: Installed) {
	assert.ok(answer.kind === "themes", JSON.stringify(answer));
	return answer.themes;
}

async function problem(link: string, ...pages: readonly Pages[]) {
	const { answer } = await read(link, ...pages);
	return answer.kind === "problem" ? answer.problem : answer;
}

/** The theme in `main.json` of a repo with `files`. */
async function single(files: Pages) {
	const { answer } = await read(`${REPO}/blob/HEAD/main.json`, repo("a/sea", files));
	return answer.kind === "problem" ? answer.problem : themesOf(answer)[0]!;
}

describe("a link", () => {
	it("to a gist, or to a shared theme's file, leads to the texts themselves", async () => {
		const id = "0123456789abcdef0123456789abcdef";
		const api = `https://api.github.com/gists/${id}`;
		const own = '{ "workbench.colorCustomizations": { "foreground": "#eee" } }';
		const file = (filename: string, content: string, more = {}) => ({ filename, content, ...more });
		const files = {
			a: file("tokyo-night.json", own),
			b: file("README.md", "Hello"),
			c: file("gistfile1.txt", own),
			d: file("big.json", "{", { truncated: true }),
		};
		const names = async (link: string) => {
			const { answer } = await read(link, { [api]: { files } });
			return answer.kind === "files" ? answer.files.map(({ name }) => name) : answer;
		};
		assert.deepEqual(await names(`https://gist.github.com/ana/${id}`), ["tokyo-night.json", "gistfile1.txt"]);
		assert.deepEqual(await names(`https://gist.github.com/${id}#file-tokyo-night-json`), ["tokyo-night.json"]);
		assert.equal(await problem(`https://gist.github.com/${id}`), "noGist");
		assert.equal(await problem(`https://gist.github.com/${id}`, { [api]: 403 }), "gistLimited");
		assert.equal(await problem(`https://gist.github.com/${id}`, { [api]: { files: { d: files.d } } }), "tooBig");
		assert.equal(await problem(`https://gist.github.com/${id}`, { [api]: { files: { b: files.b } } }), "noGist");
		const { answer } = await read(`${REPO}/blob/HEAD/x/mine.json`, repo("a/sea", { "x/mine.json": own }));
		assert.deepEqual(answer, { kind: "files", files: [{ name: "mine.json", text: own }] });
	});

	it("to the Marketplace leads to the repo, asking GitHub's limited list nothing", async () => {
		const { answer, asked } = await read(
			ITEM,
			listed("https://github.com/a/sea.git"),
			repo("a/sea", {
				"package.json": manifest({ label: "Deep Sea", uiTheme: "vs-dark", path: "./themes/sea theme.json" }),
				"themes/sea%20theme.json": theme("#102030", { name: "ignored" }),
			}),
		);
		const [found] = themesOf(answer);
		assert.equal(found?.name, "Deep Sea");
		assert.equal(found?.mode, "dark");
		assert.equal(found?.palette.background, "#102030");
		assert.equal(found?.editor?.tabBand, "#102030");
		assert.equal(found?.terminal?.background, "#102030");
		assert.equal(asked.length, 3);
	});

	it("to an extension in a repo of several finds the right one", async () => {
		const pages = [
			listed("https://github.com/a/sea"),
			tree("a/sea", ["package.json", "node_modules/x/package.json", "x/package.json", "y/package.json"]),
			repo("a/sea", {
				"package.json": { name: "root", private: true },
				"x/package.json": { ...manifest({ label: "Other", path: "o.json" }), name: "other" },
				"x/o.json": theme("#000000"),
				"y/package.json": manifest({ label: "Sea", path: "../shared/sea.json" }),
				"shared/sea.json": theme("#102030"),
			}),
		];
		const one = await read(ITEM, ...pages);
		assert.deepEqual(
			themesOf(one.answer).map(({ name }) => name),
			["Sea"],
		);
		assert.ok(!one.asked.some((url) => url.includes("node_modules")));
		// The repo itself: all it has. A folder of it: only that.
		assert.equal(themesOf((await read(REPO, ...pages)).answer).length, 2);
		const folder = await read(`${REPO}/tree/HEAD/y`, ...pages);
		assert.equal(themesOf(folder.answer).length, 1);
		assert.ok(!folder.asked.includes(LIST));
	});

	it("to a renamed repo is followed by its number alone", async () => {
		const moved = (location: string) => ({ [LIST]: new Response("", { status: 301, headers: { location } }) });
		const files = repo("a/sea", {
			"x/package.json": manifest({ label: "Sea", path: "s.json" }),
			"x/s.json": theme("#000000"),
		});
		const { answer } = await read(REPO, files, moved("https://api.github.com/repositories/7/git/trees/HEAD"), {
			"https://api.github.com/repositories/7/git/trees/HEAD?recursive=1": { tree: [{ path: "x/package.json" }] },
		});
		assert.equal(themesOf(answer).length, 1);
		const hostile = await read(REPO, files, moved("https://example.com/repositories/7/"));
		assert.deepEqual(hostile.answer, { kind: "problem", problem: "githubAway" });
		assert.ok(!hostile.asked.some((url) => url.includes("example.com")));
	});
});

describe("an extension's published package", () => {
	const both = {
		"package.json": manifest({ label: "Day", path: "day.json" }, { label: "Night", path: "./night.json" }),
	};
	const whole = published({ ...both, "day.json": theme("#ffffff"), "night.json": theme("#000000") });
	const source = listed("https://github.com/a/sea");

	it("is read when the repo lacks its themes, some of them, or isn't there", async () => {
		for (const pages of [
			listed(),
			listed("https://gitlab.com/a/sea"),
			source,
			{ ...source, [LIST]: 403 },
			{ ...source, ...repo("a/sea", both) },
			{ ...source, ...repo("a/sea", { ...both, "day.json": theme("#ffffff") }) },
		])
			assert.deepEqual(
				themesOf((await read(ITEM, pages, whole)).answer).map(({ name, mode }) => [name, mode]),
				[
					["Day", "light"],
					["Night", "dark"],
				],
			);
	});

	it("is asked for after one theme the repo lacks, not after each", async () => {
		const themes = Array.from({ length: 60 }, (_, index) => ({ label: `Sea ${index}`, path: `${index}.json` }));
		const files = { "package.json": manifest(...themes) };
		const { asked } = await read(ITEM, source, repo("a/sea", files), published(files));
		assert.equal(asked.filter((url) => url.includes("raw.githubusercontent.com")).length, 2);
	});

	it("isn't needed where the repo has them all, nor for a GitHub link", async () => {
		const files = repo("a/sea", { ...both, "day.json": theme("#ffffff"), "night.json": theme("#000000") });
		assert.ok(!(await read(ITEM, source, files, whole)).asked.includes(PACKAGE));
		const lacking = await read(REPO, repo("a/sea", both), whole);
		assert.deepEqual(lacking.answer, { kind: "problem", problem: "missingFile" });
		assert.ok(!lacking.asked.includes(PACKAGE));
	});

	it("that can't be had leaves what the repo has", async () => {
		const { answer } = await read(ITEM, source, repo("a/sea", { ...both, "day.json": theme("#ffffff") }));
		assert.equal(themesOf(answer).length, 1);
		assert.deepEqual(answer.kind === "themes" && answer.failed, [{ problem: "notInExtension", names: ["Night"] }]);
	});
});

describe("the extension the themes are from", () => {
	const about = async (link: string, ...pages: readonly Pages[]) => {
		const { answer } = await read(link, ...pages);
		themesOf(answer);
		return answer.kind === "themes" ? answer.about : undefined;
	};
	const files = (more: object) =>
		repo("a/sea", {
			"package.json": { ...manifest({ label: "Sea", path: "sea.json" }), ...more },
			"sea.json": theme("#000000"),
		});

	it("is named and spelt as the Marketplace has it, whichever theme the link names", async () => {
		const listing = {
			extensionName: "Sea",
			displayName: " Deep Sea ",
			publisher: { publisherName: "A", displayName: "Ann" },
			versions: [],
		};
		const pages = [
			{ [MARKETPLACE]: { results: [{ extensions: [listing] }] } },
			published({
				"package.json": manifest({ label: "Day", path: "sea.json" }, { label: "Night", path: "sea.json" }),
				"sea.json": theme("#000000"),
			}),
		];
		assert.deepEqual(await about(ITEM, ...pages), { id: "A.Sea", name: "Deep Sea", publisher: "Ann" });
		const { answer } = await read("https://vscodethemes.com/e/a.sea/night", ...pages);
		assert.deepEqual(
			themesOf(answer).map(({ name, from }) => [name, from]),
			[
				["Day", "a.sea"],
				["Night", "a.sea"],
			],
		);
		// A listing that says less is no hindrance.
		assert.deepEqual(await about(ITEM, listed("https://github.com/a/sea"), files({})), {
			id: "a.sea",
			name: "sea",
			publisher: "a",
		});
	});

	it("is what a GitHub repo's own package says, where that is one", async () => {
		assert.deepEqual(await about(REPO, files({ displayName: "Deep Sea" })), {
			id: "A.Sea",
			name: "Deep Sea",
			publisher: "A",
		});
		assert.equal((await about(REPO, files({ displayName: "%title%" })))?.name, "Sea");
		assert.equal(await about(REPO, files({ publisher: undefined })), undefined);
		assert.equal(await about(REPO, files({ name: "../sea" })), undefined);
		assert.equal(await about(`${REPO}/blob/HEAD/sea.json`, files({})), undefined);
	});
});

describe("an extension's themes", () => {
	it("are named by their labels, and dark or light by what the extension says", async () => {
		const { answer } = await read(
			REPO,
			repo("a/sea", {
				"package.json": manifest(
					{ label: "%day%", uiTheme: "vs", path: "sea.json" },
					{ label: "Contrast", uiTheme: "hc-black", path: "sea.json" },
					{ label: "Contrast Light", uiTheme: "hc-light", path: "sea.json" },
					{ path: "sea.json" },
				),
				"package.nls.json": { day: "Sea by Day" },
				"sea.json": theme("#102030", { type: "dark" }),
			}),
		);
		assert.deepEqual(
			themesOf(answer).map(({ name, mode }) => [name, mode]),
			[
				["Sea by Day", "light"],
				["Contrast", "dark"],
				["Contrast Light", "light"],
				["sea", "dark"],
			],
		);
	});

	it("are kept when others fail", async () => {
		const { answer } = await read(
			REPO,
			repo("a/sea", {
				"package.json": manifest(
					{ label: "Good", path: "good.json" },
					{ label: "Gone", path: "gone.json" },
					{ label: "Lost", path: "lost.json" },
					{ label: "Outside", path: "../../b/x.json" },
					{ label: "No path" },
				),
				"good.json": theme("#000000"),
			}),
		);
		assert.equal(themesOf(answer).length, 1);
		assert.deepEqual(answer.kind === "themes" && answer.failed, [
			{ problem: "missingFile", names: ["Gone", "Lost"] },
			{ problem: "badFile", names: ["Outside", "No path"] },
		]);
	});

	it("are read only so many at a time", async () => {
		const themes = Array.from({ length: 120 }, (_, index) => ({ label: `Sea ${index}`, path: "sea.json" }));
		const { answer, asked } = await read(
			REPO,
			repo("a/sea", { "package.json": manifest(...themes), "sea.json": theme("#000000") }),
		);
		assert.equal(themesOf(answer).length, 100);
		assert.equal(answer.kind === "themes" && answer.more, true);
		assert.equal(asked.length, 2);
	});
});

describe("a theme's file", () => {
	it("goes over the one it includes", async () => {
		const found = await single({
			"main.json": {
				include: "./base/dark.json",
				colors: { "editor.background": "#101010" },
				tokenColors: [{ scope: "string", settings: { foreground: "#00ff00" } }],
			},
			"base/dark.json": `{
				// The colors it builds on.
				"name": "Base", "type": "dark", "include": "../root.json",
				"colors": { "editor.background": "#202020", "editor.foreground": "#eeeeee" },
				"tokenColors": [
					{ "scope": "string", "settings": { "foreground": "#ff0000" } },
					{ "scope": "comment", "settings": { "foreground": "#aaaaaa" } },
				],
			}`,
			"root.json": { colors: { "terminal.ansiBlue": "#8888ff" } },
		});
		assert.ok(typeof found === "object");
		assert.equal(found.name, "main");
		assert.equal(found.mode, "dark");
		assert.equal(found.palette.background, "#101010");
		assert.equal(found.palette.foreground, "#eeeeee");
		assert.equal(found.palette.codeString, "#00ff00");
		assert.equal(found.palette.codeComment, "#aaaaaa");
		assert.equal(found.palette.information, "#8888ff");
	});

	it("may keep its code colors in another, JSON or TextMate's", async () => {
		const main = (tokenColors: string) => theme("#000000", { tokenColors });
		const rule = { scope: "string", settings: { foreground: "#00ff00" } };
		const plist = `<?xml version="1.0"?><!-- <dict> --><plist version="1.0"><dict>
			<key>name</key><string>Sea &amp; Sky</string>
			<key>settings</key><array>
				<dict><key>settings</key><dict><key>background</key><string>#123456</string></dict></dict>
				<dict><key>scope</key><string>comment, string</string>
					<key>settings</key><dict><key>fontStyle</key><string/><key>foreground</key><string>#00FF00</string></dict></dict>
			</array></dict></plist>`;
		for (const files of [
			{ "main.json": main("./code.json"), "code.json": { tokenColors: [rule] } },
			{ "main.json": main("./code.tmTheme"), "code.tmTheme": plist },
		]) {
			const found = await single(files);
			assert.ok(typeof found === "object");
			assert.equal(found.palette.background, "#000000");
			assert.equal(found.palette.codeString, "#00ff00");
		}
		// An extension's whole theme can be one.
		const { answer } = await read(
			REPO,
			repo("a/sea", { "package.json": manifest({ label: "Sea", path: "s.tmTheme" }), "s.tmTheme": plist }),
		);
		assert.equal(themesOf(answer)[0]?.palette.background, "#123456");
	});

	it("can't build on itself, on too many, or on one outside the repo", async () => {
		assert.equal(await single({ "main.json": { include: "b.json" }, "b.json": { include: "main.json" } }), "badFile");
		const chain = Object.fromEntries(
			Array.from({ length: 20 }, (_, index) => [`${index}.json`, { include: `${index + 1}.json` }]),
		);
		assert.equal(await single({ "main.json": { include: "0.json" }, ...chain }), "badFile");
		assert.equal(await single({ "main.json": { include: "../../b/x.json" } }), "badFile");
	});

	it("that is broken says so, however it is", async () => {
		assert.equal(await single({ "main.json": "nothing" }), "badFile");
		assert.equal(await single({ "main.json": { name: "a package" } }), "badFile");
		assert.equal(await single({ "main.json": theme("#000000", { tokenColors: "x.tmTheme" }) }), "missingFile");
		assert.equal(
			await single({ "main.json": theme("#000000", { tokenColors: "x.tmTheme" }), "x.tmTheme": "<dict><array>" }),
			"badFile",
		);
		// Searched again from each quote, comment or tag, these would take minutes.
		for (const part of ['\\"', '"\\"', "/*", ",  ", "<dict>", "<key>", "<!--"]) {
			const long = part.repeat(900_000 / part.length);
			assert.equal(await single({ "main.json": long }), "badFile");
			assert.equal(await single({ "main.json": theme("#000000", { tokenColors: "x" }), x: long }), "badFile");
		}
	});
});

describe("what goes wrong", () => {
	it("is said for each", async () => {
		const source = listed("https://github.com/a/sea");
		assert.equal(await problem("https://example.com/a"), "notLink");
		assert.equal(await problem(ITEM, { [MARKETPLACE]: { results: [{ extensions: [] }] } }), "noExtension");
		assert.equal(await problem(ITEM, { [MARKETPLACE]: 500 }), "marketplaceAway");
		assert.equal(await problem(ITEM, { [MARKETPLACE]: new Error("offline") }), "marketplaceAway");
		assert.equal(await problem(ITEM, source), "noExtension");
		assert.equal(await problem(ITEM, source, { [PACKAGE]: 500 }), "marketplaceAway");
		assert.equal(await problem(ITEM, source, { [PACKAGE]: "not a zip" }), "badPackage");
		assert.equal(await problem(ITEM, source, published({ "package.json": {} })), "noThemes");
		assert.equal(await problem(REPO), "noRepo");
		assert.equal(await problem(REPO, tree("a/sea", ["README.md"])), "noThemes");
		assert.equal(await problem(REPO, { [LIST]: 403 }), "limited");
		assert.equal(await problem(REPO, repo("a/sea", { "package.json": 500 })), "githubAway");
		assert.equal(await problem(REPO, repo("a/sea", { "package.json": new Error("offline") })), "githubAway");
		// As with themes built only when they are published.
		assert.equal(
			await problem(REPO, repo("a/sea", { "package.json": manifest({ label: "Sea", path: "built.json" }) })),
			"missingFile",
		);
	});

	it("includes a file too large, which isn't read to its end", async () => {
		let sent = 0;
		const endless = new ReadableStream({
			pull: (controller) => {
				sent += 1;
				controller.enqueue(new Uint8Array(100_000));
			},
		});
		assert.equal(await problem(REPO, repo("a/sea", { "package.json": new Response(endless) })), "tooBig");
		assert.ok(sent < 20);
	});

	it("includes an install that takes too long", async () => {
		const never = (_url: string, init: RequestInit) =>
			new Promise<Response>((_, reject) => {
				init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
			});
		// Keeps the test alive: an `AbortSignal.timeout` alone doesn't.
		const alive = setTimeout(() => {}, 5000);
		assert.deepEqual(await installFrom(never, REPO, AbortSignal.timeout(20)), {
			kind: "problem",
			problem: "githubAway",
		});
		clearTimeout(alive);
	});
});

describe("file icons", () => {
	const iconThemes = [
		{ id: "waves", label: "%waves%", path: "./icons.json" },
		{ id: "../up", path: "./icons.json" },
		{ id: "out", path: "../../icons.json" },
	];
	const productIconThemes = [{ id: "lines", label: "Lines", path: "./lines.json" }];
	const offer = { kind: "file", extension: "A.Sea", theme: "waves", name: "Waves" };
	const lines = { kind: "interface", extension: "A.Sea", theme: "lines", name: "Lines" };

	it("are named beside an extension's themes", async () => {
		const { answer } = await read(
			ITEM,
			listed("https://github.com/a/sea"),
			repo("a/sea", {
				"package.json": {
					...manifest(),
					contributes: { themes: [{ label: "Sea", path: "sea.json" }], iconThemes, productIconThemes },
				},
				"package.nls.json": { waves: "Waves" },
				"sea.json": theme("#102030"),
			}),
		);
		assert.ok(answer.kind === "themes");
		assert.equal(answer.themes.length, 1);
		assert.deepEqual(answer.icons, [offer, lines]);
	});

	it("are enough on their own, from a repo too", async () => {
		const files = {
			"package.json": { publisher: "A", name: "Sea", contributes: { iconThemes } },
			"package.nls.json": { waves: "Waves" },
		};
		for (const { answer } of [await read(ITEM, listed(), published(files)), await read(REPO, repo("a/sea", files))])
			assert.deepEqual(answer.kind === "themes" && [answer.themes, answer.icons], [[], [offer]]);
	});
});

// A manifest and its files made into a set: what is kept, what is left out, and what a hostile one can't do.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type Pack, readPack } from "../../src/icons/pack.ts";
import { ProblemError } from "../../src/install/problem.ts";

const SVG = "<svg/>";

/** The set of a package with `files`, and every path that was read. */
function read(manifest: object, files: Readonly<Record<string, string>> = {}) {
	const all: Record<string, string> = { "dist/icons.json": JSON.stringify(manifest), ...files };
	const asked: string[] = [];
	const pack = () =>
		readPack((path, most) => {
			asked.push(path);
			const file = Object.hasOwn(all, path) ? Buffer.from(all[path]!) : undefined;
			if (file !== undefined && file.length > most) throw new ProblemError("tooBig");
			return file;
		}, "dist/icons.json");
	return { asked, pack };
}

const problem = (made: () => Pack) => {
	try {
		made();
	} catch (error) {
		assert.ok(error instanceof ProblemError, String(error));
		return error.problem;
	}
	return undefined;
};

it("keeps the icons in use, each file once, with names in lower case", () => {
	const { pack, asked } = read(
		{
			iconDefinitions: {
				ts: { iconPath: "../icons/file_ts.svg" },
				same: { iconPath: "./../icons/file_ts.svg" },
				png: { iconPath: "../icons/a.PNG" },
				unused: { iconPath: "../icons/unused.svg" },
			},
			file: "png",
			fileNames: { "Main.TS": "ts", ".github\\Bot.yml": "same" },
			fileExtensions: { ts: "same" },
			light: { fileExtensions: { ts: "ts", js: "png" } },
		},
		{ "icons/file_ts.svg": SVG, "icons/a.PNG": "png", "icons/unused.svg": SVG },
	);
	const { icons, dark, light } = pack();
	assert.deepEqual(icons, [
		{ name: "file_ts", kind: "image", type: "image/svg+xml", text: SVG },
		{ name: "a", kind: "image", type: "image/png", data: Buffer.from("png").toString("base64") },
	]);
	assert.deepEqual(dark.fileNames, [
		["main.ts", 0],
		[".github/bot.yml", 0],
	]);
	assert.equal(dark.file, 1);
	// Only what light mode has another icon for.
	assert.deepEqual(light.fileExtensions, [["js", 1]]);
	assert.deepEqual(asked, ["dist/icons.json", "icons/file_ts.svg", "icons/a.PNG"]);
});

it("reads the characters of a font", () => {
	const { pack } = read(
		{
			fonts: [{ id: "seti", src: [{ path: "./gone.woff2" }, { path: "./seti.woff" }], size: "150%", weight: "x;y" }],
			iconDefinitions: {
				a: { fontCharacter: "\\E001", fontColor: "#519aba" },
				b: { fontCharacter: "b", fontColor: "red;}", fontSize: "16px", fontId: "seti" },
				none: { fontCharacter: "\\D800" },
				other: { fontCharacter: "x", fontId: "other" },
			},
			fileExtensions: { a: "a", b: "b", none: "none", other: "other" },
		},
		{ "dist/seti.woff": "font" },
	);
	const { icons, fonts } = pack();
	assert.deepEqual(icons, [
		{ name: "a", kind: "glyph", font: 0, character: "\ue001", color: "#519aba", size: 19.5 / 16 },
		{ name: "b", kind: "glyph", font: 0, character: "b", size: 1 },
	]);
	assert.deepEqual(fonts, [
		{ type: "font/woff", weight: "normal", style: "normal", data: Buffer.from("font").toString("base64") },
	]);
});

it("reads nothing outside the package, and no file that is no picture", () => {
	const { pack, asked } = read(
		{
			iconDefinitions: {
				up: { iconPath: "../../../etc/passwd.svg" },
				page: { iconPath: "page.html" },
				url: { iconPath: "https://example.com/a.svg" },
				number: { iconPath: 4 },
				good: { iconPath: "good.svg" },
			},
			fileExtensions: { up: "up", page: "page", url: "url", number: "number", none: "toString", good: "good" },
		},
		{ "dist/good.svg": SVG, "dist/page.html": "<script>" },
	);
	assert.deepEqual(pack().dark.fileExtensions, [["good", 0]]);
	assert.deepEqual(asked, ["dist/icons.json", "dist/https:/example.com/a.svg", "dist/good.svg"]);
});

it("refuses what is no icon set, or too large", () => {
	assert.equal(problem(read({}).pack), "badIcons");
	assert.equal(problem(read({ iconDefinitions: {} }).pack), "badIcons");
	const one = { iconDefinitions: { a: { iconPath: "a.svg" } }, file: "a" };
	assert.equal(problem(read(one, { "dist/a.svg": "x".repeat(300_001) }).pack), "tooBig");
	const names = Object.fromEntries(Array.from({ length: 20_001 }, (_, at) => [`n${at}`, "a"]));
	assert.equal(problem(read({ ...one, fileNames: names }, { "dist/a.svg": SVG }).pack), "tooBig");
	const many = Object.fromEntries(Array.from({ length: 80 }, (_, at) => [`n${at}`, { iconPath: `${at}.svg` }]));
	const files = Object.fromEntries(Object.keys(many).map((_, at) => [`dist/${at}.svg`, "x".repeat(290_000)]));
	const used = Object.fromEntries(Object.keys(many).map((name) => [name, name]));
	assert.equal(problem(read({ iconDefinitions: many, fileNames: used }, files).pack), "tooBig");
});

// Interface icons: the table against the installed Pi Roam, drawings read from fonts, sets, and the rules made of them.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ProblemError } from "../../src/install/problem.ts";
import { drawingNamed, interfaceCss } from "../../src/interface-icons/css.ts";
import { CODICONS, STARTS } from "../../src/interface-icons/drawings.ts";
import { outlinesOf } from "../../src/interface-icons/font-outlines.ts";
import { INVITE, LAYERS, MATCHES, UNMATCHED } from "../../src/interface-icons/matches.ts";
import { readInterfacePack } from "../../src/interface-icons/pack.ts";
import { BY_LOOKS, BY_MEANING } from "../../src/interface-icons/session-matches.ts";
import { ICON_WORDS } from "../../src/row-icons/icon-words.ts";
import { fakeFont, joined, square } from "./fake-font.ts";
import { DRAWINGS, sourceOf, startsOf, usedIcons } from "./pi-icons.ts";

it("knows each of Pi Roam's icons by how the installed package draws it", () => {
	const names = Object.keys(MATCHES);
	const installed = new Map(startsOf(names));
	const redrawn = names.filter((name) => STARTS[name]?.join() !== installed.get(name)?.join());
	assert.deepEqual(redrawn, [], "Pi Roam draws these another way now: run scripts/make-codicons.ts");
});

it("has every icon Pi Roam uses, matched or not", () => {
	const known = new Set([...Object.keys(MATCHES), ...UNMATCHED]);
	const missing = [...usedIcons()].filter((name) => !known.has(name));
	assert.deepEqual(missing, [], "Pi Roam uses these too now: add them to src/interface-icons/matches.ts");
	assert.deepEqual(
		UNMATCHED.filter((name) => name in MATCHES),
		[],
	);
});

it("knows the icons Pi Roam draws itself, and takes no other for one of them", () => {
	const drawn = { "coding/rail-things-icons.tsx": Object.keys(LAYERS), "coding/share-glyph.tsx": [INVITE] };
	for (const [file, starts] of Object.entries(drawn))
		for (const start of starts) {
			assert.ok(sourceOf(file).includes(`"${start}`), `Pi Roam draws ${file} another way now: see matches.ts`);
			assert.ok(![...DRAWINGS.values()].some(({ path }) => path.startsWith(start)), start);
		}
});

it("has a drawing of its own for each match, for sessions too, and none beside what can be drawn", () => {
	const names = [...Object.values(MATCHES), ...Object.values(BY_MEANING)].map(([first]) => first);
	const wanted = new Set([...names, ...Object.values(BY_LOOKS), ...Object.values(LAYERS)]);
	assert.deepEqual(new Set(Object.keys(CODICONS)), wanted);
	for (const [name, drawing] of Object.entries(CODICONS)) assert.equal(drawingNamed([name], {}), drawing, name);
});

it("matches each session icon once, by the page's table or by its own", () => {
	const ids = ICON_WORDS.map(([id]) => id);
	const own = [...Object.keys(BY_MEANING), ...Object.keys(BY_LOOKS)];
	assert.deepEqual(
		own.filter((id) => !ids.includes(id) || id in MATCHES),
		[],
	);
	assert.equal(new Set(own).size, own.length);
});

it("reads the drawings of a font, plain or packed", () => {
	const font = {
		a: [square(0, 0, 100)],
		// Bends without a point on the line between them, in a contour that starts with one.
		b: [
			[
				[0, 50, false],
				[50, 100, false],
				[100, 50, false],
				[50, 0, false],
			],
		],
		c: joined(1, 1, [50, 50]),
	} as const;
	for (const packed of [{}, { woff: true }, { woff2: true }]) {
		const outlines = outlinesOf(fakeFont(font, packed));
		const drawing = (character: string) => outlines?.(character.codePointAt(0)!);
		assert.equal(drawing("a"), "M0 0l0-960l960 0l0 960l-960 0Z");
		assert.equal(drawing("b"), "M240 -240q-240-240 0-480q240-240 480 0q240 240 0 480q-240 240-480 0Z");
		assert.equal(drawing("c"), "M0 0l0-960l960 0l0 960l-960 0ZM480 -480l0-480l480 0l0 480l-480 0Z");
		assert.equal(drawing("d"), undefined);
	}
});

it("gives up on fonts of other kinds, damaged ones, and glyphs made of themselves", () => {
	const good = fakeFont({ a: [square(0, 0, 100)] });
	for (const bytes of [
		Buffer.alloc(0),
		Buffer.from("OTTO and more"),
		Buffer.from("wOF2"),
		good.subarray(0, 60),
		fakeFont({}, { tables: { hhea: Buffer.alloc(4) } }),
	])
		assert.equal(outlinesOf(bytes), undefined);
	assert.equal(outlinesOf(fakeFont({ a: joined(1, 1, [0, 0]) }))?.(97), undefined);
	assert.equal(outlinesOf(fakeFont({ a: Buffer.from([0, 9, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255]) }))?.(97), undefined);
	// Every way to change a sound one ends.
	for (const sound of [good, fakeFont({ a: joined(1, 1, [0, 0]), b: [square(0, 0, 9)] }, { woff2: true })])
		for (let at = 0; at < sound.length; at += 1) {
			const broken = Buffer.from(sound);
			broken[at] = 255;
			outlinesOf(broken)?.(97);
		}
});

it("keeps a set's drawings for the names it is asked for, from files inside the package", () => {
	const asked: string[] = [];
	const files: Record<string, Buffer> = {
		"t/icons.json": Buffer.from(
			JSON.stringify({
				fonts: [
					{ id: "out", src: [{ path: "../../out.ttf" }] },
					{ id: "f", src: [{ path: "./f.ttf" }] },
				],
				iconDefinitions: {
					close: { fontCharacter: "\\0061" },
					add: { fontCharacter: "a", fontId: "out" },
					search: { fontCharacter: "z", fontId: "f" },
					other: { fontCharacter: "a" },
				},
			}),
		),
		"t/f.ttf": fakeFont({ a: [square(0, 0, 100)] }),
	};
	const read = (path: string) => {
		asked.push(path);
		return files[path];
	};
	assert.deepEqual(Object.keys(readInterfacePack(read, "t/icons.json").drawings), ["close"]);
	assert.deepEqual(asked, ["t/icons.json", "t/f.ttf"]);
	const problem = (path: string) => {
		try {
			readInterfacePack(read, path);
		} catch (error) {
			assert.ok(error instanceof ProblemError);
			return error.problem;
		}
		return undefined;
	};
	assert.equal(problem("t/none.json"), "notInExtension");
	files["t/icons.json"] = Buffer.from(`{ "iconDefinitions": { "close": { "fontCharacter": "a" } } }`);
	assert.equal(problem("t/icons.json"), "badIcons");
	files["t/icons.json"] = Buffer.from(`{ "iconDefinitions": { "symbol-class": { "fontCharacter": "a" } } }`);
	assert.equal(problem("t/icons.json"), "noInterfaceIcons");
});

it("draws a set's icons, VS Code's where it has none, and nothing that is no drawing", () => {
	const drawing = "M0 0l0-960 960 0Z";
	const css = interfaceCss({ close: drawing, gear: drawing, add: `M0"){}*{}` }, "path");
	const ruleOf = (icon: string) => css.split("\n").find((rule) => rule.includes(`"${STARTS[icon]![0]}"`));
	assert.equal(ruleOf("close"), `svg>path[d^="${STARTS.close![0]}"]{d:path("${drawing}")}`);
	// Its second name.
	assert.ok(ruleOf("settings")?.includes(drawing));
	assert.ok(ruleOf("search")?.includes(CODICONS.search!));
	assert.equal(ruleOf("add"), undefined);
	// An icon in a box of 20.
	assert.ok(ruleOf("auto-awesome")?.endsWith("transform:scale(0.020833333333333332) translateY(960px)}"));
	// Those Pi Roam draws itself: with the set's person, and always VS Code's layers.
	assert.ok(css.includes(`svg>path[d^="${INVITE}"]{d:path("${CODICONS["person-add"]}");fill:currentColor`));
	for (const [start, name] of Object.entries(LAYERS))
		assert.ok(css.includes(`svg>path[d^="${start}"]{d:path("${CODICONS[name]}")}`), name);
	assert.ok(css.startsWith("@media not (forced-colors:active){"));
	const masks = interfaceCss({ close: drawing }, "mask");
	assert.ok(masks.includes(`svg:has(>path[d^="${STARTS.close![0]}"]){`));
	assert.ok(!masks.includes("d:path"));
});

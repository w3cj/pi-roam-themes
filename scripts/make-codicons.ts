// Writes `src/interface-icons/drawings.ts`: how to know each of Pi Roam's icons that `matches.ts` has, from the
// installed icon package, and VS Code's drawings for them, from the npm package `@vscode/codicons`.
//
//   npm pack @vscode/codicons && tar xzf vscode-codicons-*.tgz
//   node scripts/make-codicons.ts package/dist

import { readFileSync, writeFileSync } from "node:fs";
import { BOX } from "../src/interface-icons/box.ts";
import { outlinesOf } from "../src/interface-icons/font-outlines.ts";
import { MATCHES } from "../src/interface-icons/matches.ts";
import { BY_LOOKS, BY_MEANING } from "../src/interface-icons/session-matches.ts";
import { startsOf } from "../test/interface-icons/pi-icons.ts";

const folder = process.argv[2] ?? "package/dist";
const outlines = outlinesOf(readFileSync(`${folder}/codicon.ttf`));
if (outlines === undefined) throw new Error("the font can't be read");
const codes = new Map(
	[...readFileSync(`${folder}/codicon.css`, "utf8").matchAll(/\.codicon-([\w-]+):before \{ content: "\\(\w+)"/g)].map(
		([, name, code]) => [name!, Number.parseInt(code!, 16)],
	),
);
/** As they were drawn, by one of their names: shorter than what the font has. Those in another box are left to that. */
const drawn = new Map(
	[...readFileSync(`${folder}/codicon.svg`, "utf8").matchAll(/<symbol([^>]*) id="([^"]+)"[^>]*>(.*?)<\/symbol>/gs)]
		.filter(([, about]) => about!.includes('viewBox="0 0 16 16"'))
		.map(([, , name, body]) => [name!, body!]),
);

const ofFont = (name: string) => {
	const path = outlines(codes.get(name) ?? 0);
	if (path === undefined) throw new Error(`no codicon ${name}`);
	return path;
};
const drawingOf = (name: string) => {
	const same = [name, ...[...codes].filter(([, code]) => code === codes.get(name)).map(([other]) => other)];
	const body = drawn.get(same.find((each) => drawn.has(each)) ?? "");
	// One with holes by another rule than paths have here.
	if (body === undefined || body.includes("evenodd")) return ofFont(name);
	return [...body.matchAll(/ d="([^"]+)"/g)].map(([, path]) => inBox(path!)).join("");
};

/** `path` of a box of 16 in one of 960, its top at -960, in whole numbers. */
function inBox(path: string): string {
	const sizes: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
	const scale = BOX / 16;
	const plain = path.replace(/-?[\d.]+e-\d+/g, (number) => Number(number).toFixed(4));
	return [...plain.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)]
		.map(([, command = "", rest = ""], first) => {
			const kind = command.toUpperCase();
			// A path's first place is its own, however it is written. Those right after it are lines.
			const starts = first === 0 && command === "m";
			const absolute = command === kind;
			const values: number[] = [];
			const size = sizes[kind] ?? 0;
			let left = rest;
			while (/\d/.test(left)) {
				// An arc's two switches may stand right before the next number.
				const flag = kind === "A" && [3, 4].includes(values.length % size);
				const found = (flag ? /[01]/ : /-?(?:\d+\.?\d*|\.\d+)/).exec(left);
				if (found === null) break;
				left = left.slice(found.index + found[0].length);
				const place = values.length % size;
				const down = kind === "V" || (kind !== "H" && (kind === "A" ? place === 6 : place % 2 === 1));
				const same = kind === "A" && place >= 2 && place <= 4;
				values.push(
					same
						? Number(found[0])
						: Math.round(Number(found[0]) * scale) -
								((absolute || (starts && values.length < 2)) && down ? BOX : 0),
				);
			}
			const written = (all: readonly number[]) => all.join(" ").replaceAll(" -", "-");
			if (!starts) return command + written(values);
			return `M${written(values.slice(0, 2))}${values.length > 2 ? `l${written(values.slice(2))}` : ""}`;
		})
		.join("");
}

/** The upper `count` of the three layers, moved down to the middle. Each has its own outline, the first also its inside. */
const layers = (count: number, down: number) =>
	ofFont("layers")
		.split("Z")
		.slice(0, count + 1)
		.map((outline) => `${outline.replace(/^M(\d+) (-\d+)/, (_, x, y) => `M${x} ${Number(y) + down}`)}Z`)
		.join("");
const names = [...Object.values(MATCHES), ...Object.values(BY_MEANING)].map(([first]) => first);
const codicons = [...new Set([...names, ...Object.values(BY_LOOKS)])]
	.map((name) => [name, drawingOf(name)] as const)
	.concat([
		["layers-one", layers(1, 185)],
		["layers-two", layers(2, 100)],
	])
	.toSorted(([a], [b]) => (a < b ? -1 : 1));

const record = (entries: Iterable<readonly [string, unknown]>) =>
	JSON.stringify(Object.fromEntries(entries), null, "\t");
writeFileSync(
	new URL("../src/interface-icons/drawings.ts", import.meta.url),
	`// Written by \`scripts/make-codicons.ts\`: change \`matches.ts\` or \`session-matches.ts\` and run it again.

/**
 * How each of Pi Roam's icons begins, which no other icon does, and the side of the box it is drawn in. The test
 * compares them with the installed icon package.
 */
export const STARTS: Readonly<Record<string, readonly [start: string, box: number]>> = ${record(startsOf(Object.keys(MATCHES)))};

/**
 * VS Code's own icons, for the page's and for sessions, in a box of 960 as Pi Roam's. From https://github.com/microsoft/vscode-codicons, by Microsoft,
 * under CC BY 4.0: \`licenses/codicons.txt\`. Each is as it was drawn, in whole numbers.
 */
export const CODICONS: Readonly<Record<string, string>> = ${record(codicons)};
`,
);

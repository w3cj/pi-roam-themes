// Writes `src/row-icons/drawings.ts`: the drawings of the icons in `icon-words.ts`, from the installed icon package. After
// a new icon there, run it again.
//
// With Google's published list of the icons it also says what else Google calls each, to pick words from. Few of them are
// of use as they are: "bar", "data" and "device" would give most sessions a wrong icon.
//
//   curl -o icons.json "https://fonts.google.com/metadata/icons?incomplete=1&key=material_symbols"
//   node scripts/make-line-icons.ts icons.json

import { readFileSync, writeFileSync } from "node:fs";
import { ICON_WORDS } from "../src/row-icons/icon-words.ts";
import { TECHNOLOGIES } from "../src/row-icons/technologies.ts";
import { formsOf } from "../src/row-icons/words.ts";
import { DRAWINGS } from "../test/interface-icons/pi-icons.ts";

const drawings = ICON_WORDS.map(([id]) => {
	const drawing = DRAWINGS.get(id);
	if (drawing?.box !== 960) throw new Error(`no icon ${id}`);
	return [id, drawing.path] as const;
});

writeFileSync(
	new URL("../src/row-icons/drawings.ts", import.meta.url),
	`// Written by \`scripts/make-line-icons.ts\`: change \`icon-words.ts\` and run it again.
//
// Line drawings of Google's Material Symbols, the family Pi Roam's own icons are from, taken from Elanor's icon package.
// Its web API exports only the ones it shows itself, and as components, not as drawings CSS can use. Apache License 2.0:
// \`licenses/material-symbols.txt\`. Each is in a box of 960 above the line.

export const LINE_DRAWINGS: Readonly<Record<string, string>> = ${JSON.stringify(Object.fromEntries(drawings), null, "\t")};
`,
);

const [, , list] = process.argv;
if (list !== undefined) {
	const known = new Set(
		[...ICON_WORDS.map(([, , words]) => words), ...TECHNOLOGIES.map(({ words }) => words)].join(" ").split(" "),
	);
	// Google's answer starts with a line against its use as a script.
	const { icons } = JSON.parse(readFileSync(list, "utf8").replace(/^\)\]\}'/, "")) as {
		icons: { name: string; tags: string[] }[];
	};
	const tags = new Map(icons.map(({ name, tags: own }) => [name.replaceAll("_", "-"), own]));
	for (const [id] of ICON_WORDS) {
		const more = new Set((tags.get(id) ?? []).map((tag) => tag.toLowerCase().replace(/[\s-]/g, "")));
		console.log(`${id}: ${[...more].filter((tag) => !formsOf(tag).some((form) => known.has(form))).join(" ")}`);
	}
}

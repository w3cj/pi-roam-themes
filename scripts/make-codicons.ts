// Writes `src/interface-icons/drawings.ts`: how to know each of Pi Roam's icons that `matches.ts` has, from the
// installed icon package, and VS Code's drawings for them, from the font of the npm package `@vscode/codicons`.
//
//   npm pack @vscode/codicons && tar xzf vscode-codicons-*.tgz
//   node scripts/make-codicons.ts package/dist

import { readFileSync, writeFileSync } from "node:fs";
import { outlinesOf } from "../src/interface-icons/font-outlines.ts";
import { MATCHES } from "../src/interface-icons/matches.ts";
import { startsOf } from "../test/interface-icons/pi-icons.ts";

const folder = process.argv[2] ?? "package/dist";
const outlines = outlinesOf(readFileSync(`${folder}/codicon.ttf`));
if (outlines === undefined) throw new Error("the font can't be read");
const codes = new Map(
	[...readFileSync(`${folder}/codicon.css`, "utf8").matchAll(/\.codicon-([\w-]+):before \{ content: "\\(\w+)"/g)].map(
		([, name, code]) => [name!, Number.parseInt(code!, 16)],
	),
);
const codicons = [...new Set(Object.values(MATCHES).map(([first]) => first))].toSorted().map((name) => {
	const path = outlines(codes.get(name) ?? 0);
	if (path === undefined) throw new Error(`no codicon ${name}`);
	return [name, path] as const;
});

const record = (entries: Iterable<readonly [string, unknown]>) =>
	JSON.stringify(Object.fromEntries(entries), null, "\t");
writeFileSync(
	new URL("../src/interface-icons/drawings.ts", import.meta.url),
	`// Written by \`scripts/make-codicons.ts\`: change \`matches.ts\` and run it again.

/**
 * How each of Pi Roam's icons begins, which no other icon does, and the side of the box it is drawn in. The test
 * compares them with the installed icon package.
 */
export const STARTS: Readonly<Record<string, readonly [start: string, box: number]>> = ${record(startsOf(Object.keys(MATCHES)))};

/**
 * VS Code's own icons, in a box of 960 as Pi Roam's. From https://github.com/microsoft/vscode-codicons, by Microsoft,
 * under CC BY 4.0: \`licenses/codicons.txt\`. Each is as its font has it.
 */
export const CODICONS: Readonly<Record<string, string>> = ${record(codicons)};
`,
);

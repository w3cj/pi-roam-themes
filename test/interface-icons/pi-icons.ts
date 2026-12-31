// Pi Roam's icons as the installed packages have them: their drawings, and which of them it uses.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MATCHES } from "../../src/interface-icons/matches.ts";

const PACKAGES = fileURLToPath(new URL("../../node_modules/@earendil-works/", import.meta.url));
const ICONS = join(PACKAGES, "elanor-icons-react/dist");

/** Shorter ones would be like the start of a drawing of someone else's. */
const SHORTEST = 16;

type Drawing = { readonly box: number; readonly path: string };

/** Every icon of the package, some 4,000. */
export const DRAWINGS: ReadonlyMap<string, Drawing> = new Map(
	readdirSync(ICONS).flatMap((file) => {
		if (!file.endsWith(".js")) return [];
		const found = /createIcon\("\w+", "[\d. -]+ ([\d.]+)", "([^"]+)"/.exec(readFileSync(join(ICONS, file), "utf8"));
		return found === null ? [] : [[file.slice(0, -3), { box: Number(found[1]), path: found[2]! }] as const];
	}),
);

/** For each of `names` the shortest start of its drawing that no icon with another match has. */
export function startsOf(names: readonly string[]): [string, [start: string, box: number]][] {
	return names.map((name) => {
		const own = DRAWINGS.get(name);
		if (own === undefined) throw new Error(`Pi Roam's icon package has no "${name}" now`);
		const others = [...DRAWINGS].filter(
			([other, { path }]) => path !== own.path && MATCHES[other]?.[0] !== MATCHES[name]?.[0],
		);
		let length = SHORTEST;
		while (length < own.path.length && others.some(([, { path }]) => path.startsWith(own.path.slice(0, length))))
			length += 1;
		return [name, [own.path.slice(0, length), own.box]];
	});
}

/** The icons that Pi Roam and Elanor's own components import. */
export function usedIcons(): ReadonlySet<string> {
	const used = new Set<string>();
	for (const folder of ["pi-roam/plugins", "pi-roam/src", "elanor-react/dist", "elanor-markdown/dist"])
		for (const file of readdirSync(join(PACKAGES, folder), { recursive: true, encoding: "utf8" })) {
			if (!/\.(js|tsx?)$/.test(file)) continue;
			const text = readFileSync(join(PACKAGES, folder, file), "utf8");
			for (const [, name] of text.matchAll(/elanor-icons-react\/([\w-]+)/g)) used.add(name!);
		}
	return used;
}

/** The text of a file of Pi Roam's plugins. */
export const sourceOf = (file: string): string => readFileSync(join(PACKAGES, "pi-roam/plugins", file), "utf8");

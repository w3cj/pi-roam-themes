// Which icon a name has, in VS Code's order: its whole name, the longest ending it has, its language, then the icon of
// any file. A folder has its name's icon, or any folder's.

import type { Found } from "./contract.ts";
import { languageOf } from "./languages.ts";
import type { Pack, Side } from "./pack.ts";

export const NO_ICON = -1;

type Maps = { readonly [K in keyof Side]: Side[K] extends [string, number][] ? ReadonlyMap<string, number> : Side[K] };

/** A set in one mode, ready to be asked. */
export type Lookup = (name: string, folder: boolean) => Found;

export function lookupIn({ dark, light }: Pack, inLight: boolean): Lookup {
	const map = (key: "fileNames" | "fileExtensions" | "languageIds" | "folderNames" | "folderNamesExpanded") =>
		new Map(inLight ? [...dark[key], ...light[key]] : dark[key]);
	const rest = inLight ? { ...dark, ...light } : dark;
	const sets: Maps = {
		fileNames: map("fileNames"),
		fileExtensions: map("fileExtensions"),
		languageIds: map("languageIds"),
		folderNames: map("folderNames"),
		folderNamesExpanded: map("folderNamesExpanded"),
	};
	const file = rest.file ?? NO_ICON;
	const folder = rest.folder ?? NO_ICON;
	const open = rest.folderExpanded ?? folder;
	const filePaths = pathsIn(sets.fileNames);
	const folderPaths = pathsIn(sets.folderNames);

	const ofFile = (name: string) =>
		sets.fileNames.get(name) ??
		endingsOf(name).reduce<number | undefined>(
			(found, ending) => found ?? sets.fileExtensions.get(ending),
			undefined,
		) ??
		sets.languageIds.get(languageOf(name) ?? "") ??
		file;
	const ofFolder = (name: string) => {
		const own = sets.folderNames.get(name);
		return { icon: own ?? folder, open: sets.folderNamesExpanded.get(name) ?? rest.folderExpanded ?? own ?? open };
	};

	return (name, isFolder) => {
		const lower = name.toLowerCase();
		const under = (isFolder ? folderPaths : filePaths).get(lower)?.map((parent) => {
			const path = `${parent}/${lower}`;
			if (isFolder) return { folder: parent, ...ofFolder(path) };
			const icon = sets.fileNames.get(path) ?? NO_ICON;
			return { folder: parent, icon, open: icon };
		});
		const icon = isFolder ? ofFolder(lower) : { icon: ofFile(lower), open: ofFile(lower) };
		return under === undefined ? icon : { ...icon, under };
	};
}

/** What follows each dot of `name`, the longest first. */
export function endingsOf(name: string): string[] {
	const endings: string[] = [];
	for (let dot = name.indexOf("."); dot >= 0; dot = name.indexOf(".", dot + 1)) endings.push(name.slice(dot + 1));
	return endings;
}

/** The names in `map` that are given with folders before them, by their last part. */
function pathsIn(map: ReadonlyMap<string, number>): ReadonlyMap<string, string[]> {
	const paths = new Map<string, string[]>();
	for (const key of map.keys()) {
		const cut = key.lastIndexOf("/");
		if (cut <= 0) continue;
		const name = key.slice(cut + 1);
		paths.set(name, [...(paths.get(name) ?? []), key.slice(0, cut)]);
	}
	// The longest last: it says the most.
	return new Map([...paths].map(([name, parents]) => [name, parents.toSorted((a, b) => a.length - b.length)]));
}

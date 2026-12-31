// A set of interface icons ("product icon theme") as the server keeps it: a drawing for each of VS Code's icons that
// stands for one of Pi Roam's. The set's fonts are read here and not kept.

import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { characterOf, type ReadBytes } from "../icons/pack.ts";
import { folderOf, pathIn } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";
import { type Outlines, outlinesOf } from "./font-outlines.ts";
import { MATCHES } from "./matches.ts";
import { BY_MEANING } from "./session-matches.ts";

/** Drawings by VS Code's names, in a box of 960. */
export type InterfacePack = { readonly drawings: Readonly<Record<string, string>> };

/** Every name a set is asked for. */
const WANTED = new Set([...Object.values(MATCHES), ...Object.values(BY_MEANING)].flat());

const MOST_MANIFEST = 2_000_000;
const MOST_FONT = 2_000_000;
const MOST_FONTS = 10;
/** Of one drawing, in characters: the longest of VS Code's own has 3,000. */
const MOST_DRAWING = 20_000;

/** The set whose manifest is at `path`. */
export function readInterfacePack(read: ReadBytes, path: string): InterfacePack {
	const bytes = read(path, MOST_MANIFEST);
	if (bytes === undefined) throw new ProblemError("notInExtension");
	const manifest = parseJson(bytes.toString());
	if (!isRecord(manifest) || !isRecord(manifest.iconDefinitions)) throw new ProblemError("badIcons");
	const { iconDefinitions } = manifest;
	const fonts = fontsOf(manifest.fonts, (file) => {
		const target = pathIn(folderOf(path), file);
		return target === undefined ? undefined : read(target, MOST_FONT);
	});
	const drawings = [...WANTED].flatMap((name): [string, string][] => {
		const definition = Object.hasOwn(iconDefinitions, name) ? iconDefinitions[name] : undefined;
		if (!isRecord(definition)) return [];
		const { fontId, fontCharacter } = definition;
		const font = typeof fontId === "string" ? fonts.get(fontId) : fonts.values().next().value;
		const drawing = font?.(characterOf(fontCharacter)?.codePointAt(0) ?? 0);
		return drawing === undefined || drawing.length > MOST_DRAWING ? [] : [[name, drawing]];
	});
	if (drawings.length > 0) return { drawings: Object.fromEntries(drawings) };
	// Some sets have only the signs beside code, such as a function's.
	const some = [...WANTED].some((name) => Object.hasOwn(iconDefinitions, name));
	throw new ProblemError(some ? "badIcons" : "noInterfaceIcons");
}

/** The set's fonts by its names for them, each from the first of its files that can be read. */
function fontsOf(listed: unknown, take: (file: string) => Buffer | undefined): ReadonlyMap<string, Outlines> {
	const fonts = new Map<string, Outlines>();
	for (const font of Array.isArray(listed) ? listed.filter(isRecord).slice(0, MOST_FONTS) : [])
		for (const source of Array.isArray(font.src) ? font.src.filter(isRecord).slice(0, 5) : []) {
			const data = typeof source.path === "string" ? take(source.path) : undefined;
			const outlines = data === undefined ? undefined : outlinesOf(data);
			if (outlines === undefined) continue;
			fonts.set(String(font.id), outlines);
			break;
		}
	return fonts;
}

// A theme read with the files it builds on, merged as VS Code does: the included file first, then the theme's own
// colours over its colours and the theme's own code rules after its rules.

import { convertTheme, isRecord, parseJson } from "../convert/vscode-theme.ts";
import type { Mode, Palette } from "../palette.ts";
import { folderOf, pathIn } from "./link.ts";
import { parsePlist } from "./plist.ts";
import { ProblemError } from "./problem.ts";

/** A file's text by its path from the repo's root; `undefined`: there is none. */
export type ReadFile = (path: string) => Promise<string | undefined>;

export type LoadedTheme = { readonly name: string | undefined; readonly mode: Mode; readonly palette: Palette };

/** The most files a theme builds on, one including the next. */
const MOST_DEEP = 10;

/** The theme in the file at `path`; `mode` is what its extension says it is, before what the file says. */
export async function loadTheme(read: ReadFile, path: string, mode?: Mode): Promise<LoadedTheme> {
	const file = await merged(read, path, []);
	const theme = convertTheme(mode === undefined ? file : { ...file, type: mode });
	if (theme.kind === "problem") throw new ProblemError("badFile");
	return theme;
}

async function merged(read: ReadFile, path: string, before: readonly string[]): Promise<Record<string, unknown>> {
	if (before.includes(path) || before.length > MOST_DEEP) throw new ProblemError("badFile");
	const text = await read(path);
	if (text === undefined) throw new ProblemError("missingFile");
	const file = /\.jsonc?$/i.test(path) ? parseJson(text) : parsePlist(text);
	if (!isRecord(file)) throw new ProblemError("badFile");
	/** A file this one names, merged itself; nothing when it names none. */
	const beside = async (name: unknown): Promise<Record<string, unknown>> => {
		if (typeof name !== "string") return {};
		const target = pathIn(folderOf(path), name);
		if (target === undefined) throw new ProblemError("badFile");
		return merged(read, target, [...before, path]);
	};
	const base = await beside(file.include);
	const tokens = await beside(file.tokenColors);
	return {
		...base,
		...file,
		// The included theme's own name would mislead.
		name: file.name,
		colors: { ...record(base.colors), ...record(file.colors) },
		// `settings` is what TextMate, and VS Code's oldest themes, call them.
		tokenColors: [
			...list(base.tokenColors),
			...list(tokens.tokenColors),
			...list(Array.isArray(file.tokenColors) ? file.tokenColors : file.settings),
		],
	};
}

const record = (value: unknown) => (isRecord(value) ? value : {});
const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

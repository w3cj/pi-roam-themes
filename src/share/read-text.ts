// The themes in a text someone pasted, chose or linked to: a VS Code theme's file, or the text of a shared theme.

import type { MessageData } from "@earendil-works/pi-roam/v1";
import { nameFromFile, readTheme } from "../convert/vscode-theme.ts";
import type { FoundTheme } from "../install/install.ts";
import { lineAt } from "../json/read.ts";
import { messages } from "../messages.ts";
import { readOverrides } from "../overrides/read.ts";
import { BROKEN, inWords } from "../overrides/remarks.ts";
import { MOST_THEMES, type ThemeEntry } from "../palette.ts";
import { freeName, isShared, readShared } from "./read-shared.ts";

export type TextThemes =
	| {
			readonly kind: "themes";
			readonly themes: readonly FoundTheme[];
			readonly more: boolean;
			/** Whether it is a person's own theme, which can be called something else. */
			readonly own: boolean;
			/** What there is to know before it is installed. */
			readonly notes: readonly Note[];
	  }
	| { readonly kind: "failed"; readonly why: Note };

/** `line`: of the text, where it is about one. */
export type Note = { readonly text: MessageData; readonly line?: number };

/** More of what isn't used is only counted. */
const MOST_NOTES = 20;

export function readText(text: string, name: string, library: readonly ThemeEntry[]): TextThemes {
	const failed = (why: MessageData, line?: number): TextThemes => ({
		kind: "failed",
		why: { text: why, ...(line === undefined ? {} : { line }) },
	});
	if (!isShared(text)) {
		const read = readTheme(text);
		// Where JSON is broken is told; what is none at all gets other words.
		const { broken } = read.kind === "problem" && /^\s*[{/]/.test(text) ? readOverrides(text) : {};
		if (read.kind === "problem" && read.problem === "notJson" && broken !== undefined)
			return failed(messages.message(BROKEN[broken.problem]), lineAt(text, broken.at));
		if (read.kind === "problem") return failed(messages.message(read.problem));
		const { kind: _, ...theme } = read;
		return { kind: "themes", themes: [{ ...theme, name: read.name ?? name }], more: false, own: false, notes: [] };
	}
	const read = readShared(text, library, name);
	if (read.kind === "broken") return failed(messages.message(BROKEN[read.problem]), read.line);
	if (read.kind === "empty") return failed(messages.message("noColors"));
	// A theme they have stays as it is.
	const taken = library.map((theme) => theme.name);
	const themes = read.themes.map((theme) => {
		const free = freeName(theme.name, taken);
		taken.push(free);
		return { ...theme, name: free };
	});
	return {
		kind: "themes",
		themes,
		more: read.more,
		own: true,
		notes: [
			...(read.workedOut ? [{ text: messages.message("workedOut") }] : []),
			...inWords(read.problems.slice(0, MOST_NOTES)).map(({ line, text: what }) => ({ line, text: what })),
			...(read.problems.length > MOST_NOTES
				? [{ text: messages.message("moreChanges", read.problems.length - MOST_NOTES) }]
				: []),
		],
	};
}

/** The same for several files: those that have themes, or why the first has none. */
export function readFiles(
	files: readonly { readonly name: string; readonly text: string }[],
	untitled: string,
	library: readonly ThemeEntry[],
): TextThemes {
	const all = files.map(({ name, text }) => {
		const plain = nameFromFile(name);
		return readText(text, plain === "" || /^gistfile\d/i.test(plain) ? untitled : plain, library);
	});
	const read = all.flatMap((each) => (each.kind === "themes" ? [each] : []));
	const [first] = all;
	if (read.length === 0) return first ?? { kind: "failed", why: { text: messages.message("noColors") } };
	if (read.length === 1) return read[0]!;
	const taken: string[] = [];
	const themes = read.flatMap((each) =>
		each.themes.map((theme) => {
			const name = freeName(theme.name, taken);
			taken.push(name);
			return { ...theme, name };
		}),
	);
	return {
		kind: "themes",
		themes: themes.slice(0, MOST_THEMES),
		more: themes.length > MOST_THEMES || read.some(({ more }) => more),
		own: false,
		notes: read
			.flatMap(({ notes }) => notes)
			.filter(({ line }) => line === undefined)
			.slice(0, 1),
	};
}

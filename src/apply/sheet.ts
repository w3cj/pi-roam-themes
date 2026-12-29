// The page's one style sheet of theme colours. A constructed sheet, as the page's CSP refuses `<style>`. The sheet this
// browser saw last is kept, and a script in the page's head puts it on before the first paint: without that, each load
// would start in Pi Roam's own colours.

import type { Mode } from "../palette.ts";
import { themesPlugin } from "../plugin.ts";

/** Where the sheet is kept (`localStorage`) and found on the page (a global symbol: the head script has no modules). */
const KEY = themesPlugin.id("sheet");

const SHEET = Symbol.for(KEY);

type Holder = { [SHEET]?: CSSStyleSheet };

/** The head script: the kept sheet, on the page. A browser that refuses any of it starts in Pi Roam's own colours. */
export const HEAD_SCRIPT = `(() => {
	try {
		const css = localStorage.getItem(${JSON.stringify(KEY)});
		if (!css) return;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(css);
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		globalThis[Symbol.for(${JSON.stringify(KEY)})] = sheet;
	} catch {}
})();`;

/** The sheet this browser saw last; empty: none. */
export function keptSheet(): string {
	try {
		return localStorage.getItem(KEY) ?? "";
	} catch {
		return "";
	}
}

/** Keeps `css` for the next page's start. */
export function keepSheet(css: string): void {
	try {
		if (css === "") localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, css);
	} catch {
		// Storage full or refused: the next page starts in Pi Roam's own colours until the preferences answer.
	}
}

/** Puts `css` on the page in place of the sheet before it; empty takes the colours away. */
export function showSheet(css: string): void {
	const holder = globalThis as Holder;
	let sheet = holder[SHEET];
	if (sheet === undefined) {
		if (css === "") return;
		sheet = new CSSStyleSheet();
		holder[SHEET] = sheet;
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
	}
	sheet.replaceSync(css);
	// Terminals and diagrams read the page's colours once and again when this attribute is written: it is written as it is.
	const root = document.documentElement;
	const scheme = root.dataset.colorScheme;
	root.dataset.colorScheme = scheme ?? "";
	if (scheme === undefined) delete root.dataset.colorScheme;
}

/** The mode the page is shown in now. */
export function shownMode(): Mode {
	const chosen = document.documentElement.dataset.colorScheme;
	if (chosen === "dark" || chosen === "light") return chosen;
	return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// The interface icons this browser showed last, kept for the next page, so it starts with them.

import { themesPlugin } from "../plugin.ts";
import type { Drawings } from "./css.ts";

const KEY = themesPlugin.id("interface-icons");

/** `rev`: the set's, or `CODICON_SET`, which has no drawings of its own. */
export type KeptInterface = { readonly rev: string; readonly drawings: Drawings };

export function keptInterface(): KeptInterface | undefined {
	try {
		return (JSON.parse(localStorage.getItem(KEY) ?? "null") as KeptInterface | null) ?? undefined;
	} catch {
		return undefined;
	}
}

/** `undefined` forgets them. */
export function keepInterface(kept: KeptInterface | undefined): void {
	try {
		if (kept === undefined) localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, JSON.stringify(kept));
	} catch {
		// Storage full or refused: the next page starts with Pi Roam's own icons until the server answers.
	}
}

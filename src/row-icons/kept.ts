// The icons of rows this browser saw last, kept for the next page, so the sidebar starts with them.

import { themesPlugin } from "../plugin.ts";
import type { IconRow, SessionIconsChoice } from "./contract.ts";

const KEY = themesPlugin.id("row-icons");
/** Of the pictures, in characters. */
const MOST = 300_000;

export type KeptRows = {
	readonly icons: readonly IconRow[];
	/** The pictures' `data:` URLs by their ids. */
	readonly pictures: readonly (readonly [string, string])[];
	readonly sessions: SessionIconsChoice;
};

export function keptRows(): KeptRows | undefined {
	try {
		return (JSON.parse(localStorage.getItem(KEY) ?? "null") as KeptRows | null) ?? undefined;
	} catch {
		return undefined;
	}
}

export function keepRows({ icons, pictures, sessions }: KeptRows): void {
	let left = MOST;
	const fit = pictures.filter(([, url]) => (left -= url.length) >= 0);
	try {
		localStorage.setItem(KEY, JSON.stringify({ icons, pictures: fit, sessions }));
	} catch {
		// Storage full or refused: the next page's icons come with the server's answer.
	}
}

// The icons this browser saw last, kept for the next page: it shows them with the first files, before the server answers.

import { themesPlugin } from "../plugin.ts";
import type { Found } from "./contract.ts";

const KEY = themesPlugin.id("icons");
/** In characters. A browser gives a page some 5 million for everything. */
const MOST = 600_000;

export type KeptIcons = {
	readonly rev: string;
	readonly light: boolean;
	/** By `keyOf` a name. */
	readonly names: readonly (readonly [string, Found])[];
	/** `data:` URLs. */
	readonly icons: readonly (readonly [number, string])[];
};

export function keptIcons(): KeptIcons | undefined {
	try {
		const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as KeptIcons | null;
		return kept ?? undefined;
	} catch {
		return undefined;
	}
}

/** Keeps the names met last, with their icons, for as many as fit; `undefined` forgets them. */
export function keepIcons(kept: KeptIcons | undefined): void {
	try {
		if (kept === undefined) localStorage.removeItem(KEY);
		else localStorage.setItem(KEY, JSON.stringify(fitting(kept, MOST)));
	} catch {
		// Storage full or refused: the next page starts with Pi Roam's own icons until the server answers.
	}
}

export function fitting({ rev, light, names, icons }: KeptIcons, most: number): KeptIcons {
	const urls = new Map(icons);
	const taken = new Map<number, string>();
	let left = most;
	const fit = names.toReversed().filter(([key, found]) => {
		const wanted = new Set([found, ...(found.under ?? [])].flatMap(({ icon, open }) => [icon, open]));
		const added = [...wanted].flatMap((id) => {
			const url = taken.has(id) ? undefined : urls.get(id);
			return url === undefined ? [] : [[id, url] as const];
		});
		const size = added.reduce((sum, [, url]) => sum + url.length, key.length + 100);
		if (size > left) return false;
		left -= size;
		for (const [id, url] of added) taken.set(id, url);
		return true;
	});
	return { rev, light, names: fit.toReversed(), icons: [...taken] };
}

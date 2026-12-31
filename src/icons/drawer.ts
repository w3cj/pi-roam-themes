// Draws one set's icons on the page while it is picked: it watches for names, asks the server for the icons of those it
// doesn't know, and keeps one style sheet with a rule for each icon and what shows it.

import { type Found, MOST_NAMES, LONGEST_NAME, type SentIcon } from "./contract.ts";
import { DRAWING, rulesFor, type Shown, type Slot } from "./css.ts";
import { IconSheet } from "./icon-sheet.ts";
import { fontFor, iconUrl } from "./icon-url.ts";
import { keepIcons, keptIcons } from "./kept.ts";
import { ownIcon } from "./own-icon.ts";
import type { Font } from "./pack.ts";
import { shownFiles, watchFiles } from "./page-files.ts";

/** The server's side, while the page is linked to it; `undefined` answers: the call failed. */
export type Ask = {
	readonly look: (question: {
		rev: string;
		light: boolean;
		names: { name: string; folder: boolean }[];
		have: number[];
	}) => Promise<{ readonly found: readonly Found[]; readonly icons: readonly SentIcon[] } | undefined>;
	readonly font: (question: { rev: string; font: number }) => Promise<Font | null | undefined>;
};

/**
 * Past these, and twice what the page showed the last time, the sheet starts over with what the page shows: a browser
 * compares each row with every selector.
 */
const MOST_SELECTORS = 3000;
/** How long after the last answer the icons are kept for the next page. */
const KEEP_MS = 1000;

const keyOf = ({ name, folder }: Pick<Shown, "name" | "folder">) => `${folder ? "d" : "f"}${name}`;

export class IconDrawer {
	readonly #rev: string;
	readonly #light: boolean;
	readonly #sheet = new IconSheet();
	readonly #names = new Map<string, Found>();
	readonly #icons = new Map<number, string>();
	readonly #fonts = new Map<number, Promise<FontFace | undefined>>();
	/** Those in the sheet, each with its slot. */
	readonly #selectors = new Set<string>();
	#most = MOST_SELECTORS;
	#ask: Ask | undefined;
	#asking = false;
	#stopped = false;
	#keeping: ReturnType<typeof setTimeout> | undefined;
	readonly #unwatch: () => void;
	/** Files others asked the icons of, that aren't on the page. */
	readonly #wanted = new Set<string>();
	readonly #onLearned: () => void;

	/** `onLearned`: more icons are known. */
	constructor(rev: string, light: boolean, onLearned: () => void) {
		this.#onLearned = onLearned;
		this.#rev = rev;
		this.#light = light;
		const kept = keptIcons();
		if (kept?.rev === rev && kept.light === light) {
			for (const [key, found] of kept.names) this.#names.set(key, found);
			for (const [id, url] of kept.icons) this.#icons.set(id, url);
		}
		this.#clear();
		this.#unwatch = watchFiles(() => this.#draw());
		this.#draw();
	}

	/** The server's side came, or went. */
	connect(ask: Ask | undefined): void {
		this.#ask = ask;
		if (ask !== undefined) this.#draw();
	}

	/** The icon of the first of `files` that the set has its own for; `undefined`: of none, or it isn't known yet. */
	iconOf(files: readonly string[]): string | undefined {
		const { icon, unknown } = ownIcon(files, (name) => this.#names.get(keyOf({ name, folder: false }))?.icon);
		const before = this.#wanted.size;
		for (const name of unknown) this.#wanted.add(name);
		if (this.#wanted.size > before) queueMicrotask(() => this.#draw());
		return icon === undefined ? undefined : this.#icons.get(icon);
	}

	stop(): void {
		this.#stopped = true;
		this.#unwatch();
		clearTimeout(this.#keeping);
		this.#sheet.remove();
	}

	#clear(): void {
		this.#sheet.reset(DRAWING);
		this.#selectors.clear();
	}

	/** The rules for all the page shows; what isn't known is asked for. */
	#draw(): void {
		if (this.#stopped) return;
		const full = this.#selectors.size > this.#most;
		if (full) this.#clear();
		const unknown = new Map<string, { name: string; folder: boolean }>();
		const added = new Map<string, { readonly slot: Slot; icon: number; selectors: string[] }>();
		for (const shown of shownFiles()) {
			const key = keyOf(shown);
			const found = this.#names.get(key);
			if (found === undefined) {
				if (shown.name.length <= LONGEST_NAME) unknown.set(key, { name: shown.name, folder: shown.folder });
				continue;
			}
			for (const { selector, slot, icon } of rulesFor(shown, found)) {
				const own = `${slot} ${selector}`;
				if (this.#selectors.has(own)) continue;
				this.#selectors.add(own);
				const rule = `${slot} ${icon}`;
				const entry = added.get(rule) ?? { slot, icon, selectors: [] };
				entry.selectors.push(selector);
				added.set(rule, entry);
			}
		}
		for (const name of this.#wanted)
			if (!this.#names.has(keyOf({ name, folder: false })))
				unknown.set(keyOf({ name, folder: false }), { name, folder: false });
		for (const { slot, icon, selectors } of added.values()) {
			const url = this.#icons.get(icon);
			if (url !== undefined) this.#sheet.add(slot, url, selectors);
		}
		if (full) this.#most = Math.max(MOST_SELECTORS, this.#selectors.size * 2);
		if (unknown.size > 0) void this.#learn([...unknown.values()].slice(0, MOST_NAMES));
	}

	async #learn(names: { name: string; folder: boolean }[]): Promise<void> {
		const ask = this.#ask;
		if (ask === undefined || this.#asking) return;
		this.#asking = true;
		const answer = await ask.look({ rev: this.#rev, light: this.#light, names, have: [...this.#icons.keys()] });
		await Promise.all((answer?.icons ?? []).map((icon) => this.#keepIcon(icon, ask)));
		this.#asking = false;
		if (answer === undefined || answer.found.length === 0) {
			// It is made again with the next names, or at once when the link is a new one.
			if (this.#ask !== ask) this.#draw();
			return;
		}
		for (const [index, found] of answer.found.entries()) {
			const name = names[index];
			if (name !== undefined) this.#names.set(keyOf(name), found);
		}
		this.#onLearned();
		this.#draw();
		clearTimeout(this.#keeping);
		this.#keeping = setTimeout(
			() => keepIcons({ rev: this.#rev, light: this.#light, names: [...this.#names], icons: [...this.#icons] }),
			KEEP_MS,
		);
	}

	async #keepIcon(icon: SentIcon, ask: Ask): Promise<void> {
		const url = await iconUrl(icon, async (number) => {
			let font = this.#fonts.get(number);
			if (font === undefined) {
				font = ask
					.font({ rev: this.#rev, font: number })
					.then((found) => (found ? fontFor(`cj-themes-icons-${number}`, found) : undefined));
				this.#fonts.set(number, font);
			}
			return font;
		});
		if (url !== undefined) this.#icons.set(icon.id, url);
	}
}

// Draws the icons of the sidebar's rows: the ones the person picked, and for other sessions what their setting gives. It
// watches for rows and their names, and keeps one style sheet with a rule for each row that has an icon.

import { IconSheet } from "../icons/icon-sheet.ts";
import { setIcons } from "../icons/set-icons.ts";
import { shownInterface } from "../interface-icons/shown.ts";
import { MOST_PICTURES, type RowIcon, type SessionIconsChoice } from "./contract.ts";
import { type Look, ROW_DRAWING, rowRule, SESSIONS_IN } from "./css.ts";
import { givenLook } from "./given.ts";
import { keepRows, type KeptRows, keptRows } from "./kept.ts";

const ROW = "[data-coding-row]";
const NAME = "[data-coding-row-name]";

/** The pictures of `ids` as `data:` URLs, by id; `undefined`: the call failed. */
export type AskPictures = (ids: string[]) => Promise<ReadonlyMap<string, string> | undefined>;

export class RowDrawer {
	readonly #sheet = new IconSheet();
	#icons: ReadonlyMap<string, RowIcon>;
	readonly #pictures: Map<string, string>;
	#sessions: SessionIconsChoice;
	/** The rule each row has now, by its workspace. */
	readonly #drawn = new Map<string, string>();
	#ask: AskPictures | undefined;
	#asking = false;
	readonly #observer: MutationObserver;
	readonly #unfollow: readonly (() => void)[];

	constructor() {
		const kept = keptRows();
		this.#icons = byWorkspace(kept?.icons ?? []);
		this.#pictures = new Map(kept?.pictures);
		// Until it is known, no icon shows that the person may have turned off.
		this.#sessions = kept?.sessions ?? "none";
		this.#sheet.reset(ROW_DRAWING);
		this.#indent();
		this.#observer = new MutationObserver((records) => {
			if (records.some(changesRows)) this.#draw();
		});
		this.#observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true });
		this.#unfollow = [setIcons, shownInterface].map((icons) => icons.subscribe(() => this.#draw()));
		this.#draw();
	}

	/** What the server says now. */
	show(icons: KeptRows["icons"], sessions: SessionIconsChoice): void {
		this.#icons = byWorkspace(icons);
		if (sessions !== this.#sessions) {
			this.#sessions = sessions;
			this.#indent();
		}
		this.#draw();
		this.#keep();
	}

	connect(ask: AskPictures | undefined): void {
		this.#ask = ask;
		if (ask !== undefined) this.#draw();
	}

	stop(): void {
		this.#observer.disconnect();
		for (const unfollow of this.#unfollow) unfollow();
		this.#sheet.remove();
	}

	#indent(): void {
		this.#sheet.put("sessions", this.#sessions === "none" ? undefined : SESSIONS_IN);
	}

	#draw(): void {
		const missing = new Set<string>();
		for (const row of document.querySelectorAll<HTMLElement>(ROW)) {
			const workspace = row.dataset.codingRow ?? "";
			const session = isSession(row);
			const look = this.#lookOf(
				workspace,
				session ? (row.querySelector(NAME)?.textContent ?? "") : undefined,
				missing,
			);
			const rule = look === undefined ? undefined : rowRule({ workspace, session }, look);
			if (this.#drawn.get(workspace) === rule) continue;
			this.#sheet.put(workspace, rule);
			if (rule === undefined) this.#drawn.delete(workspace);
			else this.#drawn.set(workspace, rule);
		}
		if (missing.size > 0) void this.#load([...missing].slice(0, MOST_PICTURES));
	}

	/** `name`: a session's; a project without a pick has Pi Roam's folder. */
	#lookOf(workspace: string, name: string | undefined, missing: Set<string>): Look | undefined {
		const icon = this.#icons.get(workspace);
		if (icon === undefined) return name === undefined ? undefined : givenLook(this.#sessions, name);
		if (icon.kind === "line") return icon;
		const url = this.#pictures.get(icon.picture);
		if (url !== undefined) return { kind: "picture", url };
		missing.add(icon.picture);
		return undefined;
	}

	async #load(ids: string[]): Promise<void> {
		if (this.#ask === undefined || this.#asking) return;
		this.#asking = true;
		const found = await this.#ask(ids);
		this.#asking = false;
		// A failed call, or pictures that are gone: asked for again when something changes.
		if (found === undefined || found.size === 0) return;
		for (const [id, url] of found) this.#pictures.set(id, url);
		this.#draw();
		this.#keep();
	}

	#keep(): void {
		const used = new Set(
			[...this.#icons.values()].flatMap((icon) => (icon.kind === "picture" ? [icon.picture] : [])),
		);
		keepRows({
			icons: [...this.#icons].map(([workspace, icon]) => ({ workspace, icon })),
			pictures: [...this.#pictures].filter(([id]) => used.has(id)),
			sessions: this.#sessions,
		});
	}
}

const byWorkspace = (icons: KeptRows["icons"]) => new Map(icons.map(({ workspace, icon }) => [workspace, icon]));

/** A session's row has no icon before its name: nothing, or an arrow alone. Other rows have their kind's. */
function isSession(row: HTMLElement): boolean {
	const lead = row.previousElementSibling;
	return lead === null || (lead.matches("[data-coding-fold]") && lead.childElementCount === 1);
}

/** Whether rows came, or a row's name changed. A message being written changes the page many times a second. */
function changesRows({ type, target, addedNodes }: MutationRecord): boolean {
	const within = target instanceof Element ? target : target.parentElement;
	if (type === "characterData") return within?.closest(NAME) != null;
	if (within?.closest(ROW) != null) return true;
	return [...addedNodes].some(
		(node) => node instanceof Element && (node.matches(ROW) || node.querySelector(ROW) !== null),
	);
}

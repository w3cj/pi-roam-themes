// "Change icon…" in the menu of a session's or a project's row, and what it asks the page for: the picker, which
// `row-icon-hold.tsx` draws.

import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { ShapesIcon } from "@earendil-works/pi-roam/v1/web";
import type { RailAction, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { messages } from "../messages.ts";
import { themesPlugin } from "../plugin.ts";

/** The row the picker is open for. */
export type Asked = { readonly workspace: string; readonly name: string; readonly session: boolean };

let asked: Asked | undefined;
const listeners = new Set<() => void>();

export const askedRow = {
	read: () => asked,
	subscribe: (changed: () => void) => {
		listeners.add(changed);
		return () => listeners.delete(changed);
	},
	set: (next: Asked | undefined) => {
		asked = next;
		for (const changed of listeners) changed();
	},
};

const kindOf = (row: RailRow) => (row.kind === "workspace" ? row.workspaceKind : undefined);

export const changeIcon: RailAction = {
	id: themesPlugin.id("change-icon"),
	title: messages.message("changeIcon"),
	order: 72,
	icon: ShapesIcon,
	appliesTo: (row) => [SessionWorkspace.name, Project.name].some((kind) => kind === kindOf(row)),
	run: async (row) => {
		const { workspace, name } = row;
		void menuClosed().then(() => askedRow.set({ workspace, name, session: kindOf(row) === SessionWorkspace.name }));
	},
};

const MENUS = "[data-coding-menu-sheet],[data-coding-menu],[data-coding-context-menu]";
/** Longer than any menu takes to go. */
const MOST_FRAMES = 60;

/**
 * The menu goes once `run` ended, and takes every sheet above it along and the focus back: the picker opens after that.
 */
async function menuClosed(): Promise<void> {
	for (let frame = 0; frame < MOST_FRAMES; frame += 1) {
		await new Promise(requestAnimationFrame);
		if (document.querySelector(MENUS) === null) return;
	}
}

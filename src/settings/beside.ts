// The settings as a tab of a session, beside its chat: what they change is in sight while it is changed.

import { type Command, DrawIcon, plugin, useCommand } from "@earendil-works/pi-roam/v1/web";
import { closeModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import type { SideCommandsProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useSyncExternalStore } from "react";
import { messages } from "../messages.ts";
import { themesPlugin } from "../plugin.ts";
import type { View } from "./view-route.ts";

export const ThemesPane = plugin("cj.themes").sidePart<View>("pane");

export const OpenBeside: Command = {
	id: themesPlugin.id("open-beside"),
	title: messages.message("openBeside"),
	icon: DrawIcon,
};

type Open = () => void;

/** How to open the tab in each session shown, the latest last: the dialog is drawn outside of them all. */
let openers: readonly Open[] = [];
const listeners = new Set<() => void>();

function setOpeners(next: readonly Open[]): void {
	openers = next;
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** Closes the dialog and opens the tab; `undefined`: no session is shown. */
export function useOpenBeside(): Open | undefined {
	const open = useSyncExternalStore(subscribe, () => openers.at(-1));
	if (open === undefined) return undefined;
	return () => {
		closeModalRoute();
		open();
	};
}

export function BesideCommands({ open }: SideCommandsProps<View>) {
	useCommand(OpenBeside, () => open());
	useEffect(() => {
		const mine = () => open();
		setOpeners([...openers, mine]);
		return () => setOpeners(openers.filter((other) => other !== mine));
	}, [open]);
	return null;
}

// The ways to the settings from the command palette.

import { type Command, DrawIcon, DataObjectIcon, useCommand } from "@earendil-works/pi-roam/v1/web";
import { MeModalRoute, meRoute } from "@earendil-works/pi-roam/v1/web/chrome";
import { openModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { messages } from "../messages.ts";
import { themesPlugin } from "../plugin.ts";
import { type View, viewRoute } from "./view-route.ts";

/** The section's name in the settings' address. */
export const SECTION = "themes";

export const OpenSettings: Command = {
	id: themesPlugin.id("open-settings"),
	title: messages.message("openSettings"),
	icon: DrawIcon,
};

export const EditColors: Command = {
	id: themesPlugin.id("edit-colors"),
	title: messages.message("changes"),
	icon: DataObjectIcon,
};

export function useSettingsCommands(): void {
	const open = (view: View) =>
		openModalRoute(MeModalRoute, [...meRoute.format({ kind: "section", name: SECTION }), ...viewRoute.format(view)]);
	useCommand(OpenSettings, () => open("start"));
	useCommand(EditColors, () => open("colors"));
}

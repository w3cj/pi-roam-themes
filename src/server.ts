// The plugin on the server: the preferences it keeps, the head script that draws the theme from the first frame,
// reading themes from links, looking through vscodethemes.com, the file icon sets people have, and what the agents' tools need.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { PageHeadScripts, serveRequestTypes } from "@earendil-works/pi-roam/v1/server";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { PicksBefore, SWITCHES, ThemesAsk, ThemesToolsKind } from "./agent/contract.ts";
import { HEAD_SCRIPT } from "./apply/sheet.ts";
import { serveSite } from "./browse/server.ts";
import { PickedIcons } from "./icons/contract.ts";
import { keptPopular } from "./icons/popular.ts";
import { serveIcons } from "./icons/server.ts";
import { serveInstall } from "./install/server.ts";
import { PickedInterface } from "./interface-icons/contract.ts";
import { Library, Picked } from "./library/library.ts";
import { Overrides } from "./overrides/contract.ts";
import { themesPlugin } from "./plugin.ts";
import { SessionIcons } from "./row-icons/contract.ts";
import { serveRowIcons } from "./row-icons/server.ts";

const Switches = themesPlugin.thingValue(ThemesToolsKind, "switches", switchesValue(SWITCHES));

export default defineFacet((host, self) => {
	self.contribute(Preferences, [
		Library,
		Picked.dark,
		Picked.light,
		Overrides,
		PickedIcons,
		PickedInterface,
		SessionIcons,
		PicksBefore,
	]);
	self.contribute(PageHeadScripts, { source: HEAD_SCRIPT, when: "always" });
	serveInstall(host);
	const popular = keptPopular();
	serveSite(host, popular);
	serveIcons(host, popular);
	serveRowIcons(host);
	serveToolSwitches(host, ThemesToolsKind, SWITCHES, Switches);
	serveRequestTypes(self, [ThemesAsk]);
});

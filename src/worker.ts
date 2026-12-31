// The plugin where a session's agents run: their tools for the themes of the person who asks, each with a switch.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { switchedTools, switchesTools } from "@earendil-works/pi-roam/v1/worker/harness";
import { SWITCHES, ThemesToolsKind } from "./agent/contract.ts";
import { themesTools } from "./agent/tools.ts";
import { DESCRIPTION, INSTRUCTIONS } from "./agent/words.ts";

export default defineFacet((_host, self) => {
	switchedTools(self, ThemesToolsKind, themesTools);
	switchesTools(self, ThemesToolsKind, {
		description: DESCRIPTION,
		instructions: INSTRUCTIONS,
		names: SWITCHES,
		seed: "Themes",
	});
});

// The plugin on the server: the preferences it keeps, the head script that draws the theme from the first frame,
// reading themes from links, looking through vscodethemes.com, and the file icon sets people have.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { HEAD_SCRIPT } from "./apply/sheet.ts";
import { serveSite } from "./browse/server.ts";
import { PickedIcons } from "./icons/contract.ts";
import { serveIcons } from "./icons/server.ts";
import { serveInstall } from "./install/server.ts";
import { PickedInterface } from "./interface-icons/contract.ts";
import { Library, Picked } from "./library/library.ts";
import { Overrides } from "./overrides/contract.ts";
import { SuggestIcons } from "./row-icons/contract.ts";
import { serveRowIcons } from "./row-icons/server.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [
		Library,
		Picked.dark,
		Picked.light,
		Overrides,
		PickedIcons,
		PickedInterface,
		SuggestIcons,
	]);
	self.contribute(PageHeadScripts, { source: HEAD_SCRIPT, when: "always" });
	serveInstall(host);
	serveSite(host);
	serveIcons(host);
	serveRowIcons(host);
});

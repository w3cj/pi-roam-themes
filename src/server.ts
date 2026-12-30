// The plugin on the server: the preferences it keeps, the head script that draws the theme from the first frame,
// reading themes from links, and looking through vscodethemes.com.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { HEAD_SCRIPT } from "./apply/sheet.ts";
import { serveSite } from "./browse/server.ts";
import { serveInstall } from "./install/server.ts";
import { Library, Picked } from "./library/library.ts";
import { Overrides } from "./overrides/contract.ts";

export default defineFacet((host, self) => {
	self.contribute(Preferences, [Library, Picked.dark, Picked.light, Overrides]);
	self.contribute(PageHeadScripts, { source: HEAD_SCRIPT, when: "always" });
	serveInstall(host);
	serveSite(host);
});

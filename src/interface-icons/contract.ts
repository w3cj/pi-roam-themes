// Which icons the interface has.

import { str } from "@earendil-works/pi-roam/v1";
import { themesPlugin } from "../plugin.ts";

/** VS Code's own icons, which the plugin has with it. */
export const CODICON_SET = "codicons";

/** The set picked, by its `set`, or `CODICON_SET`; empty: Pi Roam's own icons, as is a set that is gone. */
export const PickedInterface = themesPlugin.preference<string>("interface-icons", {
	version: 1,
	schema: str({ max: 500 }),
	default: "",
});

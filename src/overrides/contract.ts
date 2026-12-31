// The person's own colors over their themes, for other plugins to read and write too: a contract (docs/overrides.md),
// whose names and forms stay. The preference is a text: a JSON object, comments and trailing commas allowed, with the two
// names of `read.ts`. Empty: none.

import { type MessageData, str } from "@earendil-works/pi-roam/v1";
import { themesPlugin } from "../plugin.ts";

/** Its name is `cj.themes.color-overrides`. */
export const Overrides = themesPlugin.preference<string>("color-overrides", {
	version: 1,
	schema: str({ max: 100_000 }),
	default: "",
});

/** What a part of a text is left out for, and its line. */
export type Remark = { readonly line: number; readonly text: MessageData };

/** The theme in use, and writing its colors into a text; `undefined`: the text can't be read. */
export type Fill = { readonly name: string; readonly fill: (text: string) => string | undefined };

export type OverrideChecks = {
	/** What a text says that isn't used. For one that can't be read at all, nothing: its reader has told that. */
	readonly check: (text: string) => readonly Remark[];
	/** A hook; `undefined`: no theme is in use. */
	readonly useFill: () => Fill | undefined;
};

/** Tells other plugins of the page what Themes makes of a text; `undefined`: Themes is off. */
export const OverrideChecker = themesPlugin.registry<OverrideChecks, OverrideChecks | undefined>("override-checker", {
	version: 1,
});

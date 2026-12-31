// Which of the settings' pages an address names: the first one, or what follows the section's own part of it.

import type { RouteShape } from "@earendil-works/pi-roam/v1/web";
import { shownMode } from "../apply/sheet.ts";

export const PAGES = [
	"dark",
	"light",
	"create",
	"colors",
	"share",
	"file-icons",
	"interface-icons",
	"add",
	"add-icons",
] as const;
export type View = "start" | (typeof PAGES)[number];

export const viewRoute: RouteShape<View> = {
	parse: ([page, ...rest]) => {
		if (page === undefined) return { value: "start", inner: [] };
		if (rest.length > 0) return undefined;
		// An address from before: themes are now found on the page of their mode.
		if (page === "browse") return { value: shownMode(), inner: [] };
		const value = PAGES.find((each) => each === page);
		return value === undefined ? undefined : { value, inner: [] };
	},
	format: (view) => (view === "start" ? [] : [view]),
};

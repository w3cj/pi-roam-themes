// Reading a link's themes, on the server: the page's CSP lets it reach no other site. The page saves what it answers.

import {
	arr,
	bool,
	lit,
	method,
	obj,
	oneOf,
	opt,
	PersonId,
	Server,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { FoundThemeSchema } from "../palette.ts";
import { themesPlugin } from "../plugin.ts";
import { PROBLEMS } from "./problem.ts";

export const LONGEST_LINK = 2000;

/** An icon set an extension has, still to be added (`src/icons/`). */
export const IconOfferSchema = obj({
	kind: oneOf("file", "interface"),
	/** The extension's full name. */
	extension: str(),
	/** The set's own id there. */
	theme: str(),
	name: str(),
});
export type IconOffer = Static<typeof IconOfferSchema>;

export const ThemeInstall = themesPlugin.remote("install", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: {},
	methods: {
		read: method(
			obj({ link: str({ max: LONGEST_LINK }) }),
			union([
				obj({
					kind: lit("themes"),
					themes: arr(FoundThemeSchema),
					icons: arr(IconOfferSchema),
					about: opt(obj({ id: str(), name: str(), publisher: str() })),
					failed: arr(obj({ problem: oneOf(...PROBLEMS), names: arr(str()) })),
					more: bool(),
				}),
				obj({ kind: lit("files"), files: arr(obj({ name: str(), text: str() })) }),
				obj({ kind: lit("problem"), problem: oneOf(...PROBLEMS) }),
			]),
		),
	},
});

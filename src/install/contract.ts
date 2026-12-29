// Reading a link's themes, on the server: the page's CSP lets it reach no other site. The page saves what it answers.

import { arr, bool, lit, method, obj, oneOf, PersonId, Server, str, union } from "@earendil-works/pi-roam/v1";
import { FoundThemeSchema } from "../palette.ts";
import { themesPlugin } from "../plugin.ts";
import { PROBLEMS } from "./problem.ts";

export const LONGEST_LINK = 2000;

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
					failed: arr(obj({ problem: oneOf(...PROBLEMS), names: arr(str()) })),
					more: bool(),
				}),
				obj({ kind: lit("problem"), problem: oneOf(...PROBLEMS) }),
			]),
		),
	},
});

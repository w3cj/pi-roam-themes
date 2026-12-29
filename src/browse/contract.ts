// Looking through vscodethemes.com, on the server: the page's CSP lets it reach no other site.

import { arr, int, lit, method, obj, oneOf, opt, PersonId, Server, str, union } from "@earendil-works/pi-roam/v1";
import { themesPlugin } from "../plugin.ts";

/** The site's orders, by its own names. */
export const SORTS = ["installs", "trendingWeekly", "updatedAt", "relevance"] as const;
export type Sort = (typeof SORTS)[number];

/** Which themes: dark, light or both. */
export const TONES = ["any", "dark", "light"] as const;
export type Tone = (typeof TONES)[number];

/** How many extensions the site answers at a time. */
export const PAGE = 36;

export const LONGEST_SEARCH = 100;

const SearchSchema = obj({
	text: str({ max: LONGEST_SEARCH }),
	sort: oneOf(...SORTS),
	tone: oneOf(...TONES),
	/** From 1. */
	page: int({ min: 1, max: 1000 }),
});
export type Search = {
	readonly text: string;
	readonly sort: Sort;
	readonly tone: Tone;
	readonly page: number;
};

export type SiteTheme = {
	readonly slug: string;
	readonly name: string;
	readonly background: string;
	readonly picture: string;
};

export type SiteExtension = {
	readonly id: string;
	readonly name: string;
	readonly publisher: string;
	/** How many themes it has: `themes` holds the first few. */
	readonly total: number;
	readonly themes: SiteTheme[];
};

const SiteThemesSchema = arr(obj({ slug: str(), name: str(), background: str(), picture: str() }));

const SiteExtensionSchema = obj({
	id: str(),
	name: str(),
	publisher: str(),
	total: int(),
	themes: SiteThemesSchema,
});

export const ThemeSite = themesPlugin.remote("site", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: {},
	methods: {
		search: method(
			SearchSchema,
			union([
				obj({ kind: lit("found"), total: int(), extensions: arr(SiteExtensionSchema) }),
				/** The site can't be reached, or its answers have changed. */
				obj({ kind: lit("away") }),
			]),
		),
		/** All the themes of extension `id`: a search gives only the first few. `slug`: one of them, if known. */
		variants: method(
			obj({ id: str({ max: 200 }), slug: opt(str({ max: 200 })) }),
			union([obj({ kind: lit("found"), themes: SiteThemesSchema }), obj({ kind: lit("away") })]),
		),
		/** A theme's picture (`SiteTheme.picture`) as SVG text, only ever for an `<img>`; empty: there is none. */
		picture: method(obj({ picture: str({ max: 500 }) }), str()),
	},
});

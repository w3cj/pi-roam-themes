// Serves `ThemeSite` to people, and to agents who look for a theme for them. The site is a small one, run by volunteers: what it answered is kept, for everyone here.

import { allow, constant, deny, type FacetHost, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import type { AskPopular } from "../icons/popular.ts";
import type { Fetch } from "../install/download.ts";
import { ProblemError } from "../install/problem.ts";
import { type SiteTheme, ThemeSite } from "./contract.ts";
import { keptAnswers } from "./kept.ts";
import { type Found, pictureOf, searchSite, variantsOf } from "./site.ts";

const HOUR = 60 * 60 * 1000;
/** Each search takes some 10 KB, each picture some 12. */
const MOST_SEARCHES = 200;
const MOST_PICTURES = 500;
/** Extensions of many themes, each some 20 KB at most. */
const MOST_VARIANTS = 200;

const NOT_ALLOWED = deny("themes: only a person or a session's agents look for themes");

export function serveSite(host: FacetHost<PiRoamPrincipal>, popular: AskPopular): void {
	const searches = keptAnswers<Found>(MOST_SEARCHES, HOUR);
	// A new picture has a new address, so an old one never changes.
	const pictures = keptAnswers<string>(MOST_PICTURES, 24 * HOUR);
	const variants = keptAnswers<SiteTheme[]>(MOST_VARIANTS, HOUR);
	const ask: Fetch = (url, init) => fetch(url, init);
	// An answer is shared, so one person leaving doesn't end it; its own time does.
	const { signal } = new AbortController();
	host.serve(
		ThemeSite,
		() => ({
			search: async (search) => {
				const found = await orAway(searches(JSON.stringify(search), () => searchSite(ask, search, signal)));
				return found === undefined ? { kind: "away" } : { kind: "found", ...found };
			},
			variants: async ({ id, slug }) => {
				const themes = await orAway(variants(id.toLowerCase(), () => variantsOf(ask, id, slug, signal)));
				return themes === undefined ? { kind: "away" } : { kind: "found", themes };
			},
			popularIcons: async ({ kind }) => popular(kind),
			picture: async ({ picture }) => (await orAway(pictures(picture, () => pictureOf(ask, picture, signal)))) ?? "",
		}),
		{
			admit: (_params, principal) =>
				constant(principal.kind === "person" || principal.kind === "worker" ? allow({}) : NOT_ALLOWED),
		},
	);
}

async function orAway<T>(answer: Promise<T>): Promise<T | undefined> {
	try {
		return await answer;
	} catch (error) {
		if (error instanceof ProblemError) return undefined;
		throw error;
	}
}

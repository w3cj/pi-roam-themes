// What vscodethemes.com answers. Its data is undocumented and untrusted: what doesn't fit is dropped, and no address in
// it is asked as it was given.

import { opaque } from "../color.ts";
import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { type Fetch, field, request, textOf } from "../install/download.ts";
import { EXTENSION } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";
import type { Search, SiteExtension, SiteTheme } from "./contract.ts";

const MOST_BYTES = 1_000_000;
const MOST_PICTURE_BYTES = 100_000;
/** More than the site sends of either. */
const MOST_EXTENSIONS = 50;
const MOST_THEMES = 20;
/** Of an extension's themes, 16 at a time: as many as one install reads (`MOST_FOUND`). */
const MOST_PAGES = 7;

const SITE = "https://vscodethemes.com";
/** A theme's name in the site's addresses. */
const SLUG = /^[\w-]{1,200}$/;

const PICTURES = "https://images.vscodethemes.com/";
/** A picture's place there: its extension, then a file. */
const PICTURE = /^[\w-]+\.[\w-]+\/[\w-]+\.svg$/;

const AGENT = "cj.themes (a Pi Roam plugin)";

export type Found = { readonly total: number; readonly extensions: SiteExtension[] };

/** One page of a search; throws when the site is away or answers something else. */
export async function searchSite(
	fetch: Fetch,
	{ text, sort, tone, page }: Search,
	signal: AbortSignal,
): Promise<Found> {
	const query = new URLSearchParams({ q: text, sort, page: String(page), _data: "routes/_index" });
	// How a browser tells it which themes to show.
	const headers: Readonly<Record<string, string>> = tone === "any" ? {} : { "sec-ch-prefers-color-scheme": tone };
	const results = await resultsOf(fetch, `${SITE}/?index&${query}`, signal, headers);
	const listed = field(results, "extensions");
	const total = field(results, "total");
	if (!Array.isArray(listed) || !Number.isSafeInteger(total)) throw new ProblemError("siteAway");
	const extensions = listed.slice(0, MOST_EXTENSIONS).flatMap(extensionOf);
	if (listed.length > 0 && extensions.length === 0) throw new ProblemError("siteAway");
	return { total: Math.max(0, total as number), extensions };
}

/** All the themes of extension `id`; `slug`: one of them if known, whose page lists the others a few at a time. */
export async function variantsOf(
	fetch: Fetch,
	id: string,
	slug: string | undefined,
	signal: AbortSignal,
): Promise<SiteTheme[]> {
	if (!EXTENSION.test(id)) throw new ProblemError("siteAway");
	if (slug === undefined) {
		const place = await placeOf(fetch, id, signal);
		return variantsOf(fetch, place.id, place.slug, signal);
	}
	if (!SLUG.test(slug)) throw new ProblemError("siteAway");
	const themes = new Map<string, SiteTheme>();
	let seen = 0;
	// One page after another: the site is asked no faster than it answers.
	for (let page = 1; page <= MOST_PAGES; page += 1) {
		const query = new URLSearchParams({ page: String(page), _data: "routes/e.$slug.$theme" });
		const results = await resultsOf(fetch, `${SITE}/e/${id}/${slug}?${query}`, signal);
		const extension = field(field(results, "extensions"), 0);
		const listed = field(extension, "themes");
		const name = `${String(field(extension, "publisherName"))}.${String(field(extension, "name"))}`;
		if (!Array.isArray(listed) || name.toLowerCase() !== id.toLowerCase()) throw new ProblemError("siteAway");
		// The page's own theme stands apart from the others.
		for (const theme of [field(extension, "theme"), ...listed.slice(0, MOST_THEMES)].flatMap(themeOf))
			themes.set(theme.slug, theme);
		seen += listed.length;
		const total = field(extension, "totalThemes");
		if (listed.length === 0 || typeof total !== "number" || seen + 1 >= total) break;
	}
	return [...themes.values()];
}

/** Where the site shows extension `id`: its own page sends on to one of its themes'. */
async function placeOf(
	fetch: Fetch,
	id: string,
	signal: AbortSignal,
): Promise<{ readonly id: string; readonly slug: string }> {
	const query = new URLSearchParams({ _data: "routes/e.$slug._index" });
	// The site tells capitals apart, and a `package.json` may have others than the Marketplace.
	for (const written of new Set([id, id.toLowerCase()])) {
		const { location } = await request(fetch, `${SITE}/e/${written}?${query}`, "siteAway", MOST_BYTES, signal, {
			headers: { "user-agent": AGENT },
		});
		const slug = /^\/e\/[^/]+\/([^/?#]+)$/.exec(location)?.[1];
		if (slug !== undefined && SLUG.test(slug)) return { id: written, slug };
	}
	throw new ProblemError("siteAway");
}

/** The `results` of an answer; `undefined` when it is of another shape. */
async function resultsOf(
	fetch: Fetch,
	url: string,
	signal: AbortSignal,
	headers: Readonly<Record<string, string>> = {},
): Promise<unknown> {
	const { status, bytes } = await request(fetch, url, "siteAway", MOST_BYTES, signal, {
		headers: { "user-agent": AGENT, ...headers },
	});
	return status === 200 ? field(parseJson(bytes.toString()), "results") : undefined;
}

/** The picture at `picture` as SVG text; empty: there is none. */
export async function pictureOf(fetch: Fetch, picture: string, signal: AbortSignal): Promise<string> {
	if (!PICTURE.test(picture)) return "";
	const { status, bytes } = await request(fetch, PICTURES + picture, "siteAway", MOST_PICTURE_BYTES, signal, {
		headers: { "user-agent": AGENT },
	});
	if (status !== 200) throw new ProblemError("siteAway");
	const text = bytes.toString();
	return text.includes("<svg") ? text : "";
}

function extensionOf(entry: unknown): SiteExtension[] {
	if (!isRecord(entry)) return [];
	const { publisherName, name, totalThemes } = entry;
	if (typeof publisherName !== "string" || typeof name !== "string") return [];
	const id = `${publisherName}.${name}`;
	const themes = Array.isArray(entry.themes) ? entry.themes.slice(0, MOST_THEMES).flatMap(themeOf) : [];
	if (!EXTENSION.test(id) || themes.length === 0) return [];
	return [
		{
			id,
			name: textOf(entry.displayName) ?? id,
			publisher: textOf(entry.publisherDisplayName) ?? publisherName,
			total: Number.isSafeInteger(totalThemes) ? Math.max(themes.length, totalThemes as number) : themes.length,
			themes,
		},
	];
}

function themeOf(entry: unknown): SiteTheme[] {
	if (!isRecord(entry)) return [];
	const { name: slug, url } = entry;
	const name = textOf(entry.displayName);
	const background = opaque(entry.editorBackground);
	const picture = typeof url === "string" && url.startsWith(PICTURES) ? url.slice(PICTURES.length) : "";
	if (typeof slug !== "string" || !SLUG.test(slug)) return [];
	return name === undefined || background === undefined || !PICTURE.test(picture)
		? []
		: [{ slug, name, background, picture }];
}

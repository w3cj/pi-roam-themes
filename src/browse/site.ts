// What vscodethemes.com answers. Its data is undocumented and untrusted: what doesn't fit is dropped, and no address in
// it is asked as it was given.

import { opaque } from "../color.ts";
import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { type Fetch, field, request } from "../install/download.ts";
import { EXTENSION } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";
import type { Search, SiteExtension, SiteTheme } from "./contract.ts";

const MOST_BYTES = 1_000_000;
const MOST_PICTURE_BYTES = 100_000;
/** More than the site sends of either. */
const MOST_EXTENSIONS = 50;
const MOST_THEMES = 20;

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
	const { status, bytes } = await request(
		fetch,
		`https://vscodethemes.com/?index&${query}`,
		"siteAway",
		MOST_BYTES,
		signal,
		{
			headers: {
				"user-agent": AGENT,
				// How a browser tells it which themes to show.
				...(tone === "any" ? {} : { "sec-ch-prefers-color-scheme": tone }),
			},
		},
	);
	const results = status === 200 ? field(parseJson(bytes.toString()), "results") : undefined;
	const listed = field(results, "extensions");
	const total = field(results, "total");
	if (!Array.isArray(listed) || !Number.isSafeInteger(total)) throw new ProblemError("siteAway");
	const extensions = listed.slice(0, MOST_EXTENSIONS).flatMap(extensionOf);
	if (listed.length > 0 && extensions.length === 0) throw new ProblemError("siteAway");
	return { total: Math.max(0, total as number), extensions };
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
	if (typeof slug !== "string" || !/^[\w-]{1,200}$/.test(slug)) return [];
	return name === undefined || background === undefined || !PICTURE.test(picture)
		? []
		: [{ slug, name, background, picture }];
}

function textOf(value: unknown): string | undefined {
	const text = typeof value === "string" ? value.trim().slice(0, 100) : "";
	return text === "" ? undefined : text;
}

// The icon sets people install most, as the Marketplace lists them. Its answer is untrusted: what doesn't fit is
// dropped.

import { keptAnswers } from "../browse/kept.ts";
import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { type Fetch, field, MARKETPLACE, request, textOf } from "../install/download.ts";
import { EXTENSION } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";
import { ICON_KINDS, type IconKind, type Popular } from "./contract.ts";

const MOST_BYTES = 1_000_000;
/** Asked for, as some are left out. */
const ASKED = 24;
const SHOWN = 10;

/** The tag every extension with such icons gets as it is published. */
const TAGS: Readonly<Record<IconKind, string>> = { file: "icon-theme", interface: "product-icon-theme" };

/** Sets for the interface that can't be used here: emoji, the signs beside code alone, and a font of colored layers. */
const OF_NO_USE = new Set(["mightbesimon.emoji-icons", "arzg.intellij-theme", "piousdeer.adwaita-theme"]);

/** Abandoned by its maker, or of icons for the interface alone, which have the tag of those for files too. */
const LEFT_OUT: Readonly<Record<IconKind, RegExp>> = {
	file: /deprecated|product icons/i,
	interface: /deprecated|emoji/i,
};

const DAY = 24 * 60 * 60 * 1000;

/** The popular sets, asked for once a day for everyone here; none: the Marketplace can't be reached. */
export function keptPopular() {
	const kept = keptAnswers<Popular[]>(ICON_KINDS.length, DAY);
	return async (kind: IconKind): Promise<Popular[]> => {
		try {
			// Shared, so one person leaving doesn't end it; its own time does.
			return await kept(kind, () =>
				popularSets((url, init) => fetch(url, init), kind, new AbortController().signal),
			);
		} catch (error) {
			if (error instanceof ProblemError) return [];
			throw error;
		}
	};
}
export type AskPopular = ReturnType<typeof keptPopular>;

export async function popularSets(fetch: Fetch, kind: IconKind, signal: AbortSignal): Promise<Popular[]> {
	const criteria = [
		{ filterType: 8, value: "Microsoft.VisualStudio.Code" },
		{ filterType: 1, value: TAGS[kind] },
		{ filterType: 5, value: "Themes" },
		// Not those taken back.
		{ filterType: 12, value: "4096" },
	];
	const url = `${MARKETPLACE}/extensionquery?api-version=3.0-preview.1`;
	const { status, bytes } = await request(fetch, url, "marketplaceAway", MOST_BYTES, signal, {
		method: "POST",
		headers: { "content-type": "application/json" },
		// Sorted by installs; with the latest version alone and the numbers.
		body: JSON.stringify({ filters: [{ criteria, pageNumber: 1, pageSize: ASKED, sortBy: 4 }], flags: 768 }),
	});
	const results = status === 200 ? field(parseJson(bytes.toString()), "results") : undefined;
	const listed = field(field(results, 0), "extensions");
	if (!Array.isArray(listed)) throw new ProblemError("marketplaceAway");
	return listed
		.flatMap((entry) => popularOf(entry, LEFT_OUT[kind]))
		.filter(({ id }) => kind === "file" || !OF_NO_USE.has(id))
		.slice(0, SHOWN);
}

function popularOf(entry: unknown, leftOut: RegExp): Popular[] {
	const publisher = field(entry, "publisher");
	const id = `${String(field(publisher, "publisherName"))}.${String(field(entry, "extensionName"))}`;
	const name = textOf(field(entry, "displayName"));
	if (!EXTENSION.test(id) || name === undefined || leftOut.test(name)) return [];
	const statistics = field(entry, "statistics");
	const count = (Array.isArray(statistics) ? statistics : [])
		.filter(isRecord)
		.find(({ statisticName }) => statisticName === "install")?.value;
	const installs = typeof count === "number" && count >= 0 ? Math.floor(count) : 0;
	return [{ id, name, publisher: textOf(field(publisher, "displayName")) ?? id.split(".")[0]!, installs }];
}

// The file icon sets people install most, as the Marketplace lists them. Its answer is untrusted: what doesn't fit is
// dropped.

import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { type Fetch, field, MARKETPLACE, request, textOf } from "../install/download.ts";
import { EXTENSION } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";
import type { Popular } from "./contract.ts";

const MOST_BYTES = 1_000_000;
/** Asked for, as some are left out. */
const ASKED = 24;
const SHOWN = 10;

/** Abandoned by its maker, or of the icons in VS Code's own buttons, which have the same tag. */
const LEFT_OUT = /deprecated|product icons/i;

export async function popularSets(fetch: Fetch, signal: AbortSignal): Promise<Popular[]> {
	const criteria = [
		{ filterType: 8, value: "Microsoft.VisualStudio.Code" },
		// The tag every extension with file icons gets as it is published, and the category.
		{ filterType: 1, value: "icon-theme" },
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
	return listed.flatMap(popularOf).slice(0, SHOWN);
}

function popularOf(entry: unknown): Popular[] {
	const publisher = field(entry, "publisher");
	const id = `${String(field(publisher, "publisherName"))}.${String(field(entry, "extensionName"))}`;
	const name = textOf(field(entry, "displayName"));
	if (!EXTENSION.test(id) || name === undefined || LEFT_OUT.test(name)) return [];
	const statistics = field(entry, "statistics");
	const count = (Array.isArray(statistics) ? statistics : [])
		.filter(isRecord)
		.find(({ statisticName }) => statisticName === "install")?.value;
	const installs = typeof count === "number" && count >= 0 ? Math.floor(count) : 0;
	return [{ id, name, publisher: textOf(field(publisher, "displayName")) ?? id.split(".")[0]!, installs }];
}

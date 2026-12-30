// The style sheet that shows a set's icons where Pi Roam draws its own. Nothing on the page is changed: a rule for each
// name gives its row the icon as a custom property, and a few rules draw what the row has on the very element Pi Roam's
// icon is, at that element's size, with Pi Roam's drawing made transparent. A row without the property stays as it is.
//
// The selectors are of Pi Roam's own markup, not a promised API. Where one no longer matches, its icons are Pi Roam's.

import { MASKED } from "../interface-icons/css.ts";
import type { Found } from "./contract.ts";
import { NO_ICON } from "./lookup.ts";

/** What a row can show: a file's icon, or a folder's, closed and open. */
export type Slot = "file" | "folder" | "open";

const PROPERTY: Readonly<Record<Slot, string>> = {
	file: "--cj-themes-icon-file",
	folder: "--cj-themes-icon-folder",
	open: "--cj-themes-icon-open",
};

/** Puts a file's name on a chip, whose own markup says it only in its text (`page-files.ts`). */
export const CHIP = "data-cj-themes-file";

const TREE_ICON = `svg[class*="file-tree-module_icon__"]`;

/** Where a row has no icon of the set, what the interface's icons drew there stays (`src/interface-icons/css.ts`). */
const drawnOn = (selectors: readonly string[], slot: Slot) =>
	`${selectors.join(",")}{background:var(${PROPERTY[slot]},var(${MASKED.background},none)) center/contain no-repeat;mask:var(${PROPERTY[slot]}-mask,var(${MASKED.mask},none));fill:var(${PROPERTY[slot]}-own,var(${MASKED.fill},currentColor))}`;

/** The rules that don't depend on the set. */
export const DRAWING: readonly string[] = [
	drawnOn(
		[
			`[data-files-entry]:not([data-folder]) ${TREE_ICON}`,
			`[data-files-entry-kind="file"]>:first-child>svg`,
			`[data-pane-tab] [role="tab"]>[aria-hidden]:first-child>svg`,
			`[${CHIP}]:not([${CHIP}$="/"])>:first-child>svg`,
		],
		"file",
	),
	drawnOn(
		[
			`[data-files-entry][data-folder]:not([data-expanded]) ${TREE_ICON}`,
			`[data-files-entry-kind="directory"]>:first-child>svg`,
			`[${CHIP}$="/"]>:first-child>svg`,
		],
		"folder",
	),
	drawnOn([`[data-files-entry][data-folder][data-expanded] ${TREE_ICON}`], "open"),
	// The empty place beside a changed file, as wide as a folder's arrow above it. It has no height of its own.
	`[data-vcs-tree-file]>:first-child:empty{block-size:1rem;background:var(${PROPERTY.file},none) center/contain no-repeat}`,
];

/** What a rule for `slot` sets, for the icon at `url`: a `data:` URL made by the plugin, in base64. */
export const iconRule = (slot: Slot, url: string) =>
	`{${PROPERTY[slot]}:url("${url}");${PROPERTY[slot]}-mask:none;${PROPERTY[slot]}-own:#0000}`;

/** `text` in quotes for CSS, whatever is in it: file names are not the page's own words. */
export function quoted(text: string): string {
	// oxlint-disable-next-line no-control-regex
	return `"${text.replace(/["\\<>\u0000-\u001f\u007f\u2028\u2029]/g, (each) => `\\${(each.codePointAt(0) || 0xfffd).toString(16)} `)}"`;
}

/** A file or folder on the page: `name` alone where a row says no more, else where the element is by its whole value. */
export type Shown = {
	readonly name: string;
	readonly folder: boolean;
	readonly at:
		| { readonly kind: "row" }
		| { readonly kind: "path"; readonly attribute: string; readonly value: string; readonly path: string };
};

export type Rule = { readonly selector: string; readonly slot: Slot; readonly icon: number };

/** The rules for `shown`, by what the set has for its name. */
export function rulesFor({ name, folder, at }: Shown, found: Found): Rule[] {
	const rules = (selector: string, { icon, open }: Pick<Found, "icon" | "open">): Rule[] =>
		(folder
			? ([
					["folder", icon],
					["open", open],
				] as const)
			: ([["file", icon]] as const)
		).flatMap(([slot, each]) => (each === NO_ICON ? [] : [{ selector, slot, icon: each }]));
	if (at.kind === "row") {
		const row = `[data-files-entry=${quoted(name)}]`;
		return [
			...rules(row, found),
			// The tree's rows have their whole path too. Windows has its own slash.
			...(found.under ?? []).flatMap((under) =>
				["/", "\\"].flatMap((slash) => {
					const path = `${slash}${under.folder.replaceAll("/", slash)}${slash}${name}`;
					return rules(`${row}[data-id$=${quoted(path)} i]`, under);
				}),
			),
		];
	}
	const path = `/${at.path.replaceAll("\\", "/").toLowerCase()}`;
	const under = found.under?.findLast((each) => path.endsWith(`/${each.folder}/${name.toLowerCase()}`));
	return rules(`[${at.attribute}=${quoted(at.value)}]`, under ?? found);
}

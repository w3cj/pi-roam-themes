// From a link to the themes behind it: a Marketplace link to its GitHub repo, the repo to the extension's
// `package.json`, and that to its theme files. Where the repo lacks some (built only when published), the extension's
// published package is read instead, the same way. An extension's icon sets are only named here:
// `src/icons/package.ts` reads them.

import { isRecord, nameFromFile, parseJson } from "../convert/vscode-theme.ts";
import { type Mode, type ThemeEntry } from "../palette.ts";
import { isShared } from "../share/read-shared.ts";
import type { IconOffer } from "./contract.ts";
import {
	type About,
	type Fetch,
	type Files,
	gistFiles,
	listingOf,
	packageReader,
	repoReader,
	type TextFile,
	textOf,
} from "./download.ts";
import { EXTENSION, folderOf, type Link, parseLink, pathIn } from "./link.ts";
import { loadTheme } from "./load-theme.ts";
import { type Problem, ProblemError } from "./problem.ts";

export type FoundTheme = Omit<ThemeEntry, "id">;

export type Installed =
	| {
			readonly kind: "themes";
			readonly themes: FoundTheme[];
			readonly icons: IconOffer[];
			/** The extension they are all from, where that is known. */
			readonly about?: About;
			/** The themes that couldn't be read, by why. */
			readonly failed: { readonly problem: Problem; readonly names: string[] }[];
			/** Whether the link has more themes than one install reads. */
			readonly more: boolean;
	  }
	/** For the page to read: what is in them can build on the person's own themes. */
	| { readonly kind: "files"; readonly files: TextFile[] }
	| { readonly kind: "problem"; readonly problem: Problem };

export type Package = { readonly folder: string; readonly json: Readonly<Record<string, unknown>> };

/** A theme to read: `name` is what its extension calls it. */
type Listed = { readonly name: string | undefined; readonly path: string | undefined; readonly mode: Mode | undefined };

/** The most `package.json` files looked into for an extension. */
const MOST_PACKAGES = 30;

/** The most themes one install reads: more than a library holds, as people pick from them. */
export const MOST_FOUND = 100;

export async function installFrom(fetch: Fetch, text: string, signal: AbortSignal): Promise<Installed> {
	const link = parseLink(text);
	if (link === undefined) return { kind: "problem", problem: "notLink" };
	return answered(async () => {
		if (link.kind === "extension") return fromExtension(fetch, link.id, signal);
		if (link.kind === "gist") return { kind: "files", files: await gistFiles(fetch, link.id, link.file, signal) };
		return fromRepo(fetch, link, signal);
	});
}

type RepoLink = Extract<Link, { repo: unknown }>;

async function fromRepo(fetch: Fetch, link: RepoLink, signal: AbortSignal): Promise<Installed> {
	const files = repoReader(fetch, link.repo, signal);
	const from = `${link.repo.owner}/${link.repo.name}`;
	if (link.kind === "file") {
		const text = await files.file(link.path);
		if (text !== undefined && isShared(text)) return { kind: "files", files: [{ name: baseName(link.path), text }] };
		return themesIn(files, [{ name: undefined, path: link.path, mode: undefined }], [], from);
	}
	const packages = await packagesIn(files, link.path);
	const [first, ...others] = packages;
	const about = first === undefined || others.length > 0 ? undefined : aboutOf(first.json);
	return themesIn(files, await listedIn(files, packages), await offersIn(files, packages), from, about);
}

async function fromExtension(fetch: Fetch, id: string, signal: AbortSignal): Promise<Installed> {
	const { about, source } = await listingOf(fetch, id, signal);
	const inRepo = await answered(async () => {
		const link = parseLink(source);
		if (link?.kind !== "folder") throw new ProblemError("noThemes");
		const files = repoReader(fetch, link.repo, signal);
		const packages = await packagesIn(files, link.path, id);
		const listed = await listedIn(files, packages);
		// A repo whose themes are built when published lacks them all: the first tells, without asking for the rest.
		if (listed[0]?.path !== undefined) await loadTheme(files.file, listed[0].path);
		return themesIn(files, listed, await offersIn(files, packages), id, about);
	});
	if (inRepo.kind === "themes" && inRepo.failed.length === 0) return inRepo;
	const published = await answered(async () => {
		const files = await packageReader(fetch, id, signal);
		const packages = await packagesIn(files, "");
		return themesIn(files, await listedIn(files, packages), await offersIn(files, packages), id, about);
	});
	return ofExtension(published.kind === "problem" && inRepo.kind === "themes" ? inRepo : published);
}

/** A theme's file missing from a whole extension: no other link would have it. */
function ofExtension(installed: Installed): Installed {
	if (installed.kind === "files") return installed;
	const said = (problem: Problem) => (problem === "missingFile" ? "notInExtension" : problem);
	if (installed.kind === "problem") return { kind: "problem", problem: said(installed.problem) };
	return { ...installed, failed: installed.failed.map(({ problem, names }) => ({ problem: said(problem), names })) };
}

/** What `read` answers, or the problem it throws. */
async function answered(read: () => Promise<Installed>): Promise<Installed> {
	try {
		return await read();
	} catch (error) {
		return { kind: "problem", problem: problemOf(error) };
	}
}

async function themesIn(
	files: Files,
	listed: readonly Listed[],
	icons: IconOffer[],
	from: string,
	about?: About,
): Promise<Installed> {
	const themes: FoundTheme[] = [];
	const failed = new Map<Problem, string[]>();
	const reads = await Promise.allSettled(
		listed.slice(0, MOST_FOUND).map(async ({ name, path, mode }) => {
			if (path === undefined) throw new ProblemError("badFile");
			const { palette, editor, terminal, ...theme } = await loadTheme(files.file, path, mode);
			return { name: name ?? theme.name ?? fileName(path), mode: theme.mode, from, palette, editor, terminal };
		}),
	);
	for (const [index, read] of reads.entries()) {
		if (read.status === "fulfilled") {
			themes.push(read.value);
			continue;
		}
		const problem = problemOf(read.reason);
		failed.set(problem, [...(failed.get(problem) ?? []), nameOf(listed[index]!)]);
	}
	const [first] = failed.keys();
	if (themes.length === 0 && icons.length === 0) return { kind: "problem", problem: first ?? "noThemes" };
	return {
		kind: "themes",
		themes,
		icons,
		...(about === undefined ? {} : { about }),
		failed: [...failed].map(([problem, names]) => ({ problem, names })),
		more: listed.length > MOST_FOUND,
	};
}

function nameOf({ name, path = "" }: Listed): string {
	return name ?? fileName(path);
}

/** The reason thrown; anything else is a fault of the plugin's own, and thrown on. */
function problemOf(error: unknown): Problem {
	if (error instanceof ProblemError) return error.problem;
	throw error;
}

async function listedIn(files: Files, packages: readonly Package[]): Promise<readonly Listed[]> {
	return (await Promise.all(packages.map((found) => themesOf(files, found)))).flat();
}

/** The icon sets of the packages: installed from the Marketplace, so only of those that say their name there. */
async function offersIn(files: Files, packages: readonly Package[]): Promise<IconOffer[]> {
	const offers = await Promise.all(
		packages.map(async (found) => {
			const extension = aboutOf(found.json)?.id;
			if (extension === undefined) return [];
			const named = async (kind: IconOffer["kind"]) =>
				(await iconSetsOf(files, found, kind)).map(({ theme, name }) => ({ kind, extension, theme, name }));
			return [...(await named("file")), ...(await named("interface"))];
		}),
	);
	return offers.flat().slice(0, MOST_ICON_SETS);
}

/** The most icon sets of a kind one extension gives. */
export const MOST_ICON_SETS = 10;

/** What a `package.json` calls its icon sets of each kind. */
const ICONS = { file: "iconThemes", interface: "productIconThemes" } as const;

/** The icon sets a `package.json` lists. */
export async function iconSetsOf(
	files: Files,
	found: Package,
	kind: IconOffer["kind"],
): Promise<readonly { readonly theme: string; readonly name: string; readonly path: string }[]> {
	const sets = contributed(found.json, ICONS[kind]);
	const nameOf = await namesIn(files, found, sets);
	return sets.slice(0, MOST_ICON_SETS).flatMap(({ id, label, path }) => {
		const file = typeof path === "string" ? pathIn(found.folder, path) : undefined;
		if (typeof id !== "string" || !ICON_SET.test(id) || file === undefined) return [];
		return [{ theme: id, name: nameOf(label) ?? id, path: file }];
	});
}

/** An icon set's own id. */
const ICON_SET = /^[^\p{C}/]{1,100}$/u;

/** What a `package.json` says of its extension; `undefined`: it names none. */
export function aboutOf({ publisher, name, displayName }: Package["json"]): About | undefined {
	const id = `${String(publisher)}.${String(name)}`;
	if (typeof publisher !== "string" || typeof name !== "string" || !EXTENSION.test(id)) return undefined;
	const title = textOf(displayName);
	// `%key%` is a text kept in another file: not worth asking for.
	return { id, name: title === undefined || title.startsWith("%") ? name : title, publisher };
}

/** The extension `id`, else those that have themes, in `folder`: its own `package.json`, or the ones further in. */
async function packagesIn(files: Files, folder: string, id?: string): Promise<readonly Package[]> {
	const wanted = ({ json }: Package) =>
		id === undefined
			? ["themes", "iconThemes", "productIconThemes"].some((what) => contributed(json, what).length > 0)
			: `${String(json.publisher)}.${String(json.name)}`.toLowerCase() === id.toLowerCase();
	const read = async (path: string) => {
		const json = parseJson((await files.file(path)) ?? "");
		return isRecord(json) ? [{ folder: folderOf(path), json }] : [];
	};
	const own = (await read(folder === "" ? "package.json" : `${folder}/package.json`)).filter(wanted);
	if (own.length > 0) return own;
	const paths = (await files.list())
		.filter(
			(path) =>
				/(^|\/)package\.json$/.test(path) &&
				!/(^|\/)node_modules\//.test(path) &&
				(folder === "" || path.startsWith(`${folder}/`)),
		)
		.toSorted((a, b) => a.split("/").length - b.split("/").length)
		.slice(0, MOST_PACKAGES);
	return (await Promise.all(paths.map(read))).flat().filter(wanted);
}

/** The themes, or the icon sets of a kind, a `package.json` lists. */
function contributed(json: Package["json"], what: string): readonly Listing[] {
	const themes = isRecord(json.contributes) ? json.contributes[what] : undefined;
	return Array.isArray(themes) ? themes.filter(isRecord) : [];
}

type Listing = Readonly<Record<string, unknown>>;

/** What the package calls what it lists, by its label. */
async function namesIn(files: Files, { folder }: Package, listed: readonly Listing[]) {
	const keyed = listed.some(({ label }) => /^%.+%$/.test(String(label)));
	// Labels can be keys of the texts in a file beside it.
	const texts = keyed ? parseJson((await files.file(pathIn(folder, "package.nls.json") ?? "")) ?? "") : undefined;
	return (label: unknown): string | undefined => {
		const key = /^%(.+)%$/.exec(String(label))?.[1];
		const text = key !== undefined && isRecord(texts) ? (texts[key] ?? label) : label;
		return textOf(text);
	};
}

async function themesOf(files: Files, found: Package): Promise<readonly Listed[]> {
	const themes = contributed(found.json, "themes");
	const nameOf = await namesIn(files, found, themes);
	return themes.map(({ label, uiTheme, path }) => ({
		name: nameOf(label),
		path: typeof path === "string" ? pathIn(found.folder, path) : undefined,
		mode: modeOf(uiTheme),
	}));
}

function modeOf(uiTheme: unknown): Mode | undefined {
	if (uiTheme === "vs" || uiTheme === "hc-light") return "light";
	return uiTheme === "vs-dark" || uiTheme === "hc-black" ? "dark" : undefined;
}

function fileName(path: string): string {
	return nameFromFile(baseName(path)) || "?";
}

const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

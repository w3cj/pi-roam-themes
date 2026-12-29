// From a link to the themes behind it: a Marketplace link to its GitHub repo, the repo to the extension's
// `package.json`, and that to its theme files. Where the repo lacks some (built only when published), the extension's
// published package is read instead, the same way.

import { isRecord, nameFromFile, parseJson } from "../convert/vscode-theme.ts";
import { type Mode, type ThemeEntry } from "../palette.ts";
import { type Fetch, type Files, packageReader, repoReader, sourceOf } from "./download.ts";
import { folderOf, parseLink, pathIn } from "./link.ts";
import { loadTheme } from "./load-theme.ts";
import { type Problem, ProblemError } from "./problem.ts";

export type FoundTheme = Omit<ThemeEntry, "id">;

export type Installed =
	| {
			readonly kind: "themes";
			readonly themes: FoundTheme[];
			/** The themes that couldn't be read, by why. */
			readonly failed: { readonly problem: Problem; readonly names: string[] }[];
			/** Whether the link has more themes than one install reads. */
			readonly more: boolean;
	  }
	| { readonly kind: "problem"; readonly problem: Problem };

type Package = { readonly folder: string; readonly json: Readonly<Record<string, unknown>> };

/** A theme to read: `name` is what its extension calls it. */
type Listed = { readonly name: string | undefined; readonly path: string | undefined; readonly mode: Mode | undefined };

/** The most `package.json` files looked into for an extension. */
const MOST_PACKAGES = 30;

/** The most themes one install reads: more than a library holds, as people pick from them. */
export const MOST_FOUND = 100;

export async function installFrom(fetch: Fetch, text: string, signal: AbortSignal): Promise<Installed> {
	const link = parseLink(text);
	if (link === undefined) return { kind: "problem", problem: "notLink" };
	if (link.kind !== "extension") {
		const files = repoReader(fetch, link.repo, signal);
		const { owner, name } = link.repo;
		return answered(async () => themesIn(files, await listedAt(files, link), `${owner}/${name}`));
	}
	const { id, theme } = link;
	const inRepo = await answered(async () => {
		const source = parseLink((await sourceOf(fetch, id, signal)) ?? "");
		if (source === undefined || source.kind === "extension") throw new ProblemError("noThemes");
		const files = repoReader(fetch, source.repo, signal);
		const listed = only(theme, await listedAt(files, source, id));
		// A repo whose themes are built when published lacks them all: the first tells, without asking for the rest.
		if (listed[0]?.path !== undefined) await loadTheme(files.file, listed[0].path);
		return themesIn(files, listed, id);
	});
	if (inRepo.kind === "themes" && inRepo.failed.length === 0) return inRepo;
	if (inRepo.kind === "problem" && (inRepo.problem === "noExtension" || inRepo.problem === "marketplaceAway"))
		return inRepo;
	const published = await answered(async () => {
		const files = await packageReader(fetch, id, signal);
		return themesIn(files, only(theme, await listedAt(files, { kind: "folder", path: "" })), id);
	});
	return published.kind === "problem" && inRepo.kind === "themes" ? inRepo : published;
}

/** What `read` answers, or the problem it throws. */
async function answered(read: () => Promise<Installed>): Promise<Installed> {
	try {
		return await read();
	} catch (error) {
		return { kind: "problem", problem: problemOf(error) };
	}
}

async function themesIn(files: Files, listed: readonly Listed[], from: string): Promise<Installed> {
	const themes: FoundTheme[] = [];
	const failed = new Map<Problem, string[]>();
	const reads = await Promise.allSettled(
		listed.slice(0, MOST_FOUND).map(async ({ name, path, mode }) => {
			if (path === undefined) throw new ProblemError("badFile");
			const theme = await loadTheme(files.file, path, mode);
			return { name: name ?? theme.name ?? fileName(path), mode: theme.mode, from, palette: theme.palette };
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
	if (themes.length === 0) return { kind: "problem", problem: first ?? "noThemes" };
	return {
		kind: "themes",
		themes,
		failed: [...failed].map(([problem, names]) => ({ problem, names })),
		more: listed.length > MOST_FOUND,
	};
}

/** The one of `listed` whose name an address writes as `theme`; all of them when that isn't one alone. */
function only(theme: string | undefined, listed: readonly Listed[]): readonly Listed[] {
	if (theme === undefined) return listed;
	const named = listed.filter((entry) => plain(nameOf(entry)) === plain(theme));
	return named.length === 1 ? named : listed;
}

/** A name's letters and digits alone: sites differ in where they put the dashes. */
function plain(name: string): string {
	return name
		.normalize("NFKD")
		.toLowerCase()
		.replaceAll("&", "and")
		.replace(/[^a-z0-9]/g, "");
}

function nameOf({ name, path = "" }: Listed): string {
	return name ?? fileName(path);
}

/** The reason thrown; anything else is a fault of the plugin's own, and thrown on. */
function problemOf(error: unknown): Problem {
	if (error instanceof ProblemError) return error.problem;
	throw error;
}

/** The themes at `at`; `id`: only the extension of that name's. */
async function listedAt(
	files: Files,
	{ kind, path }: { readonly kind: "folder" | "file"; readonly path: string },
	id?: string,
): Promise<readonly Listed[]> {
	if (kind === "file") return [{ name: undefined, path, mode: undefined }];
	const packages = await packagesIn(files, path, id);
	return (await Promise.all(packages.map((found) => themesOf(files, found)))).flat();
}

/** The extension `id`, else those that have themes, in `folder`: its own `package.json`, or the ones further in. */
async function packagesIn(files: Files, folder: string, id: string | undefined): Promise<readonly Package[]> {
	const wanted = ({ json }: Package) =>
		id === undefined
			? contributed(json).length > 0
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

/** The themes a `package.json` lists. */
function contributed(json: Package["json"]): readonly Readonly<Record<string, unknown>>[] {
	const themes = isRecord(json.contributes) ? json.contributes.themes : undefined;
	return Array.isArray(themes) ? themes.filter(isRecord) : [];
}

async function themesOf(files: Files, { folder, json }: Package): Promise<readonly Listed[]> {
	const themes = contributed(json);
	const keyed = themes.some(({ label }) => /^%.+%$/.test(String(label)));
	// Labels can be keys of the texts in a file beside it.
	const texts = keyed ? parseJson((await files.file(pathIn(folder, "package.nls.json") ?? "")) ?? "") : undefined;
	return themes.map(({ label, uiTheme, path }) => {
		const key = /^%(.+)%$/.exec(String(label))?.[1];
		const text = key !== undefined && isRecord(texts) ? (texts[key] ?? label) : label;
		const name = typeof text === "string" ? text.trim().slice(0, 100) : "";
		return {
			name: name === "" ? undefined : name,
			path: typeof path === "string" ? pathIn(folder, path) : undefined,
			mode: modeOf(uiTheme),
		};
	});
}

function modeOf(uiTheme: unknown): Mode | undefined {
	if (uiTheme === "vs" || uiTheme === "hc-light") return "light";
	return uiTheme === "vs-dark" || uiTheme === "hc-black" ? "dark" : undefined;
}

function fileName(path: string): string {
	return nameFromFile(path.slice(path.lastIndexOf("/") + 1)) || "?";
}

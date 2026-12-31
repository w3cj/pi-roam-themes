// What installs download. Addresses are built here from checked, encoded parts, for three hosts only, and no redirect
// is followed; each answer has a time and a size it must keep to.

import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { isFileOf, type Repo } from "./link.ts";
import { type Problem, ProblemError } from "./problem.ts";
import { zipReader } from "./zip.ts";

/** `fetch`, as far as it is used; tests give their own. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const REQUEST_MS = 15_000;
const MOST_BYTES = 1_000_000;
/** A repo's list of files is larger: GitHub itself stops at 7 MB. */
const MOST_LIST_BYTES = 8_000_000;
/** An extension's package can carry many pictures. */
const PACKAGE_MS = 45_000;
const MOST_PACKAGE_BYTES = 30_000_000;
/** The most files read from one repo or package. */
const MOST_FILES = 300;

export const MARKETPLACE = "https://marketplace.visualstudio.com/_apis/public/gallery";

/** An extension: its full name as it is written where it is from, and what people call it and who made it. */
export type About = { readonly id: string; readonly name: string; readonly publisher: string };

/** What the Marketplace says of the extension `id`; `source`: the address of its source, empty when it lists none. */
export async function listingOf(
	fetch: Fetch,
	id: string,
	signal: AbortSignal,
): Promise<{ readonly about: About; readonly source: string }> {
	const url = `${MARKETPLACE}/extensionquery?api-version=3.0-preview.1`;
	const { status, bytes } = await request(fetch, url, "marketplaceAway", MOST_BYTES, signal, {
		method: "POST",
		headers: { "content-type": "application/json" },
		// 7: by its full name. 914: with its versions and their properties.
		body: JSON.stringify({ filters: [{ criteria: [{ filterType: 7, value: id }] }], flags: 914 }),
	});
	const results = status === 200 ? field(parseJson(bytes.toString()), "results") : undefined;
	if (results === undefined) throw new ProblemError("marketplaceAway");
	const extension = field(field(field(results, 0), "extensions"), 0);
	if (extension === undefined) throw new ProblemError("noExtension");
	const properties = field(field(field(extension, "versions"), 0), "properties");
	const links = ["Source", "GitHub"].flatMap((key) =>
		(Array.isArray(properties) ? properties : [])
			.filter((entry) => field(entry, "key") === `Microsoft.VisualStudio.Services.Links.${key}`)
			.map((entry) => textOf(field(entry, "value"), 500)),
	);
	const publisher = field(extension, "publisher");
	const [maker = "", own = ""] = id.split(".");
	// Its own spelling: people write capitals as they like, and vscodethemes.com tells them apart.
	const [publisherName, name] = [
		textOf(field(publisher, "publisherName")) ?? maker,
		textOf(field(extension, "extensionName")) ?? own,
	];
	return {
		about: {
			id: `${publisherName}.${name}`,
			name: textOf(field(extension, "displayName")) ?? name,
			publisher: textOf(field(publisher, "displayName")) ?? publisherName,
		},
		source: links.find((link) => link !== undefined) ?? "",
	};
}

/** The files of a repo or a package, by their paths from its root. */
export type Files = {
	/** A file's text; `undefined`: there is none. */
	readonly file: (path: string) => Promise<string | undefined>;
	/** All their paths. GitHub allows only 60 of these an hour, so it is asked only when it must be. */
	readonly list: () => Promise<readonly string[]>;
};

/** The files of the extension `id` as published. `bytes` gives one as it is, of at most `size` bytes. */
export async function packageReader(
	fetch: Fetch,
	id: string,
	signal: AbortSignal,
): Promise<Files & { readonly bytes: (path: string, size: number) => Buffer | undefined }> {
	const [publisher = "", name = ""] = id.split(".").map(encodeURIComponent);
	const url = `${MARKETPLACE}/publishers/${publisher}/vsextensions/${name}/latest/vspackage`;
	const { status, bytes } = await request(fetch, url, "marketplaceAway", MOST_PACKAGE_BYTES, signal, {}, PACKAGE_MS);
	if (status === 404) throw new ProblemError("noExtension");
	if (status !== 200) throw new ProblemError("marketplaceAway");
	const zip = zipReader(bytes, "extension/", MOST_BYTES);
	return { file: once(async (path) => zip.file(path)), list: async () => zip.list, bytes: zip.bytes };
}

/** `read`, asked once for each path and for so many at most. */
function once(read: Files["file"]): Files["file"] {
	const known = new Map<string, Promise<string | undefined>>();
	return async (path) => {
		let text = known.get(path);
		if (text === undefined) {
			if (known.size >= MOST_FILES) throw new ProblemError("tooBig");
			text = read(path);
			known.set(path, text);
		}
		return text;
	};
}

export function repoReader(fetch: Fetch, { owner, name, ref }: Repo, signal: AbortSignal): Files {
	const download = async (path: string) => {
		const url = `https://raw.githubusercontent.com/${owner}/${name}/${[ref, ...path.split("/")].map(encodeURIComponent).join("/")}`;
		const { status, bytes } = await request(fetch, url, "githubAway", MOST_BYTES, signal);
		if (status === 404) return undefined;
		if (status === 429) throw new ProblemError("limited");
		if (status !== 200) throw new ProblemError("githubAway");
		return bytes.toString();
	};
	return {
		file: once(download),
		list: async () => {
			const files = `git/trees/${encodeURIComponent(ref)}?recursive=1`;
			const ask = (repo: string) =>
				request(fetch, `https://api.github.com/${repo}/${files}`, "githubAway", MOST_LIST_BYTES, signal);
			let answer = await ask(`repos/${owner}/${name}`);
			// A renamed repo is answered with its number.
			const moved = /^https:\/\/api\.github\.com\/repositories\/(\d+)\//.exec(answer.location)?.[1];
			if (moved !== undefined) answer = await ask(`repositories/${moved}`);
			if (answer.status === 404) throw new ProblemError("noRepo");
			if (answer.status === 403 || answer.status === 429) throw new ProblemError("limited");
			const tree = answer.status === 200 ? field(parseJson(answer.bytes.toString()), "tree") : undefined;
			if (!Array.isArray(tree)) throw new ProblemError("githubAway");
			return tree.map((entry) => field(entry, "path")).filter((path) => typeof path === "string");
		},
	};
}

/** A file's text, for the page to read. */
export type TextFile = { readonly name: string; readonly text: string };

/** Of one file. A gist's description has the start of all its files. */
const MOST_TEXT = 1_000_000;
const MOST_GIST_BYTES = 5_000_000;
const MOST_GIST_FILES = 20;

/** The JSON files of the gist `id`, or the one an address calls `file`. */
export async function gistFiles(fetch: Fetch, id: string, file: string | undefined, signal: AbortSignal) {
	const url = `https://api.github.com/gists/${id}`;
	const { status, bytes } = await request(fetch, url, "githubAway", MOST_GIST_BYTES, signal);
	if (status === 404) throw new ProblemError("noGist");
	if (status === 403 || status === 429) throw new ProblemError("gistLimited");
	const files = status === 200 ? field(parseJson(bytes.toString()), "files") : undefined;
	if (!isRecord(files)) throw new ProblemError("githubAway");
	const all = Object.values(files).flatMap((each): (TextFile & { readonly whole: boolean })[] => {
		const [name, text] = [field(each, "filename"), field(each, "content")];
		if (typeof name !== "string" || typeof text !== "string") return [];
		const whole = field(each, "truncated") !== true && text.length <= MOST_TEXT;
		return [{ name: name.slice(0, 300), text, whole }];
	});
	const named = file === undefined ? undefined : all.find(({ name }) => isFileOf(name, file));
	// One pasted without a name is called `gistfile1.txt`.
	const wanted =
		named === undefined
			? all.filter(({ name, text }) => /\.jsonc?$/i.test(name) || /^\s*(\{|\/[/*])/.test(text))
			: [named];
	const read = wanted.filter(({ whole }) => whole).slice(0, MOST_GIST_FILES);
	if (read.length === 0) throw new ProblemError(wanted.length > 0 ? "tooBig" : "noGist");
	return read.map(({ name, text }): TextFile => ({ name, text }));
}

type Answer = { readonly status: number; readonly location: string; readonly bytes: Buffer };

/** One request; `away` is the problem when it gets no answer. */
export async function request(
	fetch: Fetch,
	url: string,
	away: Problem,
	mostBytes: number,
	signal: AbortSignal,
	init: RequestInit = {},
	ms = REQUEST_MS,
): Promise<Answer> {
	try {
		const response = await fetch(url, {
			...init,
			redirect: "manual",
			signal: AbortSignal.any([signal, AbortSignal.timeout(ms)]),
		});
		const chunks: Uint8Array[] = [];
		let size = 0;
		// Leaving the loop early ends the download.
		for await (const chunk of response.body ?? []) {
			size += chunk.byteLength;
			if (size > mostBytes) throw new ProblemError("tooBig");
			chunks.push(chunk);
		}
		// The second is how vscodethemes.com sends a page of its own on.
		const location = response.headers.get("location") ?? response.headers.get("x-remix-redirect") ?? "";
		return { status: response.status, location, bytes: Buffer.concat(chunks) };
	} catch (error) {
		throw error instanceof ProblemError ? error : new ProblemError(away);
	}
}

/** What `value` holds at `key`, whatever it turned out to be. */
export function field(value: unknown, key: string | number): unknown {
	return isRecord(value) || Array.isArray(value) ? (value as Record<string | number, unknown>)[key] : undefined;
}

/** `value` as a short text for people; `undefined`: it is none. */
export function textOf(value: unknown, most = 100): string | undefined {
	const text = typeof value === "string" ? value.trim().slice(0, most) : "";
	return text === "" ? undefined : text;
}

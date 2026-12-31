// The links people paste, taken apart into checked names: no address is ever fetched as it was given.

/** A GitHub repo at a branch, tag or commit; `HEAD`: its default branch. */
export type Repo = { readonly owner: string; readonly name: string; readonly ref: string };

export type Link =
	/** `theme`: the one of its themes the link is to, as the address writes its name. */
	| { readonly kind: "extension"; readonly id: string; readonly theme?: string }
	/** `file`: the one of the gist's files the link is to, as the address writes its name. */
	| { readonly kind: "gist"; readonly id: string; readonly file?: string }
	/** `path` is from the repo's root, which is empty. */
	| { readonly kind: "folder" | "file"; readonly repo: Repo; readonly path: string };

/** An extension's full name: its publisher's, a dot and its own. */
export const EXTENSION = /^[\w-]+\.[\w-]+$/;

const GIST = /^[0-9a-f]{20,40}$/;
const gist = (id: string, file: string | undefined): Link => ({
	kind: "gist",
	id,
	...(file === undefined ? {} : { file }),
});

/** Whether the gist's file called `name` is the one an address calls `file`, which it writes with dashes. */
export const isFileOf = (name: string, file: string) =>
	name === file || name.toLowerCase().replace(/[^a-z0-9_]+/g, "-") === file.toLowerCase();

/** What `text` links to; `undefined`: nothing that can be used. */
export function parseLink(text: string): Link | undefined {
	const url = URL.parse(text.trim());
	if (url === null || !/^https?:$/.test(url.protocol)) return undefined;
	const host = url.hostname.replace(/^www\./, "");
	if (host === "marketplace.visualstudio.com") {
		const id = url.searchParams.get("itemName") ?? "";
		return url.pathname === "/items" && EXTENSION.test(id) ? { kind: "extension", id } : undefined;
	}
	let parts: string[];
	try {
		parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
	} catch {
		return undefined;
	}
	if (host === "vscodethemes.com") {
		const [e, id = "", theme, ...rest] = parts;
		if (e !== "e" || !EXTENSION.test(id) || rest.length > 0) return undefined;
		return theme === undefined ? { kind: "extension", id } : { kind: "extension", id, theme };
	}
	if (host === "gist.github.com") {
		// With its maker's name before it, or without.
		const id = parts.slice(0, 2).find((part) => GIST.test(part));
		return id === undefined ? undefined : gist(id, /^#file-(.+)$/.exec(url.hash)?.[1]);
	}
	if (host === "gist.githubusercontent.com") {
		const [, id = "", raw] = parts;
		return GIST.test(id) && raw === "raw" ? gist(id, parts.length > 3 ? parts.at(-1) : undefined) : undefined;
	}
	if (host !== "github.com") return undefined;
	// A branch with a "/" in its name can't be told from the path after it: the first part is taken as the branch.
	const [owner = "", given = "", view, ref = "HEAD", ...rest] = parts;
	const name = given.replace(/\.git$/, "");
	if (!/^[\w-]+$/.test(owner) || !/^[\w.-]+$/.test(name) || /^\.+$/.test(name)) return undefined;
	if (!/^[\w.+@-]+$/.test(ref) || /^\.+$/.test(ref)) return undefined;
	const path = pathIn("", rest.join("/"));
	if (path === undefined) return undefined;
	const repo = { owner, name, ref };
	if (view === undefined || view === "tree") return { kind: "folder", repo, path };
	return view === "blob" && /\.jsonc?$/i.test(path) ? { kind: "file", repo, path } : undefined;
}

/** `path` as written in a file of `folder`, from the repo's root; `undefined`: it leaves the repo. */
export function pathIn(folder: string, path: string): string | undefined {
	const parts: string[] = [];
	for (const part of `${folder}/${path}`.split(/[\\/]/)) {
		if (part === "" || part === ".") continue;
		if (part !== "..") parts.push(part);
		else if (parts.pop() === undefined) return undefined;
	}
	const joined = parts.join("/");
	// Half a surrogate pair can't be put in an address.
	return joined.isWellFormed() ? joined : undefined;
}

/** The folder a file is in. */
export function folderOf(path: string): string {
	return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

// The sites as a test wants them: what each address answers, and every request made.
import type { Fetch } from "../../src/install/download.ts";

export const MARKETPLACE =
	"https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery?api-version=3.0-preview.1";

/** A string or an object is a page that is there; a number, a refusal. */
export type Pages = Readonly<Record<string, unknown>>;

export function fakeFetch(pages: Pages): { readonly fetch: Fetch; readonly asked: string[] } {
	const asked: string[] = [];
	return {
		asked,
		fetch: async (url, init) => {
			asked.push(url);
			if (init.redirect !== "manual") throw new Error("a redirect could be followed");
			const page = pages[url] ?? 404;
			if (page instanceof Error) throw page;
			if (page instanceof Response) return page;
			if (Buffer.isBuffer(page)) return new Response(new Uint8Array(page));
			if (typeof page === "number") return new Response("", { status: page });
			return new Response(typeof page === "string" ? page : JSON.stringify(page));
		},
	};
}

/** The files of a repo's default branch. */
export function repo(name: string, files: Pages): Pages {
	return Object.fromEntries(
		Object.entries(files).map(([path, file]) => [`https://raw.githubusercontent.com/${name}/HEAD/${path}`, file]),
	);
}

/** GitHub's list of a repo's files. */
export function tree(name: string, paths: readonly string[]): Pages {
	return {
		[`https://api.github.com/repos/${name}/git/trees/HEAD?recursive=1`]: { tree: paths.map((path) => ({ path })) },
	};
}

/** The Marketplace's answer for an extension whose source is `source`. */
export function listed(source?: string): Pages {
	const properties =
		source === undefined ? [] : [{ key: "Microsoft.VisualStudio.Services.Links.Source", value: source }];
	return { [MARKETPLACE]: { results: [{ extensions: [{ versions: [{ properties }] }] }] } };
}

/** A theme's file. */
export const theme = (background: string, more: object = {}) => ({
	colors: { "editor.background": background },
	...more,
});

/** Where the package of an extension is. */
export function packageOf(publisher: string, name: string): string {
	return `https://marketplace.visualstudio.com/_apis/public/gallery/publishers/${publisher}/vsextensions/${name}/latest/vspackage`;
}

/** Where vscodethemes.com answers a search. */
export function siteSearch(text: string, sort: string, page: number): string {
	return `https://vscodethemes.com/?index&${new URLSearchParams({ q: text, sort, page: String(page), _data: "routes/_index" })}`;
}

/** Where vscodethemes.com answers with an extension's themes, a few at a time, beside the one of `slug`. */
export function siteThemes(id: string, slug: string, page: number): string {
	return `https://vscodethemes.com/e/${id}/${slug}?${new URLSearchParams({ page: String(page), _data: "routes/e.$slug.$theme" })}`;
}

/** Where vscodethemes.com sends from an extension's own page, to one of its themes'. */
export function sitePlace(id: string, slug: string): Pages {
	const headers = { "x-remix-redirect": `/e/${id}/${slug}` };
	return {
		[`https://vscodethemes.com/e/${id}?_data=routes%2Fe.%24slug._index`]: new Response(null, {
			status: 204,
			headers,
		}),
	};
}

/** An extension as vscodethemes.com lists it. */
export function siteExtension(id: string, names: readonly string[], more: object = {}) {
	const [publisherName, name] = id.split(".");
	return {
		name,
		displayName: id,
		publisherName,
		publisherDisplayName: publisherName?.toUpperCase(),
		totalThemes: names.length,
		themes: names.map((displayName) => {
			const slug = displayName.toLowerCase().replaceAll(" ", "-");
			const url = `https://images.vscodethemes.com/${id}/${slug}.svg`;
			return { name: slug, displayName, editorBackground: "#102030", url };
		}),
		...more,
	};
}

export function siteAnswer(extensions: readonly unknown[], total = extensions.length) {
	return { results: { total, extensions } };
}

// Whether a set knows a file in particular, or has only an icon for any file like it.

/**
 * The icon of the first of `files` that has one of its own: `a.py` another than a file without an ending, `vite.config.ts`
 * also another than any `.ts`. `iconOf`: of a file, by its name; `undefined`: not known yet. `unknown`: the names to ask
 * for first.
 */
export function ownIcon(
	files: readonly string[],
	iconOf: (name: string) => number | undefined,
): { readonly icon?: number; readonly unknown: readonly string[] } {
	for (const file of files) {
		const dot = file.lastIndexOf(".");
		const ending = `a${file.slice(dot)}`;
		// `.npmrc` and `dockerfile` have no ending.
		const plain = dot < 1 || file === ending ? ["a"] : ["a", ending];
		const unknown = [file, ...plain].filter((name) => iconOf(name) === undefined);
		if (unknown.length > 0) return { unknown };
		const icon = iconOf(file)!;
		if (icon >= 0 && !plain.some((name) => iconOf(name) === icon)) return { icon, unknown };
	}
	return { unknown: [] };
}

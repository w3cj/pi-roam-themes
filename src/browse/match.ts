// Which of the site's variants each theme found in an extension is, so each is shown with its own picture and no other's.

import { plainName } from "../names.ts";

/**
 * The variant of each of `themes` that has one: first by the very same name, then by its letters and digits. A name two
 * themes or two variants share says nothing. One theme and one variant are the same whatever they are called.
 */
export function matchVariants<T extends { readonly name: string }, V extends { readonly name: string }>(
	themes: readonly T[],
	variants: readonly V[],
	total: number,
): ReadonlyMap<T, V> {
	const [theme] = themes;
	const [variant] = variants;
	if (total === 1 && themes.length === 1 && theme !== undefined && variant !== undefined)
		return new Map([[theme, variant]]);
	const matched = new Map<T, V>();
	const taken = new Set<V>();
	for (const key of [(name: string) => name, plainName]) {
		const left = Map.groupBy(
			themes.filter((each) => !matched.has(each)),
			({ name }) => key(name),
		);
		const free = Map.groupBy(
			variants.filter((each) => !taken.has(each)),
			({ name }) => key(name),
		);
		for (const [name, [first, ...others]] of left) {
			const [only, ...more] = free.get(name) ?? [];
			if (name === "" || first === undefined || only === undefined || others.length + more.length > 0) continue;
			matched.set(first, only);
			taken.add(only);
		}
	}
	return matched;
}

/** The one of `themes` that an address calls `named`; the first when that isn't one alone. */
export function themeNamed<T extends { readonly name: string }>(
	themes: readonly T[],
	named: string | undefined,
): T | undefined {
	const plain = plainName(named ?? "");
	const [theme, ...others] = plain === "" ? [] : themes.filter(({ name }) => plainName(name) === plain);
	return theme === undefined || others.length > 0 ? themes[0] : theme;
}

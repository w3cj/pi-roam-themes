// The colors of a theme as its picture on vscodethemes.com has them: a drawing of an editor, with each color as text.

import { opaque } from "../color.ts";

const MOST = 8;

/** Those `svg` uses most, as `#rrggbb`. */
export function mainColors(svg: string): string[] {
	const counts = new Map<string, number>();
	for (const [, written] of svg.matchAll(/(?:fill|stroke)="(#[0-9a-f]{3,8})"/gi)) {
		const color = opaque(written);
		if (color !== undefined) counts.set(color, (counts.get(color) ?? 0) + 1);
	}
	return [...counts]
		.toSorted((a, b) => b[1] - a[1])
		.slice(0, MOST)
		.map(([color]) => color);
}

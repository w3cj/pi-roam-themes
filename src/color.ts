// Colors as VS Code themes write them (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`), and the few sums on them.

/** An opaque color, `#rrggbb` in lower case. */
export type Hex = `#${string}`;

type Channels = readonly [number, number, number];

/** A theme's color laid over `ground` (its alpha counts), or `undefined` when it is no hex color. */
export function over(color: unknown, ground: Hex): Hex | undefined {
	const read = parse(color);
	return read === undefined ? undefined : mix(ground, read.hex, read.alpha);
}

/** For `colors`, a theme's by their keys: those of `keys` that it sets, laid over `ground`. */
export function shownOver(colors: Readonly<Record<string, unknown>>, ground: Hex) {
	return (...keys: readonly string[]): readonly Hex[] =>
		keys.flatMap((key) => {
			const color = over(colors[key], ground);
			return color === undefined ? [] : [color];
		});
}

/** A theme's color without its alpha, or `undefined` when it is no hex color. */
export function opaque(color: unknown): Hex | undefined {
	return parse(color)?.hex;
}

/** `from` moved toward `to` by `amount` (0 to 1). */
export function mix(from: Hex, to: Hex, amount: number): Hex {
	const a = channels(from);
	const b = channels(to);
	return hexOf([0, 1, 2].map((i) => a[i as 0] + (b[i as 0] - a[i as 0]) * amount));
}

/** `color` at `alpha`, as CSS. */
export function faded(color: Hex, alpha: number): string {
	return `rgb(${channels(color).join(" ")} / ${alpha})`;
}

/** WCAG's contrast ratio, 1 to 21. */
export function contrast(a: Hex, b: Hex): number {
	const [x, y] = [luminance(a), luminance(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Black or white, whichever reads better on `ground`. */
export function readableOn(ground: Hex): Hex {
	return contrast("#ffffff", ground) >= contrast("#000000", ground) ? "#ffffff" : "#000000";
}

/** How far `color` is from gray: 0 to 255. */
export function colorfulness(color: Hex): number {
	return Math.max(...channels(color)) - Math.min(...channels(color));
}

/** Whether `color` is plainly blue: neither a gray, nor nearer to teal or purple. */
export function isBlue(color: Hex): boolean {
	const hue = hueOf(color);
	return hue !== undefined && hue >= 195 && hue <= 255;
}

/** The hue of `color` in degrees, red at 0; `undefined`: it is about gray. */
export function hueOf(color: Hex): number | undefined {
	const [r, g, b] = channels(color);
	const spread = colorfulness(color);
	if (spread < 30) return undefined;
	const most = Math.max(r, g, b);
	if (most === b) return 240 + (60 * (r - g)) / spread;
	return most === g ? 120 + (60 * (b - r)) / spread : (360 + (60 * (g - b)) / spread) % 360;
}

/** The least contrast `color` has with any of `grounds`. */
export function leastContrast(color: Hex, grounds: readonly Hex[]): number {
	return Math.min(...grounds.map((ground) => contrast(color, ground)));
}

/** `color`, moved toward black or white only as far as it needs for a contrast of `least` with every ground. */
export function legible(color: Hex, grounds: readonly [Hex, ...Hex[]], least: number): Hex {
	const end = readableOn(grounds[0]);
	for (let step = 0; step < 20; step += 1) {
		const moved = mix(color, end, step / 20);
		if (leastContrast(moved, grounds) >= least) return moved;
	}
	return end;
}

function parse(color: unknown): { readonly hex: Hex; readonly alpha: number } | undefined {
	if (typeof color !== "string") return undefined;
	const digits = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(color.trim())?.[1]?.toLowerCase();
	if (digits === undefined) return undefined;
	const full = digits.length < 6 ? [...digits].map((digit) => digit + digit).join("") : digits;
	return {
		hex: `#${full.slice(0, 6)}`,
		alpha: full.length === 8 ? Number.parseInt(full.slice(6), 16) / 255 : 1,
	};
}

function channels(hex: Hex): Channels {
	const value = Number.parseInt(hex.slice(1), 16);
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function hexOf(values: readonly number[]): Hex {
	return `#${values.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex: Hex): number {
	const [r, g, b] = channels(hex).map((value) => {
		const part = value / 255;
		return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// The 16 colors Pi Roam draws a terminal in, worked out as it does from the page's text and background. Its plugin API has
// no way to ask for them, and the themes' own are put in their place by matching them (`terminal-css.ts`).
//
// A copy, with only the parts the 16 need, of Pi Roam's `plugins/terminals/terminal-palette.ts`, `color-levels.ts` and
// `color-space.ts`. `test/terminal/pi-palette.test.ts` compares it with the installed Pi Roam. When they differ, copy again.
//
// Copyright (c) 2026 Earendil Inc., MIT license: `licenses/pi.txt`. The OKHSL math is a port of Björn Ottosson's
// (https://bottosson.github.io/posts/colorpicker/), Copyright (c) 2021 Björn Ottosson, MIT license:
// `licenses/oklab.txt`.

import { contrast, type Hex } from "../color.ts";

type Rgb = { readonly r: number; readonly g: number; readonly b: number };

type Scheme = "light" | "dark";

/** ANSI colors 0-15 of a terminal on a page of these colors. */
export function piPalette(page: { readonly foreground: Hex; readonly background: Hex }): readonly Hex[] {
	const background = rgbOf(page.background);
	const scheme = schemeOf(background, rgbOf(page.foreground));
	const exact = solve(background, scheme, 0);
	if (exact !== undefined) return exact.map(hexOf);
	// A mid-gray background can't fit every level: they relax as little as possible. Full relaxation always fits.
	let [low, high] = [0, 2];
	let colors = solve(background, scheme, high) ?? [];
	for (let index = 0; index < 20; index += 1) {
		const middle = (low + high) / 2;
		const attempt = solve(background, scheme, middle);
		if (attempt !== undefined) [high, colors] = [middle, attempt];
		else low = middle;
	}
	return colors.map(hexOf);
}

function schemeOf(background: Rgb, foreground: Rgb): Scheme {
	const white = contrast("#ffffff", hexOf(background));
	const black = contrast("#000000", hexOf(background));
	const [text, ground] = [lightnessOf(foreground), lightnessOf(background)];
	if (Math.abs(text - ground) > 0.05) {
		const scheme = text > ground ? "dark" : "light";
		if ((scheme === "dark" ? white : black) >= TEXT_CONTRAST) return scheme;
	}
	return white >= black ? "dark" : "light";
}

const both = (level: Level): Record<Scheme, Level> => ({ dark: level, light: level });

/** The family of each ANSI color, and the level it reaches on the background. */
const ANSI: readonly (readonly [Family, Readonly<Record<Scheme, Level>>])[] = [
	["neutral", { dark: "track", light: "text" }],
	["red", both("readable")],
	["green", both("readable")],
	["yellow", both("readable")],
	["blue", both("readable")],
	["violet", both("readable")],
	["calamine", both("readable")],
	["neutral", { dark: "emphasis", light: "subtle" }],
	["neutral", { dark: "subtle", light: "readable" }],
	["red", both("emphasis")],
	["green", both("emphasis")],
	["yellow", both("emphasis")],
	["blue", both("emphasis")],
	["violet", both("emphasis")],
	["calamine", both("emphasis")],
	["neutral", { dark: "text", light: "track" }],
];

/** The 16 at relaxation `t`; `undefined` when a level, also of the selection and the text on it, is out of reach. */
function solve(background: Rgb, scheme: Scheme, t: number): readonly Rgb[] | undefined {
	const targetOn = (level: Level, surface: Rgb) => {
		const value = relaxedTarget(level, scheme, lightnessOf(surface), t);
		return value === undefined || value < 0 || value > 1 ? undefined : value;
	};
	const panel = targetOn("panel", background);
	if (panel === undefined) return undefined;
	const selection = limitPanel(panel, background, scheme);
	if (targetOn("text", background) === undefined || targetOn("textOnPanel", selection) === undefined) return undefined;
	const colors: Rgb[] = [];
	for (const [family, level] of ANSI) {
		const lightness = targetOn(level[scheme], background);
		if (lightness === undefined) return undefined;
		colors.push(paint(family, lightness));
	}
	return colors;
}

/** The selection's color at `lightness`, or nearer the background's: white (or black) text has to read on it. */
function limitPanel(lightness: number, background: Rgb, scheme: Scheme): Rgb {
	const text = scheme === "dark" ? "#ffffff" : "#000000";
	const readable = (color: Rgb) => contrast(text, hexOf(color)) >= TEXT_CONTRAST;
	const color = paint("blue", lightness);
	if (readable(color)) return color;
	let [low, high] = [lightnessOf(background), lightness];
	for (let index = 0; index < 20; index += 1) {
		const middle = (low + high) / 2;
		if (readable(paint("blue", middle))) low = middle;
		else high = middle;
	}
	return paint("blue", low);
}

/** A family's color at an OKLab lightness. */
function paint(family: Family, oklabLightness: number): Rgb {
	const lightness = okhslLightness(oklabLightness);
	const [hue, min, max] = FAMILIES[family];
	return okhslToRgb(hue, min + (max - min) * bellWeight(lightness), lightness);
}

const TEXT_CONTRAST = 4.5;

/** The families' OKHSL hue, and their saturation at black and white, and in the middle. */
const FAMILIES = {
	neutral: [231.49, 0.02, 0.08],
	blue: [231.49, 0.1, 0.68],
	green: [158.68, 0.1, 0.76],
	red: [20, 0.1, 0.92],
	yellow: [82.36, 0.5, 1],
	violet: [295, 0.2, 0.6],
	calamine: [202.43, 0.1, 0.74],
} as const;

type Family = keyof typeof FAMILIES;

/**
 * Target-lightness curves: a polynomial in the surface's OKLab lightness giving the OKLab lightness a colour
 * needs on it. `reachable` is the range of surface lightness where the level can be reached; beyond it the
 * level is relaxed. Fitted to the reference design of pi's themes: on dark surfaces they aim for nearly fixed
 * lightness; on light ones the required difference grows as the surface darkens.
 */
interface Curve {
	readonly coefficients: readonly number[];
	readonly reachable: readonly [number, number];
}

const LEVELS = {
	panel: {
		dark: { coefficients: [0.29131, -0.39746, 2.33185, -0.85524, -1.2076, 0.86276], reachable: [0, 0.979] },
		light: { coefficients: [-3.74073, 27.94549, -78.44258, 112.6798, -79.60015, 22.11277], reachable: [0.348, 1] },
	},
	track: {
		dark: { coefficients: [0.39028, -0.23015, 0.83573, 2.43829, -4.38292, 2.01582], reachable: [0, 0.946] },
		light: { coefficients: [-5.24921, 38.37322, -107.28833, 152.10005, -106.17127, 29.18061], reachable: [0.368, 1] },
	},
	subtle: {
		dark: { coefficients: [0.56762, -0.02475, -0.5383, 5.12628, -7.10931, 3.17324], reachable: [0, 0.848] },
		light: {
			coefficients: [-232.85459, 1376.54473, -3249.11801, 3827.91186, -2248.29472, 526.55751],
			reachable: [0.657, 1],
		},
	},
	readable: {
		dark: { coefficients: [0.66937, 0.04704, -1.06871, 6.43941, -8.9332, 4.17229], reachable: [0, 0.77] },
		light: {
			coefficients: [-1554.52576, 8733.56817, -19604.93507, 21977.72696, -12300.99599, 2749.81288],
			reachable: [0.751, 1],
		},
	},
	emphasis: {
		dark: { coefficients: [0.7303, 0.07695, -1.31626, 7.1681, -10.14436, 4.92846], reachable: [0, 0.712] },
		light: {
			coefficients: [-4948.31942, 26870.91986, -58334.48399, 63280.17197, -34298.01053, 7430.30146],
			reachable: [0.811, 1],
		},
	},
	textOnPanel: {
		dark: { coefficients: [0.86713, 0.05232, -0.89428, 4.79014, -5.5432, 1.75023], reachable: [0, 0.542] },
		light: {
			coefficients: [-8570.89457, 43954.60805, -90084.00702, 92220.6791, -47152.15802, 9632.27113],
			reachable: [0.867, 1],
		},
	},
	text: {
		dark: { coefficients: [0.89242, 0.02311, -0.44862, 2.34417, -0.06084, -2.63844], reachable: [0, 0.5] },
		light: {
			coefficients: [-2004.67048, 6664.47299, -6060.70202, -1792.61209, 5133.82359, -1939.85583],
			reachable: [0.894, 1],
		},
	},
} satisfies Record<string, Record<Scheme, Curve>>;

type Level = keyof typeof LEVELS;

/**
 * The lightness a level needs on a surface, relaxed by `t`: from 0 to 1, levels stronger than the readable floor
 * move toward it; from 1 to 2, all levels move toward the surface itself. Undefined, unrelaxed, where the level
 * cannot be reached.
 */
function relaxedTarget(level: Level, scheme: Scheme, surfaceL: number, t: number): number | undefined {
	const extreme = scheme === "dark" ? 1 : 0;
	const reached = levelTarget(level, scheme, surfaceL);
	if (reached === undefined && t === 0) return undefined;
	const distance = (reached ?? extreme) - surfaceL;
	const floor = (levelTarget(READABLE_FLOOR[scheme], scheme, surfaceL) ?? extreme) - surfaceL;
	const compressed = Math.abs(distance) > Math.abs(floor) ? distance - (distance - floor) * Math.min(t, 1) : distance;
	return surfaceL + compressed * (1 - Math.max(0, t - 1));
}

/** Relaxation compresses levels stronger than this one toward it before weakening all levels. */
const READABLE_FLOOR: Record<Scheme, Level> = { dark: "readable", light: "subtle" };

/** The target lightness for a level on a surface, or undefined where the level cannot be reached. */
function levelTarget(level: Level, scheme: Scheme, surfaceL: number): number | undefined {
	const curve: Curve = LEVELS[level][scheme];
	if (surfaceL < curve.reachable[0] || surfaceL > curve.reachable[1]) return undefined;
	return curve.coefficients.reduce((sum, coefficient, power) => sum + coefficient * surfaceL ** power, 0);
}

/** Saturation weight at a lightness: a Gaussian (center 0.5, sigma 0.25), 0 at black and white, 1 in the middle. */
function bellWeight(lightness: number): number {
	const gaussian = (x: number): number => Math.exp(-((x - 0.5) ** 2) / (2 * 0.25 ** 2));
	return (gaussian(lightness) - gaussian(0)) / (1 - gaussian(0));
}

type Vector = [number, number, number];

type Matrix = readonly [Vector, Vector, Vector];

const multiply = (m: Matrix, [x, y, z]: Vector): Vector =>
	m.map((row) => row[0] * x + row[1] * y + row[2] * z) as Vector;

const LINEAR_SRGB_TO_LMS: Matrix = [
	[0.4122214694707629, 0.5363325372617349, 0.0514459932675022],
	[0.2119034958178251, 0.6806995506452344, 0.1073969535369405],
	[0.0883024591900564, 0.2817188391361215, 0.6299787016738222],
];

const LMS_TO_LAB: Matrix = [
	[0.210454268309314, 0.793617774702305, -0.0040720430116193],
	[1.9779985324311684, -2.42859224204858, 0.450593709617411],
	[0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
];

const LAB_TO_LMS: Matrix = [
	[1, 0.3963377773761749, 0.2158037573099136],
	[1, -0.1055613458156586, -0.0638541728258133],
	[1, -0.0894841775298119, -1.2914855480194092],
];

const LMS_TO_LINEAR_SRGB: Matrix = [
	[4.0767416360759583, -3.3077115392580629, 0.2309699031821043],
	[-1.2684379732850315, 2.6097573492876882, -0.341319376002657],
	[-0.0041960761386756, -0.7034186179359362, 1.7076146940746117],
];

/**
 * Per sRGB channel (red, green, blue): the (a, b) half-plane where that channel clips
 * first, and the polynomial approximating the maximum saturation there.
 */
const SATURATION_FIT: [[number, number], number[]][] = [
	[
		[-1.8817031, -0.80936501],
		[1.19086277, 1.76576728, 0.59662641, 0.75515197, 0.56771245],
	],
	[
		[1.8144408, -1.19445267],
		[0.73956515, -0.45954404, 0.08285427, 0.12541073, -0.14503204],
	],
	[
		[0.13110758, 1.81333971],
		[1.35733652, -0.00915799, -1.1513021, -0.50559606, 0.00692167],
	],
];

const K1 = 0.206;

const K2 = 0.03;

const K3 = (1 + K1) / (1 + K2);

const okhslLightness = (x: number): number => 0.5 * (K3 * x - K1 + Math.sqrt((K3 * x - K1) ** 2 + 4 * K2 * K3 * x));

const oklabLightness = (x: number): number => (x * x + K1 * x) / (K3 * (x + K2));

/** sRGB transfer function: linear to encoded channel, both 0-1. */
const linearToSrgb = (value: number): number =>
	value > 0.0031308 ? 1.055 * value ** (1 / 2.4) - 0.055 : 12.92 * value;

/** Inverse sRGB transfer function: encoded to linear channel, both 0-1. */
const srgbToLinear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

/** Oklab [L, a, b] to linear sRGB [r, g, b] (0-1, may leave the gamut). */
function oklabToLinearSrgb(lab: Vector): Vector {
	return multiply(LMS_TO_LINEAR_SRGB, multiply(LAB_TO_LMS, lab).map((value) => value ** 3) as Vector);
}

/** The OKLab lightness of a color, 0 to 1. */
function lightnessOf({ r, g, b }: Rgb): number {
	return multiply(
		LMS_TO_LAB,
		multiply(LINEAR_SRGB_TO_LMS, [r / 255, g / 255, b / 255].map(srgbToLinear) as Vector).map(Math.cbrt) as Vector,
	)[0];
}

/** Linear sRGB [r, g, b] to sRGB channels (0-255, rounded), clipping out-of-gamut channels. */
function linearSrgbToRgb(linear: Vector): Rgb {
	const [r, g, b] = linear.map((value) => Math.round(Math.min(1, Math.max(0, linearToSrgb(value))) * 255));
	return { r, g, b };
}

/** Rate of change of each cube-root LMS component along a chroma direction (a, b). */
function lmsSlopes(a: number, b: number): Vector {
	return [LAB_TO_LMS[0], LAB_TO_LMS[1], LAB_TO_LMS[2]].map((row) => row[1] * a + row[2] * b) as Vector;
}

/** Largest saturation (C/L) inside sRGB for hue (a, b): polynomial fit plus one Halley step. */
function maxSaturation(a: number, b: number): number {
	const channel = SATURATION_FIT.findIndex(([[x, y]], index) => index === 2 || x * a + y * b > 1);
	const [k0, k1, k2, k3, k4] = SATURATION_FIT[channel][1];
	const weights = LMS_TO_LINEAR_SRGB[channel];
	const saturation = k0 + k1 * a + k2 * b + k3 * a * a + k4 * a * b;

	const slopes = lmsSlopes(a, b);
	const base = slopes.map((k) => 1 + saturation * k);
	const dot = (values: number[]) => values.reduce((sum, value, index) => sum + weights[index] * value, 0);
	const f = dot(base.map((value) => value ** 3));
	const f1 = dot(base.map((value, index) => 3 * slopes[index] * value ** 2));
	const f2 = dot(base.map((value, index) => 6 * slopes[index] ** 2 * value));
	return saturation - (f * f1) / (f1 * f1 - 0.5 * f * f2);
}

/** Oklab lightness and chroma of the most saturated sRGB color of hue (a, b). */
function cusp(a: number, b: number): [number, number] {
	const saturation = maxSaturation(a, b);
	const lightness = Math.cbrt(1 / Math.max(...oklabToLinearSrgb([1, saturation * a, saturation * b])));
	return [lightness, lightness * saturation];
}

/** Chroma where the constant-lightness line at `lightness` leaves the sRGB gamut. */
function maxChroma(a: number, b: number, lightness: number, [cuspL, cuspC]: [number, number]): number {
	if (lightness <= cuspL) return (cuspC * lightness) / cuspL;
	// Upper half: triangle edge, then one Halley step against each channel reaching 1.
	const t = (cuspC * (lightness - 1)) / (cuspL - 1);
	const slopes = lmsSlopes(a, b);
	const lms = slopes.map((k) => lightness + t * k);
	const cubes = lms.map((value) => value ** 3);
	const first = lms.map((value, index) => 3 * slopes[index] * value ** 2);
	const second = lms.map((value, index) => 6 * slopes[index] ** 2 * value);
	const dot = (row: Vector, values: number[]) => row[0] * values[0] + row[1] * values[1] + row[2] * values[2];
	const steps = LMS_TO_LINEAR_SRGB.map((row) => {
		const f = dot(row, cubes) - 1;
		const f1 = dot(row, first);
		const f2 = dot(row, second);
		const u = f1 / (f1 * f1 - 0.5 * f * f2);
		return u >= 0 ? -f * u : Number.MAX_VALUE;
	});
	return t + Math.min(...steps);
}

/** OKHSL's chroma reference points at lightness L and hue (a, b): [c0, cMid, cMax]. */
function chromaStops(L: number, a: number, b: number): [number, number, number] {
	const peak = cusp(a, b);
	const cMax = maxChroma(a, b, L, peak);
	const k = cMax / Math.min(L * (peak[1] / peak[0]), (1 - L) * (peak[1] / (1 - peak[0])));
	const midS =
		0.11516993 +
		1 /
			(7.4477897 +
				4.1590124 * b +
				a *
					(-2.19557347 +
						1.75198401 * b +
						a * (-2.13704948 - 10.02301043 * b + a * (-4.24894561 + 5.38770819 * b + 4.69891013 * a))));
	const midT =
		0.11239642 +
		1 /
			(1.6132032 -
				0.68124379 * b +
				a *
					(0.40370612 +
						0.90148123 * b +
						a * (-0.27087943 + 0.6122399 * b + a * (0.00299215 - 0.45399568 * b - 0.14661872 * a))));
	const cMid = 0.9 * k * Math.sqrt(Math.sqrt(1 / (1 / (L * midS) ** 4 + 1 / ((1 - L) * midT) ** 4)));
	const c0 = Math.sqrt(1 / (1 / (L * 0.4) ** 2 + 1 / ((1 - L) * 0.8) ** 2));
	return [c0, cMid, cMax];
}

function okhslToRgb(hue: number, saturation: number, lightness: number): Rgb {
	const L = oklabLightness(lightness);
	let lab: Vector = [L, 0, 0];
	if (L > 0 && L < 1 && saturation > 0) {
		const angle = (2 * Math.PI * (((hue % 360) + 360) % 360)) / 360;
		const a = Math.cos(angle);
		const b = Math.sin(angle);
		const [c0, cMid, cMax] = chromaStops(L, a, b);
		// Chroma rises from 0 through cMid at s = 0.8 to cMax at s = 1.
		let chroma: number;
		if (saturation < 0.8) {
			const t = 1.25 * saturation;
			const k1 = 0.8 * c0;
			chroma = (t * k1) / (1 - (1 - k1 / cMid) * t);
		} else {
			const t = 5 * (saturation - 0.8);
			const k1 = (0.2 * cMid ** 2 * 1.25 ** 2) / c0;
			chroma = cMid + (t * k1) / (1 - (1 - k1 / (cMax - cMid)) * t);
		}
		lab = [L, chroma * a, chroma * b];
	}
	return linearSrgbToRgb(oklabToLinearSrgb(lab));
}

function rgbOf(hex: Hex): Rgb {
	const value = Number.parseInt(hex.slice(1), 16);
	return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function hexOf({ r, g, b }: Rgb): Hex {
	return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

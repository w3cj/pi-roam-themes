// Pi Roam's own colors, to start a theme from, are those its design tokens have now.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { makeTheme } from "../../src/agent/make-theme.ts";
import type { Mode } from "../../src/palette.ts";
import { PI_ROAM_COLORS, TOKENS } from "../../src/share/pi-roam-colors.ts";

const css = readFileSync(
	new URL("../../node_modules/@earendil-works/design-tokens/dist/pi/tokens.css", import.meta.url),
	"utf8",
);
const declared = (text: string) =>
	new Map([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name!, value!]));
const all = declared(css);
const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*--semantic-color-background-canvas:[^{}]*)\}/g)];
const inMode = (mode: Mode) =>
	declared(blocks.find(([, selector = ""]) => selector.includes('"dark"') === (mode === "dark"))?.[2] ?? "");

/** `oklch(L% C H / A)` as `#rrggbb`, with its alpha where it has one. */
function hexOf(value: string, tokens: ReadonlyMap<string, string>): string {
	const [, other] = /^var\((--[\w-]+)\)$/.exec(value) ?? [];
	if (other !== undefined) return hexOf(tokens.get(other) ?? all.get(other) ?? "", tokens);
	const [light = 0, chroma = 0, hue = 0, alpha] = [...value.matchAll(/[\d.]+/g)].map(Number);
	const [L, a, b] = [light / 100, chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)];
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const channels = [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	].map((part) => (part <= 0.0031308 ? 12.92 * part : 1.055 * part ** (1 / 2.4) - 0.055));
	return `#${[...channels, ...(alpha === undefined ? [] : [alpha])]
		.map((part) =>
			Math.round(255 * Math.min(1, Math.max(0, part)))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
}

for (const mode of ["dark", "light"] as const)
	it(`has Pi Roam's ${mode} colors, and makes a theme of them`, () => {
		const tokens = inMode(mode);
		const now = Object.entries(TOKENS).map(([name, token]) => [
			name,
			hexOf(tokens.get(`--semantic-color-${token}`) ?? "", tokens),
		]);
		assert.deepEqual(PI_ROAM_COLORS[mode], Object.fromEntries(now));
		const made = makeTheme("Pi Roam", mode, PI_ROAM_COLORS[mode]);
		assert.ok(made.kind === "made", JSON.stringify(made));
	});

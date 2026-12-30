// An icon's address on the page. Those of sets that are fonts, such as VS Code's Seti, are drawn as pictures: Pi Roam's
// own icons are drawings, on which CSS can't put text.

import type { SentIcon } from "./contract.ts";
import type { Font } from "./pack.ts";

type Glyph = Extract<SentIcon, { kind: "glyph" }>;

/** Drawn this large, to be sharp at the few pixels of an icon on any screen. */
const PIXELS = 96;

/** `icon` as an address for CSS or an `<img>`: a `data:` URL, in which an SVG can run and load nothing. */
export async function iconUrl(icon: SentIcon, fontOf: FontOf): Promise<string | undefined> {
	if (icon.kind === "image") return `data:${icon.type};base64,${icon.data}`;
	const font = await fontOf(icon.font);
	return font === undefined ? undefined : drawGlyph(icon, font);
}

/** One of a set's fonts by its number, ready to draw with. */
export type FontOf = (font: number) => Promise<FontFace | undefined>;

/** Makes `font` ready to draw with, under a name of its own; `undefined`: the browser refuses it. */
export async function fontFor(name: string, { data, weight, style }: Font): Promise<FontFace | undefined> {
	try {
		return await new FontFace(
			name,
			Uint8Array.from(atob(data), (byte) => byte.charCodeAt(0)),
			{ weight, style },
		).load();
	} catch {
		return undefined;
	}
}

/** `glyph` as a `data:` URL; `undefined`: the browser draws none. */
function drawGlyph({ character, color, size }: Glyph, font: FontFace): string | undefined {
	const canvas = document.createElement("canvas");
	canvas.width = PIXELS;
	canvas.height = PIXELS;
	const context = canvas.getContext("2d");
	if (context === null) return undefined;
	document.fonts.add(font);
	context.font = `${font.style} ${font.weight} ${PIXELS * size}px "${font.family}"`;
	context.fillStyle = color ?? getComputedStyle(document.body).color;
	context.textAlign = "center";
	const { fontBoundingBoxAscent: above, fontBoundingBoxDescent: below } = context.measureText(character);
	context.fillText(character, PIXELS / 2, (PIXELS + above - below) / 2);
	document.fonts.delete(font);
	return canvas.toDataURL();
}

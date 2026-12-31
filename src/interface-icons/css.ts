// The style sheet that draws a set's icons in place of Pi Roam's, on the whole page. Pi Roam's icons have no names there:
// each is known by how its drawing begins. A rule gives that very path another drawing, so its size, color, turning and
// fading stay what Pi Roam makes them, and an icon without a match stays as it is.
//
// Safari takes the property but doesn't draw it. There each icon's `svg` becomes a mask instead, filled with its color,
// unless a file's or a row's icon is drawn on it (`src/icons/css.ts`, `src/row-icons/css.ts`).
//
// With forced colors the page keeps Pi Roam's icons.

import { BOX } from "./box.ts";
import { CODICONS, STARTS } from "./drawings.ts";
import { INVITE, LAYERS, MATCHES } from "./matches.ts";

/** A set's drawings by VS Code's names; what it lacks is VS Code's own. */
export type Drawings = Readonly<Record<string, string>>;

/** How the browser can draw another icon: on the path itself, or as a mask. */
export type Way = "path" | "mask";

/** What the page's icons are drawn as in the way of a mask: read by the rules that lay other icons over them. */
export const MASKED = {
	background: "--cj-themes-interface-background",
	mask: "--cj-themes-interface-mask",
	fill: "--cj-themes-interface-fill",
} as const;

/** Only what a path is written with: a set's drawings come from a stranger's font. */
const PATH = /^[\dMLHVCSQTAZmlhvcsqtaz .-]+$/;

/** What stands for Pi Roam's `icon` in a set; `undefined`: nothing that can be drawn. */
export function drawingOf(icon: string, drawings: Drawings): string | undefined {
	const names = MATCHES[icon];
	return names === undefined ? undefined : drawingNamed(names, drawings);
}

/** The drawing of the first of `names` that a set has, else VS Code's own of the first. */
export function drawingNamed(names: readonly [string, ...string[]], drawings: Drawings): string | undefined {
	const own = names.find((name) => Object.hasOwn(drawings, name));
	const drawing = own === undefined ? CODICONS[names[0]] : drawings[own];
	return drawing !== undefined && PATH.test(drawing) ? drawing : undefined;
}

export function interfaceCss(drawings: Drawings, way: Way): string {
	const ruleFor = (start: string, box: number, drawing: string | undefined) => {
		if (drawing === undefined) return [];
		return [way === "path" ? pathRule(start, box, drawing) : maskRule(start, drawing)];
	};
	const rules = [
		...Object.keys(MATCHES).flatMap((icon) => {
			const [start, box] = STARTS[icon] ?? [];
			return start === undefined || box === undefined ? [] : ruleFor(start, box, drawingOf(icon, drawings));
		}),
		...Object.entries(LAYERS).flatMap(([start, name]) => ruleFor(start, BOX, CODICONS[name])),
		...inviteRules(drawingOf("person-add", drawings), way),
	];
	return `@media not (forced-colors:active){${rules.join("\n")}}`;
}

/** It is drawn in lines and in a box of its own: the first line becomes the icon, and the rest goes. */
function inviteRules(drawing: string | undefined, way: Way): readonly string[] {
	if (drawing === undefined) return [];
	if (way === "mask") return [maskRule(INVITE, drawing)];
	const line = `svg>path[d^="${INVITE}"]`;
	return [
		`${line}{d:path("${drawing}");fill:currentColor;stroke:none;transform:translate(480px,-427.5px) scale(.9) translate(-480px,480px)}`,
		`svg>circle:has(+path[d^="${INVITE}"]),${line}+path{display:none}`,
	];
}

/** Most of Pi Roam's icons have the drawing's own box, its top at -960; the others start at 0 and are smaller. */
function pathRule(start: string, box: number, drawing: string): string {
	const moved = box === BOX ? "" : `;transform:scale(${box / BOX}) translateY(${BOX}px)`;
	return `svg>path[d^="${start}"]{d:path("${drawing}")${moved}}`;
}

function maskRule(start: string, drawing: string): string {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -${BOX} ${BOX} ${BOX}"><path d="${drawing}"/></svg>`;
	const mask = `url("data:image/svg+xml,${encodeURIComponent(svg)}") center/contain no-repeat`;
	return `svg:has(>path[d^="${start}"]){${MASKED.background}:currentColor;${MASKED.mask}:${mask};${MASKED.fill}:#0000;background:currentColor;mask:${mask};fill:#0000}`;
}

/** Which way this browser can: one that only takes the property has a line without a length. */
export function wayHere(): Way {
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	path.style.setProperty("d", `path("M0 0L9 0")`);
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.style.cssText = "position:absolute;inline-size:0;block-size:0";
	svg.append(path);
	document.body.append(svg);
	const drawn = path.getTotalLength() > 0;
	svg.remove();
	return drawn ? "path" : "mask";
}

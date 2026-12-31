// The style sheet that draws icons in the coding app's sidebar. As with file icons, nothing on the page is changed: a
// rule for each row gives it its icon as custom properties, and a few rules draw what a row has. A session has no icon
// of its own: its icon stands in the empty column left of its name, below its project's. A project's stands on the
// folder, which still turns into an arrow under the pointer.
//
// The markup and the `--rail-*` sizes are Pi Roam's own, not a promised API. Where they no longer match, there are no
// icons.

import { quoted } from "../icons/css.ts";
import { MASKED } from "../interface-icons/css.ts";
import { shownInterface } from "../interface-icons/shown.ts";
import type { IconColor } from "./contract.ts";
import { LINE_DRAWINGS } from "./drawings.ts";

/** Shown by the session's row, or the project's. */
export type Row = { readonly workspace: string; readonly session: boolean };

/** What a row shows: a drawing in a color, or a picture as it is. `faint`: it only holds the place of one. */
export type Look =
	| { readonly kind: "line"; readonly id: string; readonly color: IconColor | "faint" }
	| { readonly kind: "picture"; readonly url: string };

const SENDER = (index: number) => `var(--semantic-color-text-message-sender-${index})`;

/** Pi Roam's own colors for people's names, which it makes readable in either mode, and each theme too. */
export const COLOR_CSS: Readonly<Record<IconColor, string>> = {
	default: "currentColor",
	red: SENDER(2),
	orange: `color-mix(in oklab, ${SENDER(2)}, ${SENDER(6)})`,
	yellow: SENDER(6),
	green: SENDER(3),
	teal: SENDER(5),
	blue: SENDER(1),
	purple: SENDER(4),
};

/** Seen, but less than an icon that says something. */
const FAINT = "color-mix(in srgb, currentColor 45%, transparent)";

const OWN = "--cj-themes-row";
const SIZE = "var(--semantic-dimension-size-icon)";
const START = "var(--rail-row-start, 0px)";
const STEP = "var(--rail-step, 0px)";
const DEPTH = "var(--rail-depth, 0)";
// Forced colors would take the color of a mask, and leave nothing.
const DRAWN = `background:var(${OWN}-background,none);mask:var(${OWN}-mask,none);forced-color-adjust:none`;

const ROW = "[data-coding-row][data-coding-row]";
const FOLD = "[data-coding-fold]";

/** The rules that don't depend on the rows. */
export const ROW_DRAWING: readonly string[] = [
	`${ROW}::before{content:var(${OWN}-session,none);position:absolute;inset-block:0;margin-block:auto;inline-size:${SIZE};block-size:${SIZE};pointer-events:none;inset-inline-start:calc(${START} + max(${DEPTH} - 1, 0)*${STEP});${DRAWN}}`,
	// At the top, where there is no column left of the name, the name makes room.
	`${ROW}${ROW}{padding-inline-start:calc(var(${OWN}-indent,0)*max(1 - ${DEPTH}, 0)*${STEP})}`,
	// A session that folds has a column for its arrow, which is empty until it is pointed at or open.
	`${FOLD}~${ROW}::before{inset-inline-start:calc(${START} + ${DEPTH}*${STEP})}`,
	`${FOLD}~${ROW}${ROW}{padding-inline-start:0}`,
	`${FOLD}:is([aria-expanded="true"],:focus-visible)~${ROW}::before{opacity:0}`,
	`@media (hover:hover){:hover>${FOLD}~${ROW}::before{opacity:0}}`,
	// Without an icon of its own, what the interface's icons drew there stays (`src/interface-icons/css.ts`).
	`${FOLD}>:first-child:not(:only-child)>svg{background:var(${OWN}-background,var(${MASKED.background},none));mask:var(${OWN}-mask,var(${MASKED.mask},none));fill:var(${OWN}-fill,var(${MASKED.fill},currentColor));forced-color-adjust:none}`,
	// Without a pointer the arrows always show: a folding session's icon stands one column left, at the top nowhere, and
	// a project's before its name.
	`@media (hover:none){${FOLD}~${ROW}${ROW}::before{content:var(${OWN}-session,var(${OWN}-project,none));inset-inline-start:calc(${START} + var(${OWN}-column,max(${DEPTH} - 1, 0))*${STEP});opacity:var(${OWN}-shown,min(${DEPTH}, 1))}${FOLD}~${ROW}${ROW}{padding-inline-start:calc(var(${OWN}-shown,0)*${STEP})}}`,
];

/**
 * With an icon on every session, a project's stand one step in, as its sessions' icons would else stand below its own and
 * the list look flat. As weak as can be: another plugin that says where they stand has the last word. A session with an
 * arrow stands in already, and a phone has no room for it.
 */
export const SESSIONS_IN = `@media (width>=48rem) and (pointer:fine){:where([data-coding-item-of="place"] [data-coding-item-of="session"]:not(:has(>div>${FOLD}))){--rail-row-start:calc(var(--rail-row-end) + var(--semantic-dimension-space-padding-small) + ${STEP})}}`;

/** A built-in icon as the picked interface icons have it, so the sidebar is of one kind, else its own drawing. */
export const lineDrawing = (id: string) => shownInterface.drawingOf(id) ?? LINE_DRAWINGS[id];

/** The rule that gives `row` its icon; `undefined`: `look` is of an icon there is no drawing for. */
export function rowRule({ workspace, session }: Row, look: Look): string | undefined {
	const path = look.kind === "line" ? lineDrawing(look.id) : undefined;
	if (look.kind === "line" && path === undefined) return undefined;
	const drawn =
		look.kind === "line"
			? `${OWN}-background:${look.color === "faint" ? FAINT : COLOR_CSS[look.color]};${OWN}-mask:url("${lineUrl(path!)}") center/contain no-repeat`
			: `${OWN}-background:url("${look.url}") center/contain no-repeat;${OWN}-mask:none`;
	const link = `[data-coding-row=${quoted(workspace)}]`;
	if (session) return `${link}{${drawn};${OWN}-session:"";${OWN}-indent:1}`;
	return `${link},[data-coding-fold=${quoted(workspace)}]{${drawn};${OWN}-project:"";${OWN}-column:calc(${DEPTH} + 1);${OWN}-shown:1;${OWN}-fill:#0000}`;
}

function lineUrl(path: string): string {
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="${path}"/></svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

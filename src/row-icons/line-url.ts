// A built-in icon as a picture to mask with: as the picked interface icons have it, so the sidebar is of one kind, else
// its own drawing.

import { shownInterface } from "../interface-icons/shown.ts";
import { LINE_DRAWINGS } from "./drawings.ts";

/** Those as wide as their box, or nearly: they can't be larger. */
const WIDE: ReadonlySet<string> = new Set([
	"all-inclusive",
	"celebration",
	"directions-bike",
	"event-repeat",
	"person-search",
	"skateboarding",
	"sports-tennis",
	"two-wheeler",
]);

/** `undefined`: there is no icon `id`. */
export function lineUrl(id: string): string | undefined {
	const own = LINE_DRAWINGS[id];
	if (own === undefined) return undefined;
	const theirs = shownInterface.drawingOf(id);
	const alone = shownInterface.read() !== undefined && theirs === undefined;
	const drawn = alone ? among(own, WIDE.has(id) ? 1 : 1.15) : `<path d="${theirs ?? own}"/>`;
	return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960">${drawn}</svg>`)}`;
}

/**
 * An icon that is alone among VS Code's, which are larger in their box and of finer lines: larger by `scale`, and with its
 * edge cut away. That comes as close as Google's own lighter drawings, which would be 34 KB more.
 */
const among = (path: string, scale: number) =>
	`<mask id="m" maskUnits="userSpaceOnUse" x="0" y="-960" width="960" height="960"><path fill="#fff" stroke="#000" stroke-width="18" transform="translate(480 -480) scale(${scale}) translate(-480 480)" d="${path}"/></mask><path mask="url(#m)" d="M0 0V-960H960V0Z"/>`;

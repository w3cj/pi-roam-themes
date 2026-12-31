// The interface icons shown now, for what draws some of the same icons itself: sessions and projects in the sidebar.

import { type Drawings, drawingNamed, drawingOf } from "./css.ts";
import { CODICONS } from "./drawings.ts";
import { BY_LOOKS, BY_MEANING } from "./session-matches.ts";

let drawings: Drawings | undefined;
const listeners = new Set<() => void>();

export const shownInterface = {
	/** `undefined`: Pi Roam's own. */
	use: (next: Drawings | undefined) => {
		if (next === drawings) return;
		drawings = next;
		for (const listener of listeners) listener();
	},
	read: () => drawings,
	/** What stands for the session icon `id` in the set shown; `undefined`: nothing, or no set is. */
	drawingOf: (id: string) => {
		if (drawings === undefined) return undefined;
		const [names, looks] = [BY_MEANING[id], BY_LOOKS[id]];
		if (names !== undefined) return drawingNamed(names, drawings);
		return looks === undefined ? drawingOf(id, drawings) : CODICONS[looks];
	},
	subscribe: (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},
};

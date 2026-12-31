// The interface icons shown now, for what draws some of the same icons itself: sessions and projects in the sidebar.

import { type Drawings, drawingOf } from "./css.ts";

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
	/** What the set has for Pi Roam's `icon`, by its Material name; `undefined`: nothing, or no set is picked. */
	drawingOf: (icon: string) => (drawings === undefined ? undefined : drawingOf(icon, drawings)),
	subscribe: (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},
};

// The picked file icon set's icons, for what draws with them beside files: sessions named after a technology.

type Source = { readonly iconOf: (files: readonly string[]) => string | undefined };

let source: Source | undefined;
const listeners = new Set<() => void>();

const changed = () => {
	for (const listener of listeners) listener();
};

export const setIcons = {
	/** The drawer of the picked set, while there is one. */
	use: (next: Source | undefined) => {
		source = next;
		changed();
	},
	changed,
	/** A `data:` URL, as `IconDrawer.iconOf` has it. */
	iconOf: (files: readonly string[]) => source?.iconOf(files),
	/** Told when more icons are known, or another set is picked. */
	subscribe: (listener: () => void) => {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},
};

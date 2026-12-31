// The theme in use, and writing its colors into the person's text.

import { useMode } from "../apply/use-mode.ts";
import { labelOf, Library, Picked, pickedTheme } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import type { ThemeEntry } from "../palette.ts";
import type { Fill } from "./contract.ts";
import { filledIn } from "./fill.ts";

export function useThemeInUse(): ThemeEntry | undefined {
	const mode = useMode();
	const library = useSaved(Library) ?? [];
	const dark = useSaved(Picked.dark);
	const light = useSaved(Picked.light);
	return pickedTheme(library, mode, (mode === "dark" ? dark : light) ?? "");
}

export function useFill(): Fill | undefined {
	const library = useSaved(Library) ?? [];
	const theme = useThemeInUse();
	if (theme === undefined) return undefined;
	const name = labelOf(library, theme);
	return { name: theme.name, fill: (text) => filledIn(text, theme, name, [theme.name, name]) };
}

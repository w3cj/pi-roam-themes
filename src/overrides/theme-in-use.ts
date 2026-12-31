// The theme in use, and what the person's text of colors calls it.

import { useMemo } from "react";
import { useMode } from "../apply/use-mode.ts";
import { isOwn, labelOf, Library, Picked, pickedTheme } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import type { ThemeEntry } from "../palette.ts";
import type { NamedTheme } from "./fill.ts";

export function useThemeInUse(): ThemeEntry | undefined {
	const mode = useMode();
	const library = useSaved(Library) ?? [];
	const dark = useSaved(Picked.dark);
	const light = useSaved(Picked.light);
	return pickedTheme(library, mode, (mode === "dark" ? dark : light) ?? "");
}

export const useThemeName = (): string | undefined => useThemeInUse()?.name;

/** `own`: the person's own, whose colors are changed in itself. `undefined`: none is in use. */
export function useNamedTheme(): (NamedTheme & { readonly own: boolean }) | undefined {
	const library = useSaved(Library);
	const theme = useThemeInUse();
	return useMemo(
		() =>
			library === undefined || theme === undefined
				? undefined
				: { colors: theme, names: [labelOf(library, theme), theme.name], own: isOwn(theme) },
		[library, theme],
	);
}

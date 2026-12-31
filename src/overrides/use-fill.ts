// Writing the colors of the theme in use into the person's text.

import { useMode } from "../apply/use-mode.ts";
import { labelOf, Library, Picked, pickedTheme } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import type { Fill } from "./contract.ts";
import { filledIn } from "./fill.ts";

export function useFill(): Fill | undefined {
	const mode = useMode();
	const library = useSaved(Library) ?? [];
	const dark = useSaved(Picked.dark);
	const light = useSaved(Picked.light);
	const theme = pickedTheme(library, mode, (mode === "dark" ? dark : light) ?? "");
	if (theme === undefined) return undefined;
	const name = labelOf(library, theme);
	return { name: theme.name, fill: (text) => filledIn(text, theme, name, [theme.name, name]) };
}

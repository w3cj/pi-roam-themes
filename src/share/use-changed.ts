// The theme in use with the person's changes, to share; `undefined`: none is in use, or nothing of it is the person's: a change, or the theme itself.

import { useMemo } from "react";
import { useSaved } from "../library/use-saved.ts";
import { withOverrides } from "../overrides/apply.ts";
import { Overrides } from "../overrides/contract.ts";
import { readOverrides } from "../overrides/read.ts";
import { useNamedTheme } from "../overrides/theme-in-use.ts";
import type { DrawnColors } from "../palette.ts";

export function useChanged(): { readonly name: string; readonly colors: DrawnColors } | undefined {
	const theme = useNamedTheme();
	const text = useSaved(Overrides);
	return useMemo(() => {
		if (theme === undefined || text === undefined) return undefined;
		const colors = withOverrides(theme.colors, theme.names, readOverrides(text).overrides);
		return colors === theme.colors && !theme.own ? undefined : { name: theme.names.at(-1) ?? "", colors };
	}, [theme, text]);
}

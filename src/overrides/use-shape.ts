// What the text of colors can say now: with the installed themes, and the colors of the one in use.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import type { Group } from "../json-editor/shape.ts";
import { labelOf, Library } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";
import { shapeOf } from "./shape.ts";
import { useThemeInUse } from "./theme-in-use.ts";

const NONE: readonly ThemeEntry[] = [];

export function useShape(): Group {
	const { t } = useMessages(messages);
	const library = useSaved(Library) ?? NONE;
	const inUse = useThemeInUse();
	return useMemo(
		() =>
			shapeOf(
				{
					about: (name) => t(`about ${name}` as "about foreground"),
					themeHas: (color) => t("themeHas", color),
					onlyWithStyles: t("onlyWithStyles"),
					oneTheme: t("oneTheme"),
				},
				inUse,
				library.map((theme) => ({ name: labelOf(library, theme), colors: theme })),
			),
		[t, library, inUse],
	);
}

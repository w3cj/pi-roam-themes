// Puts the picked themes on every page, for the page's life, and follows the person's picks live.

import { type Preference } from "@earendil-works/pi-roam/v1";
import type { JsonValue } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useMemo, useState } from "react";
import { Library, Picked, pickedPalette } from "../library/library.ts";
import { sheetFor } from "./css.ts";
import { keepSheet, keptSheet, showSheet } from "./sheet.ts";

export function ThemeHold() {
	const library = useSaved(Library);
	const dark = useSaved(Picked.dark);
	const light = useSaved(Picked.light);
	const live = useMemo(
		() =>
			library === undefined || dark === undefined || light === undefined
				? undefined
				: sheetFor({
						dark: pickedPalette(library, "dark", dark),
						light: pickedPalette(library, "light", light),
					}),
		[library, dark, light],
	);
	// Until all three answer, and while they are away, the sheet known last: at first this browser's kept one.
	const [known, setKnown] = useState(keptSheet);
	if (live !== undefined && live !== known) setKnown(live);
	const css = live ?? known;
	useLayoutEffect(() => {
		if (live !== undefined) keepSheet(live);
	}, [live]);
	useLayoutEffect(() => showSheet(css), [css]);
	// The plugin off: its colours go with it.
	useLayoutEffect(() => () => showSheet(""), []);
	return null;
}

const CURRENT = ["current"] as const;

/** The person's value, `undefined` until it is known: `usePreference` answers its default there. */
function useSaved<T extends JsonValue>(preference: Preference<T>): T | undefined {
	const hold = useHeld(MyPreferences, { key: preference.name }, CURRENT);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	return useMemo(
		() => (current === undefined ? undefined : readPreferenceValue(preference, current)),
		[preference, current],
	);
}

// A person's saved value on the page, told apart from one that isn't known yet.

import type { JsonValue, Preference } from "@earendil-works/pi-roam/v1";
import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";

const CURRENT = ["current"] as const;

/** The person's value, `undefined` until it is known: `usePreference` answers its default there. */
export function useSaved<T extends JsonValue>(preference: Preference<T>): T | undefined {
	const hold = useHeld(MyPreferences, { key: preference.name }, CURRENT);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	return useMemo(
		() => (current === undefined ? undefined : readPreferenceValue(preference, current)),
		[preference, current],
	);
}

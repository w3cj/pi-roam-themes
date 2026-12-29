// The two rows that pick a theme: in Preferences beside the chrome's Theme, and atop the plugin's own section.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { labelOf, Library, NO_THEME, offered, Picked } from "../library/library.ts";
import { messages } from "../messages.ts";
import type { Mode } from "../palette.ts";

export function DarkThemePicker(named: PreferenceControlProps) {
	return <ThemePicker {...named} mode="dark" />;
}

export function LightThemePicker(named: PreferenceControlProps) {
	return <ThemePicker {...named} mode="light" />;
}

function ThemePicker({ mode, ...named }: PreferenceControlProps & { readonly mode: Mode }) {
	const [library] = usePreference(Library);
	const [picked, pick] = usePreference(Picked[mode]);
	const { t } = useMessages(messages);
	const themes = offered(library, mode);
	return (
		<PreferenceChoice
			{...named}
			data={{ "data-preference-choice": Picked[mode].name }}
			onPick={pick}
			options={[
				{ value: NO_THEME, label: t("noTheme") },
				...themes.map((theme) => ({ value: theme.id, label: labelOf(library, theme) })),
			]}
			value={themes.some((theme) => theme.id === picked) ? picked : NO_THEME}
		/>
	);
}

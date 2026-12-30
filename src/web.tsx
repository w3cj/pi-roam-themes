// The plugin on the page: the theme and the file icons on every page, its picks in Preferences and its section in Your settings.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { DrawIcon, pageHold } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { preferenceSection, preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { ThemeHold } from "./apply/theme-hold.tsx";
import { IconHold } from "./icons/icon-hold.tsx";
import { InterfaceHold } from "./interface-icons/interface-hold.tsx";
import { Picked } from "./library/library.ts";
import { messages } from "./messages.ts";
import { OverrideChecker } from "./overrides/contract.ts";
import { remarksOn } from "./overrides/remarks.ts";
import { changeIcon } from "./row-icons/action.ts";
import { RowIconHold } from "./row-icons/row-icon-hold.tsx";
import { DarkThemePicker, LightThemePicker } from "./settings/theme-pickers.tsx";
import { ThemesSection } from "./settings/themes-section.tsx";

export default defineFacet((host, self) => {
	pageHold(self, ThemeHold);
	pageHold(self, InterfaceHold);
	pageHold(self, IconHold);
	pageHold(self, RowIconHold);
	self.contribute(CodingRailActions, [changeIcon]);
	const group = messages.message("appearance");
	preferenceView(self, {
		preference: Picked.dark,
		title: messages.message("dark"),
		description: messages.message("darkHint"),
		group,
		component: DarkThemePicker,
	});
	preferenceView(self, {
		preference: Picked.light,
		title: messages.message("light"),
		description: messages.message("lightHint"),
		group,
		component: LightThemePicker,
	});
	preferenceSection(self, {
		name: "themes",
		title: messages.message("title"),
		icon: DrawIcon,
		component: ThemesSection,
	});
	host.serve(OverrideChecker, { compose: (table) => table[0]?.value });
	self.contribute(OverrideChecker, { check: remarksOn });
	self.contribute(Translations, messages.translations);
});

// The plugin on the page: the theme and the file icons on every page, its
// picks in Preferences, and its settings in Your settings and beside a session's chat.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CheckRow, command, DrawIcon, pageHold, requestForm } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions } from "@earendil-works/pi-roam/v1/web/coding";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { preferenceSection, preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { composerPart, SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { AskForm } from "./agent/ask-form.tsx";
import { SWITCHES, ThemesAsk, ThemesToolsKind } from "./agent/contract.ts";
import { ThemeHold } from "./apply/theme-hold.tsx";
import { ThemeMaker } from "./ask-agent/makers.ts";
import { MessageBox } from "./ask-agent/message-box.tsx";
import { IconHold } from "./icons/icon-hold.tsx";
import { InterfaceHold } from "./interface-icons/interface-hold.tsx";
import { Picked } from "./library/library.ts";
import { messages } from "./messages.ts";
import { OverrideChecker } from "./overrides/contract.ts";
import { remarksOn } from "./overrides/remarks.ts";
import { useThemeName } from "./overrides/theme-in-use.ts";
import { useShape } from "./overrides/use-shape.ts";
import { themesPlugin } from "./plugin.ts";
import { changeIcon } from "./row-icons/action.ts";
import { RowIconHold } from "./row-icons/row-icon-hold.tsx";
import { BesideCommands, OpenBeside, ThemesPane } from "./settings/beside.ts";
import { EditColors, OpenSettings, SECTION } from "./settings/commands.ts";
import { DarkThemePicker, LightThemePicker } from "./settings/theme-pickers.tsx";
import { ThemesPaneView, ThemesSection } from "./settings/themes-section.tsx";
import { viewRoute } from "./settings/view-route.ts";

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
		name: SECTION,
		title: messages.message("title"),
		icon: DrawIcon,
		component: ThemesSection,
	});
	self.contribute(SessionParts, [
		sidePart({
			token: ThemesPane,
			title: messages.message("title"),
			icon: DrawIcon,
			component: ThemesPaneView,
			route: viewRoute,
			commands: BesideCommands,
			// What is being typed stays while another tab shows.
			keepMounted: true,
		}),
	]);
	host.serve(ThemeMaker, { compose: (table) => table.length > 0 });
	self.contribute(ThemeMaker, true);
	composerPart(self, { slot: "below", part: themesPlugin.id("message-box"), component: MessageBox });
	command(self, OpenBeside);
	command(self, OpenSettings);
	command(self, EditColors);
	host.serve(OverrideChecker, { compose: (table) => table[0]?.value });
	self.contribute(OverrideChecker, { check: remarksOn, useThemeName, useShape });
	// Stays while the request is read again: it may be in the middle of a change.
	requestForm(self, ThemesAsk, AskForm, { keepDraft: true });
	switchesPage(self, ThemesToolsKind, {
		title: messages.message("title"),
		icon: DrawIcon,
		makeRow: CheckRow,
		note: messages.message("toolsNote"),
		hiddenLine: messages.message("toolsHidden"),
		switches: SWITCHES,
		labels: {
			guide: { label: messages.message("tool guide") },
			colors: { label: messages.message("tool colors") },
			find: { label: messages.message("tool find") },
			show: { label: messages.message("tool show") },
			change: { label: messages.message("tool change") },
			create: { label: messages.message("tool create") },
			undo: { label: messages.message("tool undo") },
		},
	});
	self.contribute(Translations, messages.translations);
});

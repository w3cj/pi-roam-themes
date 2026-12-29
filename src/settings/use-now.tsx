// The button that puts a theme just added to use, for the mode it is of.

import { Button, Text } from "@earendil-works/elanor-react";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { shownMode } from "../apply/sheet.ts";
import { Picked } from "../library/library.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";

export function UseNow({ theme }: { readonly theme: ThemeEntry }) {
	const { t } = useMessages(messages);
	const [picked, pick] = usePreference(Picked[theme.mode]);
	const picking = useAction();
	const now = shownMode() === theme.mode;
	if (picked === theme.id) return <Text>{t(now ? "inUse" : theme.mode === "dark" ? "inUseDark" : "inUseLight")}</Text>;
	return (
		<Button
			hierarchy="primary"
			onClick={() => void picking.run((ctx) => pick(theme.id, ctx))}
			pending={picking.pending}
		>
			{t(now ? "useNow" : theme.mode === "dark" ? "useDark" : "useLight")}
		</Button>
	);
}

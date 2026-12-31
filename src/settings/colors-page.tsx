// The page of the person's own colors.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../messages.ts";
import { ColorOverrides } from "./color-overrides.tsx";
import { PageFrame } from "./page-frame.tsx";
import type { Go } from "./themes-section.tsx";

export function ColorsPage({ go }: { readonly go: Go }) {
	const { t } = useMessages(messages);
	return (
		<PageFrame go={go} title={t("changes")}>
			<ColorOverrides onCreate={() => go("create")} onShare={() => go("share")} />
		</PageFrame>
	);
}

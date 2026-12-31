// The dialog's way to the same settings beside the chat. Not on a phone, which shows one of them at a time.

import { RowList, useMessages, useNarrowViewport, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { messages } from "../messages.ts";
import { useOpenBeside } from "./beside.ts";

export function BesideRow() {
	const { t } = useMessages(messages);
	const open = useOpenBeside();
	if (useNarrowViewport()) return null;
	return (
		<RowList>
			<ValueRow
				data={{ "data-themes-beside": "" }}
				description={t(open === undefined ? "besideNeedsSession" : "besideHint")}
				label={t("beside")}
				{...(open === undefined ? {} : { onChoose: open })}
			/>
		</RowList>
	);
}

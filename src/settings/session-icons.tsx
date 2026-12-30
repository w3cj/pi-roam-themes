// Your settings' Session icons: whether sessions get one from their name.

import { RowHeading, RowList, SwitchRow, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { messages } from "../messages.ts";
import { SuggestIcons } from "../row-icons/contract.ts";
import styles from "./themes-section.module.css";

export function SessionIcons() {
	const { t } = useMessages(messages);
	const [suggest, setSuggest] = usePreference(SuggestIcons);
	const { run } = useAction();
	return (
		<section className={styles.group} data-session-icons="">
			<RowHeading>{t("sessionIcons")}</RowHeading>
			<RowList>
				<SwitchRow
					data={{ "data-suggest-icons": "" }}
					description={t("suggestIconsHint")}
					label={t("suggestIcons")}
					checked={suggest}
					onChange={(on) => void run((ctx) => setSuggest(on, ctx))}
				/>
			</RowList>
		</section>
	);
}

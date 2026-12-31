// The page of a mode's theme: the person's themes of that mode, one in use, and vscodethemes.com's to find more.

import { Button } from "@earendil-works/elanor-react";
import {
	DeleteIcon,
	ErrorLine,
	MoveUpIcon,
	RowHeading,
	RowNote,
	useAction,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";
import { useMode } from "../apply/use-mode.ts";
import { ThemeBrowser } from "../browse/browser.tsx";
import { useInstall } from "../install/use-install.ts";
import { isOwn, labelOf, NO_THEME, offered, Picked } from "../library/library.ts";
import { messages } from "../messages.ts";
import type { Mode } from "../palette.ts";
import { ChoiceList } from "./choice-list.tsx";
import { PageFrame } from "./page-frame.tsx";
import { Swatch } from "./previews.tsx";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

export function ThemePage({ mode, go }: { readonly mode: Mode; readonly go: Go }) {
	const { t } = useMessages(messages);
	const installer = useInstall();
	const { library, move, remove } = installer;
	const [picked, pick] = usePreference(Picked[mode]);
	const picking = useAction();
	const [problem, setProblem] = useState<string>();
	const themes = offered(library, mode);
	const now = useMode();
	const act = async (change: ReturnType<typeof move>) => {
		const done = await change;
		setProblem(done.kind === "failed" ? done.why : undefined);
	};
	return (
		<PageFrame go={go} title={t(mode)}>
			<section>
				<RowHeading>{t("installed")}</RowHeading>
				<ChoiceList
					choices={[
						{ value: NO_THEME, name: t("noTheme") },
						...themes.map((theme) => ({
							value: theme.id,
							name: labelOf(library, theme),
							preview: <Swatch palette={theme.palette} />,
							acts: [
								{
									label: t(mode === "dark" ? "makeLight" : "makeDark"),
									icon: <MoveUpIcon />,
									onChoose: () => act(move(theme)),
								},
								{
									label: t("remove"),
									icon: <DeleteIcon />,
									onChoose: () => act(remove(theme)),
									// One of theirs can't be installed again.
									...(isOwn(theme)
										? { ask: { title: t("removeTitle", labelOf(library, theme)), text: t("removeText") } }
										: {}),
								},
							],
						})),
					]}
					label={t(mode)}
					onPick={(id) => void picking.run((ctx) => pick(id, ctx))}
					value={themes.some(({ id }) => id === picked) ? picked : NO_THEME}
				/>
				<ErrorLine text={problem ?? picking.error} />
				<Button
					className={styles.more}
					data-themes-create-item=""
					hierarchy="tertiary"
					onClick={() => go("create")}
				>
					{t("createThemeMore")}
				</Button>
				{now === mode ? null : <RowNote>{t(mode === "dark" ? "showsInDark" : "showsInLight")}</RowNote>}
			</section>
			<ThemeBrowser installer={installer} mode={mode} />
		</PageFrame>
	);
}

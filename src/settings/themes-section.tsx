// Your settings' Themes: the two picks, adding a VS Code theme (`add-theme.tsx`, or by browsing), the themes added and the file
// icons.
// Browsing is a view of its own, at `themes/browse` in the address.

import { Button, Text } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	RowHeading,
	RowList,
	type RouteShape,
	useHostedRoute,
	useMessages,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import type { PreferenceSectionProps } from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";
import { ThemeBrowser } from "../browse/browser.tsx";
import { useInstall } from "../install/use-install.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";
import { AddTheme } from "./add-theme.tsx";
import { ColorOverrides } from "./color-overrides.tsx";
import { IconsPart } from "./icon-sets.tsx";
import { SessionIcons } from "./session-icons.tsx";
import { DarkThemePicker, LightThemePicker } from "./theme-pickers.tsx";
import styles from "./themes-section.module.css";

type View = "start" | "browse";

const viewRoute: RouteShape<View> = {
	parse: ([view, ...rest]) => {
		if (view === undefined) return { value: "start", inner: [] };
		return view === "browse" && rest.length === 0 ? { value: "browse", inner: [] } : undefined;
	},
	format: (view) => (view === "start" ? [] : [view]),
};

export function ThemesSection({ piece, onPiece }: PreferenceSectionProps) {
	const route = useHostedRoute(viewRoute, piece, onPiece);
	if (route.value === "browse") return <ThemeBrowser onBack={() => route.go("start")} />;
	return <Start onBrowse={() => route.go("browse")} />;
}

function Start({ onBrowse }: { readonly onBrowse: () => void }) {
	const { t } = useMessages(messages);
	const installer = useInstall();
	const { library, busy, replace } = installer;
	const [problem, setProblem] = useState<string>();
	const change = async (next: ThemeEntry[]) => {
		setProblem(undefined);
		const saved = await replace(next);
		if (saved.kind === "failed") setProblem(saved.why);
	};

	return (
		<div className={styles.section}>
			<RowList>
				<DarkThemePicker description={t("darkHint")} label={t("dark")} />
				<LightThemePicker description={t("lightHint")} label={t("light")} />
				<ValueRow
					data={{ "data-themes-browse": "" }}
					description={t("browseHint")}
					label={t("browse")}
					onChoose={onBrowse}
				/>
			</RowList>
			<AddTheme installer={installer} />
			<section className={styles.group}>
				<RowHeading>{t("yours")}</RowHeading>
				<ErrorLine text={problem} />
				{library.length === 0 ? (
					<div className={styles.acts}>
						<Text>{t("none")}</Text>
						<Button hierarchy="secondary" onClick={onBrowse}>
							{t("browse")}
						</Button>
					</div>
				) : (
					<RowList>
						{library.map((theme) => (
							<ValueRow
								control={
									<span className={styles.acts}>
										<Button
											disabled={busy}
											hierarchy="tertiary"
											onClick={() =>
												void change(
													library.map((entry) =>
														entry === theme
															? { ...entry, mode: entry.mode === "dark" ? "light" : "dark" }
															: entry,
													),
												)
											}
										>
											{t(theme.mode === "dark" ? "makeLight" : "makeDark")}
										</Button>
										<Button
											aria-label={t("removeNamed", theme.name)}
											disabled={busy}
											hierarchy="tertiary"
											onClick={() => void change(library.filter((entry) => entry !== theme))}
										>
											{t("remove")}
										</Button>
									</span>
								}
								description={theme.from === undefined ? t(theme.mode) : `${t(theme.mode)} · ${theme.from}`}
								key={theme.id}
								label={theme.name}
							/>
						))}
					</RowList>
				)}
			</section>
			<IconsPart kind="file" />
			<IconsPart kind="interface" />
			<SessionIcons />
			<ColorOverrides />
		</div>
	);
}

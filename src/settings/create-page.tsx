// A new theme of the person's own: a name and what to start from, or a few words for an agent.

import { Button } from "@earendil-works/elanor-react";
import { ErrorLine, InputRow, PickRow, RowList, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useMemo, useState } from "react";
import { makeTheme } from "../agent/make-theme.ts";
import { useMode } from "../apply/use-mode.ts";
import { AskAgent } from "../ask-agent/ask-agent.tsx";
import { PresetMaker } from "../ask-agent/makers.ts";
import type { FoundTheme } from "../install/install.ts";
import { useInstall } from "../install/use-install.ts";
import { isFreeName, labelOf, LONGEST_NAME, numberedName } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import { messages } from "../messages.ts";
import { withOverrides } from "../overrides/apply.ts";
import { Overrides } from "../overrides/contract.ts";
import { readOverrides } from "../overrides/read.ts";
import { useThemeInUse } from "../overrides/theme-in-use.ts";
import type { Mode } from "../palette.ts";
import { PI_ROAM_COLORS } from "../share/pi-roam-colors.ts";
import { PageFrame } from "./page-frame.tsx";
import { Swatch } from "./previews.tsx";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

/** What a theme can start from. */
type Start = Omit<FoundTheme, "name" | "from"> & { readonly id: string; readonly label: string };

const PI_ROAM = { dark: "pi-roam-dark", light: "pi-roam-light" } as const;

export function CreatePage({ go }: { readonly go: Go }) {
	const { t } = useMessages(messages);
	const { library, install, known, busy } = useInstall();
	const inUse = useThemeInUse();
	const now = useMode();
	const [, setMode] = usePreference(Theme);
	const switching = useAction();
	const overrides = useSaved(Overrides);
	const starts = useMemo((): readonly Start[] => {
		const changes = readOverrides(overrides ?? "").overrides;
		const theirs = library.map((theme): Start => {
			const label = labelOf(library, theme);
			// As it looks to them: with their own changes.
			const { palette, editor, terminal, given } = withOverrides(theme, [theme.name, label], changes);
			const colors = { palette, editor, terminal, ...(given === undefined ? {} : { given }) };
			return { id: theme.id, label, mode: theme.mode, ...colors };
		});
		const own = (["dark", "light"] as const).flatMap((mode): Start[] => {
			const made = makeTheme("Pi Roam", mode, PI_ROAM_COLORS[mode]);
			if (made.kind === "problems") return [];
			const { name: _name, from: _from, ...theme } = made.theme;
			return [{ ...theme, id: PI_ROAM[mode], label: t("noTheme") }];
		});
		return [...theirs, ...own];
	}, [library, overrides, t]);
	const [picked, setPicked] = useState<string>();
	const id = picked ?? inUse?.id ?? PI_ROAM[now];
	const start = starts.find((each) => each.id === id);
	const [typed, setTyped] = useState("");
	/** What it is called if the person says nothing. */
	const suggested = known ? numberedName(t("myTheme"), library) : "";
	const name = typed.trim() === "" ? suggested : typed;
	const free = isFreeName(name, library);
	const [problem, setProblem] = useState<string>();
	const modeName = (mode: Mode) => t(mode === "dark" ? "mode_dark" : "mode_light");

	const create = async () => {
		if (!free || start === undefined || busy) return;
		const { id: _id, label: _label, ...colors } = start;
		const done = await install({ ...colors, name: name.trim() });
		if (done.kind === "failed") return setProblem(done.why);
		// It is seen, and its colors are there to change, only in its own mode.
		if (start.mode !== now) await switching.run((ctx) => setMode(start.mode, ctx));
		go("colors");
	};
	return (
		<PageFrame go={go} title={t("createTheme")}>
			<div className={styles.create}>
				<div className={styles.form} data-themes-create="">
					<RowList>
						<InputRow
							data={{ "data-themes-field": "" }}
							label={t("name")}
							onChange={(next) => {
								setTyped(next.slice(0, LONGEST_NAME));
								setProblem(undefined);
							}}
							onSubmit={() => void create()}
							placeholder={suggested}
							value={typed}
						/>
						<PickRow
							data={{ "data-themes-from": id }}
							description={
								start === undefined ? undefined : (
									<span className={styles.from}>
										<Swatch palette={start.palette} />
										{start.mode === now
											? null
											: t(start.mode === "dark" ? "switchesToDark" : "switchesToLight")}
									</span>
								)
							}
							label={t("startFrom")}
							onPick={setPicked}
							options={starts.map(({ id: value, label, mode }) => ({
								value,
								label: `${label} · ${modeName(mode)}`,
							}))}
							value={id}
						/>
					</RowList>
					<ErrorLine text={problem ?? switching.error ?? (free || !known ? undefined : t("nameTaken"))} />
					<div className={styles.acts}>
						<Button
							disabled={!free || start === undefined}
							focusableWhenDisabled
							hierarchy="primary"
							pending={busy}
							onClick={() => void create()}
						>
							{t("create")}
						</Button>
					</div>
				</div>
				<AskAgent
					other={{ maker: PresetMaker, label: t("askBoth") }}
					request={(described, both) => t("askRequest", described, both)}
					words={{ title: t("askAgent"), example: t("askExample"), hint: t("askHint"), act: t("askAct") }}
				/>
			</div>
		</PageFrame>
	);
}

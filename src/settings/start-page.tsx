// The first page: what is in use now, each with the way to change it. It asks no other site for anything.

import { Heading, SegmentedControl } from "@earendil-works/elanor-react";
import { ErrorLine, PickRow, RowList, useAction, useMessages, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type ReactNode, useMemo } from "react";
import type { IconKind } from "../icons/contract.ts";
import { PICKED, useIconSets } from "../icons/use-icon-sets.ts";
import { CODICON_SET } from "../interface-icons/contract.ts";
import { labelOf, Library, Picked, pickedTheme } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import { messages } from "../messages.ts";
import { Overrides } from "../overrides/contract.ts";
import { readOverrides } from "../overrides/read.ts";
import type { Mode } from "../palette.ts";
import { SESSION_ICONS, SessionIcons } from "../row-icons/contract.ts";
import { useChanged } from "../share/use-changed.ts";
import { BesideRow } from "./beside-row.tsx";
import { SetPreview, Swatch } from "./previews.tsx";
import type { Go } from "./themes-section.tsx";
import type { View } from "./view-route.ts";
import styles from "./themes-section.module.css";

const MODES = ["system", "light", "dark"] as const;

type StartPageProps = { readonly go: Go; readonly inDialog: boolean };

export function StartPage({ go, inDialog }: StartPageProps) {
	const { t } = useMessages(messages);
	const [sessions, setSessions] = usePreference(SessionIcons);
	const { run } = useAction();
	return (
		<div>
			{inDialog ? <BesideRow /> : null}
			<section>
				<PartTitle>{t("colors")}</PartTitle>
				<RowList>
					<ModeRow />
					<ThemeRow go={go} mode="dark" />
					<ThemeRow go={go} mode="light" />
					<PageRow go={go} label={t("createTheme")} view="create" />
					<ChangesRow go={go} />
					<ShareRow go={go} />
					<PageRow go={go} label={t("addFrom")} view="add" />
				</RowList>
			</section>
			<section>
				<PartTitle>{t("icons")}</PartTitle>
				<RowList>
					<IconsRow go={go} kind="file" />
					<IconsRow go={go} kind="interface" />
					<PickRow
						data={{ "data-session-icons": "" }}
						description={t("sessionIconsHint")}
						label={t("sessionIcons")}
						onPick={(choice) => void run((ctx) => setSessions(choice, ctx))}
						options={SESSION_ICONS.map((value) => ({ value, label: t(`sessionIcons_${value}`) }))}
						value={sessions}
					/>
				</RowList>
			</section>
		</div>
	);
}

/** As in Styles: below the settings' own title. */
function PartTitle({ children }: { readonly children: string }) {
	return (
		<Heading className={styles.partTitle} level={4} size={5}>
			{children}
		</Heading>
	);
}

/** Pi Roam's own setting, as in Preferences: which of the two themes shows. */
function ModeRow() {
	const { t } = useMessages(messages);
	const saved = useSaved(Theme);
	const [, setTheme] = usePreference(Theme);
	const { run, error } = useAction();
	return (
		<ValueRow
			control={
				<SegmentedControl.Root
					aria-label={t("mode")}
					className={styles.modes}
					disabled={saved === undefined}
					// A press on the one chosen would leave none.
					onValueChange={([next]) => {
						const mode = MODES.find((each) => each === next);
						if (mode !== undefined) void run((ctx) => setTheme(mode, ctx));
					}}
					value={saved === undefined ? [] : [saved]}
				>
					{MODES.map((mode) => (
						<SegmentedControl.Item key={mode} value={mode}>
							{t(`mode_${mode}`)}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			}
			data={{ "data-themes-mode": "" }}
			description={error === undefined ? undefined : <ErrorLine text={error} />}
			label={t("mode")}
		/>
	);
}

type PageRowProps = {
	readonly view: View;
	readonly go: Go;
	readonly label: string;
	/** What is in use. */
	readonly children?: ReactNode;
};

export function PageRow({ view, go, label, children }: PageRowProps) {
	return (
		<ValueRow
			control={<span className={styles.now}>{children}</span>}
			data={{ "data-themes-row": view }}
			label={label}
			onChoose={() => go(view)}
		/>
	);
}

function ThemeRow({ mode, go }: { readonly mode: Mode; readonly go: Go }) {
	const { t } = useMessages(messages);
	const library = useSaved(Library);
	const picked = useSaved(Picked[mode]);
	const theme = library === undefined || picked === undefined ? undefined : pickedTheme(library, mode, picked);
	return (
		<PageRow go={go} label={t(mode)} view={mode}>
			{theme === undefined ? null : <Swatch palette={theme.palette} />}
			{/* Nothing until it is known. */}
			{library === undefined || picked === undefined ? null : (
				<span className={styles.name}>{theme === undefined ? t("noTheme") : labelOf(library, theme)}</span>
			)}
		</PageRow>
	);
}

function ChangesRow({ go }: { readonly go: Go }) {
	const { t } = useMessages(messages);
	const text = useSaved(Overrides);
	const count = useMemo(() => (text === undefined ? undefined : readOverrides(text).overrides.length), [text]);
	return (
		<PageRow go={go} label={t("changes")} view="colors">
			{count === undefined || count === 0 ? null : <span className={styles.name}>{t("changesCount", count)}</span>}
		</PageRow>
	);
}

/** Once the theme in use is changed: before, there is nothing of the person's to share. */
function ShareRow({ go }: { readonly go: Go }) {
	const { t } = useMessages(messages);
	return useChanged() === undefined ? null : <PageRow go={go} label={t("shareTheme")} view="share" />;
}

function IconsRow({ kind, go }: { readonly kind: IconKind; readonly go: Go }) {
	const { t } = useMessages(messages);
	const { sets, known } = useIconSets(kind);
	const picked = useSaved(PICKED[kind]);
	const set = sets.find((each) => each.set === picked);
	const own = kind === "interface" && picked === CODICON_SET;
	return (
		<PageRow go={go} label={t(kind === "file" ? "fileIcons" : "interfaceIcons")} view={`${kind}-icons`}>
			{set !== undefined || own ? <SetPreview kind={kind} most={3} rev={set?.rev ?? CODICON_SET} /> : null}
			{picked === undefined || !known ? null : (
				<span className={styles.name}>{own ? t("codicons") : (set?.name ?? t("noTheme"))}</span>
			)}
		</PageRow>
	);
}

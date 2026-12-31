// The themes found, to install one, several or all. Pointing at a row, with the mouse, the keyboard or a tap, shows its
// theme: on the browser's card, or where the list stands without one, above the rows. One theme there has no rows, only
// its picture and its button.

import { Button, Text } from "@earendil-works/elanor-react";
import { ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { FoundTheme } from "../install/install.ts";
import type { Found, Installer } from "../install/use-install.ts";
import { sameTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import { ThemeButton } from "../settings/theme-button.tsx";
import type { SiteTheme } from "./contract.ts";
import { Picture } from "./picture.tsx";
import styles from "./theme-list.module.css";

type ThemeListProps = {
	/** The themes; none while they are read, or when they couldn't be (`why`). */
	readonly found: Found | undefined;
	readonly why?: string | undefined;
	readonly onAgain?: () => void;
	readonly matched: ReadonlyMap<FoundTheme, SiteTheme>;
	/** The theme pointed at. */
	readonly shown: FoundTheme | undefined;
	readonly onPoint: (theme: FoundTheme) => void;
	readonly installer: Installer;
	/** Whether it shows the theme pointed at itself. */
	readonly preview: boolean;
};

export function ThemeList({ found, why, onAgain, ...rest }: ThemeListProps) {
	const { t } = useMessages(messages);
	if (found !== undefined) return <Rows found={found} {...rest} />;
	return why === undefined ? (
		<output>
			<Text>{t("reading")}</Text>
		</output>
	) : (
		<div className={styles.head}>
			<ErrorLine text={why} />
			<Button hierarchy="secondary" onClick={onAgain}>
				{t("again")}
			</Button>
		</div>
	);
}

type RowsProps = Omit<ThemeListProps, "found" | "why" | "onAgain"> & { readonly found: Found };

function Rows({ found, matched, shown, onPoint, installer, preview }: RowsProps) {
	const { t } = useMessages(messages);
	const { library, busy, add, install } = installer;
	const [adding, setAdding] = useState<readonly FoundTheme[]>([]);
	const [problem, setProblem] = useState<string>();
	const save = async (themes: readonly FoundTheme[]) => {
		if (busy) return;
		setProblem(undefined);
		setAdding(themes);
		const [only] = themes;
		// All at once put none to use: there can be only one.
		const saved = await (themes.length === 1 && only !== undefined ? install(only) : add(themes));
		setAdding([]);
		if (saved.kind === "failed") setProblem(saved.why);
	};

	const buttonOf = (theme: FoundTheme) => (
		<ThemeButton
			install={{
				name: theme.name,
				onInstall: () => void save([theme]),
				pending: adding.includes(theme),
			}}
			theme={library.find((entry) => sameTheme(entry, theme))}
		/>
	);

	const rows = useRef<HTMLUListElement>(null);
	const buttons = () => [...(rows.current?.querySelectorAll<HTMLButtonElement>("[data-theme-show]") ?? [])];
	const alone = useRef<HTMLDivElement>(null);
	// The themes came while the list was open, or were there already: start at the one shown.
	useEffect(() => {
		alone.current?.querySelector("button")?.focus();
		const all = buttons();
		const start = all.find((button) => button.ariaPressed === "true") ?? all[0];
		start?.scrollIntoView({ block: "center" });
		start?.focus({ preventScroll: true });
	}, []);
	const onKeyDown = (event: KeyboardEvent) => {
		const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
		const all = buttons();
		const at = all.findIndex((button) => button.closest("li")?.contains(document.activeElement));
		if (step === 0 || at < 0) return;
		event.preventDefault();
		all[at + step]?.focus();
	};

	const [only] = found.themes;
	if (preview && only !== undefined && found.themes.length === 1)
		return (
			<Preview found={found} theme={only} variant={matched.get(only)}>
				<div ref={alone}>{buttonOf(only)}</div>
				<ErrorLine text={problem} />
				<LeftOut found={found} />
			</Preview>
		);
	return (
		<>
			{preview && shown !== undefined ? <Preview found={found} theme={shown} variant={matched.get(shown)} /> : null}
			<div className={styles.head}>
				<div className={styles.acts}>
					<Text>{t("count", found.themes.length)}</Text>
					<Button
						disabled={found.themes.every((theme) => library.some((entry) => sameTheme(entry, theme)))}
						focusableWhenDisabled
						hierarchy="secondary"
						onClick={() => void save(found.themes)}
						pending={adding.length > 1}
					>
						{t("addAll")}
					</Button>
				</div>
				<ErrorLine text={problem} />
				<LeftOut found={found} />
			</div>
			{/* The arrow keys are a shorter way: Tab reaches every button too. */}
			{/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
			<ul className={styles.rows} onKeyDown={onKeyDown} ref={rows}>
				{found.themes.map((theme, index) => {
					return (
						// oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
						<li
							className={styles.row}
							data-shown={theme === shown ? "" : undefined}
							// Two of its themes may share a name.
							key={`${index} ${theme.name}`}
							onFocus={() => onPoint(theme)}
							// Moved, not entered: a list opening or scrolling under a still mouse points at nothing.
							onPointerMove={({ pointerType }) => {
								if (pointerType === "mouse" && theme !== shown) onPoint(theme);
							}}
						>
							<button
								aria-pressed={theme === shown}
								className={styles.show}
								data-theme-show=""
								onClick={() => onPoint(theme)}
								type="button"
							>
								<span className={styles.thumb}>
									<Picture theme={theme} variant={matched.get(theme)} />
								</span>
								<span className={styles.words}>
									<span className={styles.name}>{theme.name}</span>
									<span className={styles.mode}>{t(theme.mode === "dark" ? "toneDark" : "toneLight")}</span>
								</span>
							</button>
							{buttonOf(theme)}
						</li>
					);
				})}
			</ul>
		</>
	);
}

type PreviewProps = {
	readonly found: Found;
	readonly theme: FoundTheme;
	readonly variant: SiteTheme | undefined;
	readonly children?: ReactNode;
};

/** The theme pointed at, large, with its name and where it is from. */
function Preview({ found: { about }, theme, variant, children }: PreviewProps) {
	const { t } = useMessages(messages);
	const mode = t(theme.mode === "dark" ? "toneDark" : "toneLight");
	const from = about === undefined ? theme.from : t("by", about.name, about.publisher);
	return (
		<div className={styles.preview} data-theme-preview="">
			<div className={styles.large}>
				<Picture theme={theme} variant={variant} />
			</div>
			<div className={styles.about}>
				<span className={styles.title}>{theme.name}</span>
				<span className={styles.from}>{from === undefined ? mode : `${from} · ${mode}`}</span>
				{children}
			</div>
		</div>
	);
}

/** What couldn't be had: the themes that couldn't be read, by why, and those over the most one link gives. */
function LeftOut({ found }: { readonly found: Found }) {
	const { t } = useMessages(messages);
	return (
		<>
			{found.failed.map(({ problem, names }) => (
				<Text key={problem}>{t("leftOut", names.join(", "), t(problem))}</Text>
			))}
			{found.more ? <Text>{t("firstOnly", found.themes.length)}</Text> : null}
		</>
	);
}

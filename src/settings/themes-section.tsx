// Your settings' Themes: the two picks, adding a VS Code theme (found by browsing, by its link, from a file or pasted),
// and the themes added. Browsing is a view of its own, at `themes/browse` in the address.

import { Button, Text, TextArea } from "@earendil-works/elanor-react";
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
import { type ChangeEvent, useRef, useState } from "react";
import { ThemeBrowser } from "../browse/browser.tsx";
import { nameFromFile, readTheme } from "../convert/vscode-theme.ts";
import type { FoundTheme } from "../install/install.ts";
import { type Found, useInstall } from "../install/use-install.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";
import { DarkThemePicker, LightThemePicker } from "./theme-pickers.tsx";
import { UseNow } from "./use-now.tsx";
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
	const [found, setFound] = useState<Found>();
	if (route.value === "browse")
		return (
			<ThemeBrowser
				onBack={() => route.go("start")}
				onFound={(several) => {
					setFound(several);
					route.go("start");
				}}
			/>
		);
	return <Start found={found} onBrowse={() => route.go("browse")} setFound={setFound} />;
}

type StartProps = {
	/** What a link led to, when that isn't one theme: to pick from. */
	readonly found: Found | undefined;
	readonly setFound: (found: Found | undefined) => void;
	readonly onBrowse: () => void;
};

function Start({ found, setFound, onBrowse }: StartProps) {
	const { t } = useMessages(messages);
	const { library, reading, busy, read, add, replace } = useInstall();
	const file = useRef<HTMLInputElement>(null);
	const [pasted, setPasted] = useState("");
	const [problem, setProblem] = useState<string>();
	const [added, setAdded] = useState<readonly ThemeEntry[]>([]);

	const clear = () => {
		setAdded([]);
		setProblem(undefined);
	};
	const save = async (themes: readonly FoundTheme[]) => {
		clear();
		const saved = await add(themes);
		if (saved.kind === "failed") setProblem(saved.why);
		else setAdded(saved.themes);
		return saved.kind === "added";
	};
	const addLink = async (link: string) => {
		clear();
		setFound(undefined);
		const answer = await read(link);
		if (answer.kind === "failed") {
			setProblem(answer.why);
			return false;
		}
		setFound(answer);
		return answer.themes.length > 1 || save(answer.themes);
	};
	const addJson = async (text: string, fallbackName: string) => {
		clear();
		setFound(undefined);
		const theme = readTheme(text);
		if (theme.kind === "problem") {
			setProblem(t(theme.problem));
			return false;
		}
		return save([{ name: theme.name ?? fallbackName, mode: theme.mode, palette: theme.palette }]);
	};
	const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const picked = input.files?.[0];
		if (picked === undefined) return;
		let text: string;
		try {
			text = await picked.text();
		} catch {
			clear();
			setProblem(t("unreadable"));
			return;
		} finally {
			// The same file can be chosen again, once it is mended.
			input.value = "";
		}
		const name = nameFromFile(picked.name);
		await addJson(text, name === "" ? t("untitled") : name);
	};
	const change = async (next: ThemeEntry[]) => {
		clear();
		const saved = await replace(next);
		if (saved.kind === "failed") setProblem(saved.why);
	};
	const [first] = added;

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
			<section className={styles.group}>
				<RowHeading>{t("add")}</RowHeading>
				<Text>{t("addHint")}</Text>
				<input
					accept=".json,.jsonc,application/json"
					aria-label={t("choose")}
					className={styles.file}
					onChange={(event) => void onFile(event)}
					ref={file}
					type="file"
				/>
				<TextArea
					aria-label={t("paste")}
					monospace
					onValueChange={(text: string) => {
						setPasted(text);
						setProblem(undefined);
					}}
					rows={3}
					value={pasted}
				/>
				<ErrorLine text={problem} />
				<div className={styles.acts}>
					<Button disabled={busy} hierarchy="secondary" onClick={() => file.current?.click()}>
						{t("choose")}
					</Button>
					<Button
						disabled={busy || pasted.trim() === ""}
						hierarchy="primary"
						onClick={async () => {
							// JSON starts with a brace or a comment; a link never does.
							const json = /^\s*(\{|\/[/*])/.test(pasted);
							if (await (json ? addJson(pasted, t("untitled")) : addLink(pasted.trim()))) setPasted("");
						}}
					>
						{t("addPasted")}
					</Button>
				</div>
				<output className={styles.acts}>
					{reading ? (
						<Text>{t("reading")}</Text>
					) : first === undefined ? null : added.length === 1 ? (
						<>
							<Text>{t("added", first.name)}</Text>
							<UseNow theme={first} />
						</>
					) : (
						<Text>{t("addedAll", added.length, t("dark"), t("light"))}</Text>
					)}
				</output>
				{found?.failed.map(({ problem: why, names }) => (
					<Text key={why}>{t("leftOut", names.join(", "), t(why))}</Text>
				))}
				{found?.more ? <Text>{t("firstOnly", found.themes.length)}</Text> : null}
			</section>
			{found === undefined || found.themes.length < 2 ? null : (
				<section className={styles.group}>
					<RowHeading>{t("found")}</RowHeading>
					<div className={styles.acts}>
						<Button
							disabled={busy}
							hierarchy="secondary"
							onClick={async () => {
								if (await save(found.themes)) setFound(undefined);
							}}
						>
							{t("addAll")}
						</Button>
					</div>
					<RowList>
						{found.themes.map((theme, index) => (
							<ValueRow
								control={
									<Button
										aria-label={t("addNamed", theme.name)}
										disabled={busy}
										hierarchy="tertiary"
										onClick={() => void save([theme])}
									>
										{t("addOne")}
									</Button>
								}
								description={t(theme.mode)}
								// Two of its themes may share a name.
								key={`${index} ${theme.name}`}
								label={theme.name}
							/>
						))}
					</RowList>
				</section>
			)}
			<section className={styles.group}>
				<RowHeading>{t("yours")}</RowHeading>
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
		</div>
	);
}

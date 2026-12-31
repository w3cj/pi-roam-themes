// The themes a link, a file or a paste led to, in a sheet: each shown before it is added, as in the browser. Its own
// screenshots are vscodethemes.com's where that knows the extension; without them, or before they come, drawn samples.

import { Input, Text } from "@earendil-works/elanor-react";
import { RowList, useMessages, useMessageText, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useMemo, useState } from "react";
import type { FoundTheme } from "../install/install.ts";
import type { Found, Installer } from "../install/use-install.ts";
import { sameTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import { IconOffers } from "../settings/icon-offers.tsx";
import type { Note } from "../share/read-text.ts";
import type { SiteTheme } from "./contract.ts";
import { ListSheet } from "./list-sheet.tsx";
import { matchVariants, themeNamed } from "./match.ts";
import { ThemeList } from "./theme-list.tsx";
import { useSite } from "./use-site.ts";
import styles from "./theme-list.module.css";

type FoundSheetProps = {
	readonly found: Found;
	/** The theme the link names, as its address writes it: the one to start at. */
	readonly named: string | undefined;
	readonly installer: Installer;
	readonly onClose: () => void;
	/** What there is to know of it before it is installed. */
	readonly notes?: readonly Note[];
	/** Calls the one theme something else; without it, its name is its own. */
	readonly onName?: ((name: string) => void) | undefined;
};

const NO_NOTES: readonly Note[] = [];

const NONE: readonly SiteTheme[] = [];

export function FoundSheet({ found, named, installer, onClose, notes = NO_NOTES, onName }: FoundSheetProps) {
	const { t } = useMessages(messages);
	const messageText = useMessageText();
	const { site, overlap } = useSite();
	const { themes, about } = found;
	const [variants, setVariants] = useState(NONE);
	const from = about?.name ?? themes[0]?.from;
	const id = about?.id;
	useEffect(() => {
		if (id === undefined || site === undefined) return;
		void overlap((ctx) => site.variants({ id }, ctx)).then((answer) => {
			if (answer.kind === "done" && answer.value.kind === "found") setVariants(answer.value.themes);
		});
	}, [id, site, overlap]);
	const matched = useMemo(() => matchVariants(themes, variants, variants.length), [themes, variants]);
	const only = themes.length === 1 ? themes[0] : undefined;
	const isInstalled = (theme: FoundTheme) => installer.library.some((entry) => sameTheme(entry, theme));
	const [pointed, setPointed] = useState<FoundTheme | undefined>(() => themeNamed(themes, named));
	return (
		<ListSheet
			onClose={onClose}
			title={
				themes.length === 0
					? t(found.icons.every(({ kind }) => kind === "interface") ? "interfaceIcons" : "fileIcons")
					: themes.length === 1
						? t("preview")
						: from === undefined
							? t("title")
							: t("themesIn", from)
			}
		>
			{only === undefined || onName === undefined ? null : (
				<NameRow name={only.name} installed={isInstalled(only)} onName={onName} />
			)}
			{themes.length + found.failed.length === 0 ? null : (
				<ThemeList
					found={found}
					installer={installer}
					matched={matched}
					onPoint={setPointed}
					preview
					shown={pointed}
				/>
			)}
			{notes.length === 0 ? null : (
				<ul className={styles.notes} data-found-notes="">
					{notes.map(({ line, text }, index) => (
						<li key={index}>
							<Text>{line === undefined ? messageText(text) : t("atLine", line, messageText(text))}</Text>
						</li>
					))}
				</ul>
			)}
			<IconOffers offers={found.icons} titled={themes.length > 0} />
		</ListSheet>
	);
}

type NameRowProps = {
	readonly name: string;
	readonly installed: boolean;
	readonly onName: (name: string) => void;
};

/** What the theme will be called. Once it is installed, that is its name. */
function NameRow({ name, installed, onName }: NameRowProps) {
	const { t } = useMessages(messages);
	const [typed, setTyped] = useState(name);
	return (
		<div className={styles.called}>
			<RowList>
				<ValueRow
					control={
						<Input
							aria-label={t("name")}
							autoComplete="off"
							data-theme-name=""
							disabled={installed}
							maxLength={100}
							// Where it is taken, or empty, it is called what is shown under it.
							onBlur={() => setTyped(name)}
							onValueChange={(next: string) => {
								setTyped(next);
								onName(next);
							}}
							value={typed}
						/>
					}
					label={t("name")}
				/>
			</RowList>
		</div>
	);
}

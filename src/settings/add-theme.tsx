// Adding a theme by its link, from its file or pasted. Each way leads to a sheet that shows what was found, to add from.

import { Button, Text, TextArea } from "@earendil-works/elanor-react";
import { ErrorLine, RowHeading, useMessages, useSheet } from "@earendil-works/pi-roam/v1/web";
import { type ChangeEvent, useRef, useState } from "react";
import { FoundSheet } from "../browse/found-sheet.tsx";
import { nameFromFile, readTheme } from "../convert/vscode-theme.ts";
import { setOf } from "../icons/contract.ts";
import { useIconSets } from "../icons/use-icon-sets.ts";
import { parseLink } from "../install/link.ts";
import type { Found, Installer } from "../install/use-install.ts";
import { sameTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import styles from "./themes-section.module.css";

const SHEET = "found";

export function AddTheme({ installer }: { readonly installer: Installer }) {
	const { t } = useMessages(messages);
	const { library, reading, busy, read } = installer;
	const { sets } = useIconSets("file");
	const { sets: forInterface } = useIconSets("interface");
	const sheet = useSheet();
	const file = useRef<HTMLInputElement>(null);
	const [pasted, setPasted] = useState("");
	const [problem, setProblem] = useState<string>();
	const [shown, setShown] = useState<{ readonly found: Found; readonly named?: string | undefined }>();

	const show = (found: Found, named?: string) => {
		setShown({ found, named });
		sheet.open(SHEET);
	};
	const showLink = async (text: string) => {
		setProblem(undefined);
		const answer = await read(text);
		if (answer.kind === "failed") return setProblem(answer.why);
		const link = parseLink(text);
		show(answer, link?.kind === "extension" ? link.theme : undefined);
	};
	const showJson = (text: string, fallbackName: string) => {
		const theme = readTheme(text);
		if (theme.kind === "problem") return setProblem(t(theme.problem));
		setProblem(undefined);
		const { name = fallbackName, mode, palette, editor, terminal } = theme;
		show({ kind: "themes", themes: [{ name, mode, palette, editor, terminal }], icons: [], failed: [], more: false });
	};
	const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		const picked = input.files?.[0];
		if (picked === undefined) return;
		let text: string;
		try {
			text = await picked.text();
		} catch {
			return setProblem(t("unreadable"));
		} finally {
			// The same file can be chosen again, once it is mended.
			input.value = "";
		}
		const name = nameFromFile(picked.name);
		showJson(text, name === "" ? t("untitled") : name);
	};
	const close = () => {
		sheet.close();
		// Something of it was added: the box is done with.
		if (
			shown?.found.themes.some((theme) => library.some((entry) => sameTheme(entry, theme))) ||
			shown?.found.icons.some((offer) =>
				[...sets, ...forInterface].some(({ set }) => set === setOf(offer.kind, offer.extension, offer.theme)),
			)
		)
			setPasted("");
	};

	return (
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
			{/* Safari doesn't focus a button pressed: closing the sheet goes back to what had the focus. */}
			<div className={styles.acts}>
				<Button
					disabled={busy}
					focusableWhenDisabled
					hierarchy="secondary"
					onClick={({ currentTarget }) => {
						currentTarget.focus();
						file.current?.click();
					}}
				>
					{t("choose")}
				</Button>
				<Button
					disabled={busy || pasted.trim() === ""}
					focusableWhenDisabled
					hierarchy="primary"
					onClick={({ currentTarget }) => {
						currentTarget.focus();
						// JSON starts with a brace or a comment; a link never does.
						if (/^\s*(\{|\/[/*])/.test(pasted)) showJson(pasted, t("untitled"));
						else void showLink(pasted.trim());
					}}
					pending={reading}
				>
					{t("preview")}
				</Button>
			</div>
			<output>{reading ? <Text>{t("reading")}</Text> : null}</output>
			{shown !== undefined && sheet.isOpen(SHEET) ? (
				<FoundSheet found={shown.found} installer={installer} named={shown.named} onClose={close} />
			) : null}
		</section>
	);
}

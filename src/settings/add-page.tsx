// The page to add by a link, from a file or pasted: color themes and icons alike. Each way leads to a sheet that shows
// what was found, to install from.

import { Button, Input, Text } from "@earendil-works/elanor-react";
import { ErrorLine, useMessages, useSheet } from "@earendil-works/pi-roam/v1/web";
import { type ChangeEvent, type ClipboardEvent, useRef, useState } from "react";
import { FoundSheet } from "../browse/found-sheet.tsx";
import { nameFromFile, readTheme } from "../convert/vscode-theme.ts";
import { setOf } from "../icons/contract.ts";
import { useIconSets } from "../icons/use-icon-sets.ts";
import { parseLink } from "../install/link.ts";
import { type Found, useInstall } from "../install/use-install.ts";
import { sameTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import { PageFrame } from "./page-frame.tsx";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

const SHEET = "found";

/** JSON starts with a brace or a comment; a link never does. */
const JSON_START = /^\s*(\{|\/[/*])/;

export function AddPage({ go }: { readonly go: Go }) {
	const { t } = useMessages(messages);
	const installer = useInstall();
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
		// Something of it was added: the field is done with.
		if (
			shown?.found.themes.some((theme) => library.some((entry) => sameTheme(entry, theme))) ||
			shown?.found.icons.some((offer) =>
				[...sets, ...forInterface].some(({ set }) => set === setOf(offer.kind, offer.extension, offer.theme)),
			)
		)
			setPasted("");
	};

	/** A theme's JSON, whose lines a field of one line would run together, comments and all. */
	const onPaste = (event: ClipboardEvent) => {
		const text = event.clipboardData.getData("text");
		if (!JSON_START.test(text)) return;
		event.preventDefault();
		showJson(text, t("untitled"));
	};
	const find = () => {
		if (busy || pasted.trim() === "") return;
		if (JSON_START.test(pasted)) showJson(pasted, t("untitled"));
		else void showLink(pasted.trim());
	};

	return (
		<PageFrame go={go} title={t("addFrom")}>
			<div className={styles.add} data-themes-add="">
				<form
					className={styles.find}
					onSubmit={(event) => {
						event.preventDefault();
						find();
					}}
				>
					<Input
						aria-label={t("paste")}
						autoCapitalize="off"
						autoComplete="off"
						autoCorrect="off"
						className={styles.field}
						data-themes-field=""
						onChange={(event) => {
							setPasted(event.currentTarget.value);
							setProblem(undefined);
						}}
						onPaste={onPaste}
						placeholder={t("paste")}
						spellCheck={false}
						value={pasted}
					/>
					<Button
						disabled={busy || pasted.trim() === ""}
						focusableWhenDisabled
						hierarchy="primary"
						// Safari doesn't focus a button pressed: closing the sheet goes back to what had the focus.
						onClick={({ currentTarget }) => currentTarget.focus()}
						pending={reading}
						type="submit"
					>
						{t("find")}
					</Button>
				</form>
				<ErrorLine text={problem} />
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
					<Text>{t("orJson")}</Text>
				</div>
				<input
					accept=".json,.jsonc,application/json"
					aria-label={t("choose")}
					className={styles.file}
					onChange={(event) => void onFile(event)}
					ref={file}
					type="file"
				/>
				<output>{reading ? <Text>{t("reading")}</Text> : null}</output>
			</div>
			{shown !== undefined && sheet.isOpen(SHEET) ? (
				<FoundSheet found={shown.found} installer={installer} named={shown.named} onClose={close} />
			) : null}
		</PageFrame>
	);
}

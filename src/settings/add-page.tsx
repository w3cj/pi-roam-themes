// The page to add by a link, from a file or pasted: color themes and icons alike. Each way leads to a sheet that shows
// what was found, to install from.

import { Button, Input, Tabs, Text } from "@earendil-works/elanor-react";
import { ErrorLine, useMessages, useMessageText, useSheet } from "@earendil-works/pi-roam/v1/web";
import { type ChangeEvent, type ClipboardEvent, useMemo, useRef, useState } from "react";
import { FoundSheet } from "../browse/found-sheet.tsx";
import { setOf } from "../icons/contract.ts";
import { useIconSets } from "../icons/use-icon-sets.ts";
import { parseLink } from "../install/link.ts";
import { type Found, useInstall } from "../install/use-install.ts";
import { JsonEditor } from "../json-editor/json-editor.tsx";
import type { Name, Shape } from "../json-editor/shape.ts";
import { sameTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import { readOverrides } from "../overrides/read.ts";
import { inWords } from "../overrides/remarks.ts";
import { useShape } from "../overrides/use-shape.ts";
import { freeName, isShared } from "../share/read-shared.ts";
import { type Note, readFiles, readText, type TextThemes } from "../share/read-text.ts";
import { PageFrame } from "./page-frame.tsx";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

const SHEET = "found";

/** JSON starts with a brace or a comment; a link never does. */
const JSON_START = /^\s*(\{|\/[/*])/;

/** Where the theme is from: a link or a file, or pasted. */
type Way = "link" | "json";

/** The names a VS Code theme's file begins with, beside those of a shared theme. */
const VALUE = { kind: "value", options: [] } as const;
const OF_THEMES: readonly Name[] = [
	{ name: "name", shape: VALUE },
	{ name: "type", shape: { kind: "value", options: [{ value: "dark" }, { value: "light" }] } },
	{ name: "colors", shape: VALUE },
	{ name: "tokenColors", shape: VALUE },
];

type AddPageProps = {
	readonly go: Go;
	/** Whether it is for icons: those come by a link alone. */
	readonly icons?: boolean;
};

type Shown = {
	readonly found: Found;
	readonly named?: string | undefined;
	readonly notes?: readonly Note[];
	/** Whether its one theme can be called something else. */
	readonly own?: boolean;
};

export function AddPage({ go, icons = false }: AddPageProps) {
	const { t } = useMessages(messages);
	const messageText = useMessageText();
	const installer = useInstall();
	const { library, reading, busy, read } = installer;
	const { sets } = useIconSets("file");
	const { sets: forInterface } = useIconSets("interface");
	const sheet = useSheet();
	const file = useRef<HTMLInputElement>(null);
	const [way, setWay] = useState<Way>("link");
	const [pasted, setPasted] = useState("");
	const [json, setJson] = useState("");
	const [problem, setProblem] = useState<string>();
	const [shown, setShown] = useState<Shown>();

	const shape = useShape();
	const names = useMemo((): Shape => ({ kind: "group", names: [...shape.names, ...OF_THEMES] }), [shape]);
	/** Only a shared theme's names are all known. */
	const marks = useMemo(
		() =>
			isShared(json)
				? inWords(readOverrides(json).problems.filter(({ kind }) => kind !== "unknownName")).map(
						({ from, to, text }) => ({ from, to, text: messageText(text) }),
					)
				: [],
		[json, messageText],
	);

	const show = (next: Shown) => {
		setShown(next);
		sheet.open(SHEET);
	};
	const showLink = async (text: string) => {
		setProblem(undefined);
		const answer = await read(text);
		if (answer.kind === "failed") return setProblem(answer.why);
		const link = parseLink(text);
		if (answer.kind === "files") return showTexts(readFiles(answer.files, t("untitled"), library));
		const named = link?.kind === "extension" ? link.theme : undefined;
		show({ found: answer, named });
	};
	const showJson = (text: string, fallbackName: string) => {
		showTexts(readText(text, fallbackName, library));
	};
	const showTexts = (read: TextThemes) => {
		if (read.kind === "failed") {
			const { line, text } = read.why;
			return setProblem(line === undefined ? messageText(text) : t("atLine", line, messageText(text)));
		}
		setProblem(undefined);
		const { themes, more, notes, own } = read;
		show({ found: { kind: "themes", themes: [...themes], icons: [], failed: [], more }, notes, own });
	};
	const rename = (name: string) =>
		setShown((now) => {
			const [theme] = now?.found.themes ?? [];
			if (now === undefined || theme === undefined || name.trim() === "") return now;
			const free = freeName(
				name.trim(),
				library.map((each) => each.name),
			);
			return { ...now, found: { ...now.found, themes: [{ ...theme, name: free }] } };
		});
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
		showTexts(readFiles([{ name: picked.name, text }], t("untitled"), library));
	};
	const close = () => {
		sheet.close();
		// Something of it was added: the field is done with.
		if (
			shown?.found.themes.some((theme) => library.some((entry) => sameTheme(entry, theme))) ||
			shown?.found.icons.some((offer) =>
				[...sets, ...forInterface].some(({ set }) => set === setOf(offer.kind, offer.extension, offer.theme)),
			)
		) {
			setPasted("");
			setJson("");
		}
	};
	const turnTo = (next: Way) => {
		setWay(next);
		setProblem(undefined);
	};

	/** JSON has no place in a field of one line: it goes where it can be seen. */
	const onPaste = (event: ClipboardEvent) => {
		const text = event.clipboardData.getData("text");
		if (icons || !JSON_START.test(text)) return;
		event.preventDefault();
		setJson(text);
		turnTo("json");
	};
	const find = () => {
		if (busy || pasted.trim() === "") return;
		if (JSON_START.test(pasted)) showJson(pasted, t("untitled"));
		else void showLink(pasted.trim());
	};

	const title = t(icons ? "addIcons" : "addFrom");
	return (
		<PageFrame go={go} title={title}>
			<Tabs.Root className={styles.add} data-themes-add="" onValueChange={(next: Way) => turnTo(next)} value={way}>
				{icons ? null : (
					<Tabs.List aria-label={title}>
						<Tabs.Tab value="link">{t("linkOrFile")}</Tabs.Tab>
						<Tabs.Tab value="json">{t("pasteJson")}</Tabs.Tab>
						<Tabs.Indicator />
					</Tabs.List>
				)}
				<Tabs.Panel className={styles.way} value="link">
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
					{icons ? null : (
						<>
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
							</div>
							<input
								accept=".json,.jsonc,application/json"
								aria-label={t("choose")}
								className={styles.file}
								onChange={(event) => void onFile(event)}
								ref={file}
								type="file"
							/>
						</>
					)}
					<output>{reading ? <Text>{t("reading")}</Text> : null}</output>
				</Tabs.Panel>
				<Tabs.Panel className={styles.way} value="json">
					<Text>{t("pasteHint")}</Text>
					<JsonEditor
						changed={json !== ""}
						invalid={problem !== undefined}
						marks={marks}
						onText={(next) => {
							setJson(next);
							setProblem(undefined);
						}}
						shape={names}
						text={json}
						words={{ label: t("pasteJson"), leave: t("editorLeave"), pick: t("editorPick") }}
					/>
					<ErrorLine text={problem} />
					<div className={styles.acts}>
						<Button
							data-themes-show=""
							disabled={json.trim() === ""}
							focusableWhenDisabled
							hierarchy="primary"
							onClick={({ currentTarget }) => {
								currentTarget.focus();
								showJson(json, t("untitled"));
							}}
						>
							{t("preview")}
						</Button>
					</div>
				</Tabs.Panel>
			</Tabs.Root>
			{shown !== undefined && sheet.isOpen(SHEET) ? (
				<FoundSheet
					found={shown.found}
					installer={installer}
					named={shown.named}
					notes={shown.notes ?? []}
					onClose={close}
					onName={shown.own === true ? rename : undefined}
				/>
			) : null}
		</PageFrame>
	);
}

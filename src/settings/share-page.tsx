// The theme in use, with the person's changes in it, as a text for others.

import { Button, CodeSnippet, Text } from "@earendil-works/elanor-react";
import { CodeText, DownloadIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { messages } from "../messages.ts";
import { fileOf, sharedText } from "../share/shared-text.ts";
import { useChanged } from "../share/use-changed.ts";
import { PageFrame } from "./page-frame.tsx";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

export function SharePage({ go }: { readonly go: Go }) {
	const { t } = useMessages(messages);
	const theme = useChanged();
	const text = useMemo(() => (theme === undefined ? undefined : sharedText(theme.name, theme.colors)), [theme]);
	return (
		<PageFrame go={go} title={t("shareTheme")}>
			<div className={`${styles.group} ${styles.changes}`} data-themes-share="">
				<Text>{t(text === undefined ? "shareNothing" : "shareHint")}</Text>
				{theme === undefined || text === undefined ? null : <Shared file={fileOf(theme.name)} text={text} />}
			</div>
		</PageFrame>
	);
}

function Shared({ text, file }: { readonly text: string; readonly file: string }) {
	const { t } = useMessages(messages);
	const [copied, setCopied] = useState<string>();
	const [refused, setRefused] = useState(false);
	const copy = async () => {
		try {
			// There is none where the page isn't served over https or from this computer.
			await navigator.clipboard.writeText(text);
			setCopied(text);
			setRefused(false);
		} catch {
			setRefused(true);
		}
	};
	return (
		<>
			<CodeSnippet className={styles.shared}>
				<CodeText code={text.trimEnd()} language="jsonc" />
			</CodeSnippet>
			<div className={styles.acts}>
				<Button data-themes-copy="" hierarchy="primary" onClick={() => void copy()}>
					{t(copied === text ? "copied" : "copy")}
				</Button>
				<Button hierarchy="secondary" iconStart={<DownloadIcon />} onClick={() => download(text, file)}>
					{t("download")}
				</Button>
			</div>
			<output>{refused ? <Text>{t("copyRefused")}</Text> : null}</output>
		</>
	);
}

function download(text: string, file: string): void {
	const href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
	const link = document.createElement("a");
	link.href = href;
	link.download = file;
	link.click();
	// The browser has the file by then.
	setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

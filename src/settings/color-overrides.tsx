// The person's own colors over their themes, edited as text: the colors of the theme in use, of which only what is changed
// is kept.

import { Button, Text } from "@earendil-works/elanor-react";
import { ConfirmPopover, ErrorLine, useAction, useMessages, useMessageText } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useMemo, useRef, useState } from "react";
import { useInstall } from "../install/use-install.ts";
import { JsonEditor, type JsonEditorHandle } from "../json-editor/json-editor.tsx";
import { rangeAt } from "../json-editor/marks.ts";
import { leftText, useFilled } from "../json-editor/use-filled.ts";
import { lineAt } from "../json/read.ts";
import { useSaved } from "../library/use-saved.ts";
import { messages } from "../messages.ts";
import { Overrides } from "../overrides/contract.ts";
import { filledIn } from "../overrides/fill.ts";
import { savedInto } from "../overrides/own-theme.ts";
import { readOverrides } from "../overrides/read.ts";
import { BROKEN, remarksOn } from "../overrides/remarks.ts";
import { useNamedTheme, useThemeInUse } from "../overrides/theme-in-use.ts";
import { useShape } from "../overrides/use-shape.ts";
import { useChanged } from "../share/use-changed.ts";
import styles from "./themes-section.module.css";

/** What was typed and not saved, for when the person comes back to it. */
const left = leftText();

export function ColorOverrides({ onCreate, onShare }: { readonly onCreate: () => void; readonly onShare: () => void }) {
	const { t } = useMessages(messages);
	const messageText = useMessageText();
	const saved = useSaved(Overrides);
	const [, save] = usePreference(Overrides);
	const saving = useAction();
	const field = useRef<JsonEditorHandle>(null);
	const theme = useNamedTheme();
	const entry = useThemeInUse();
	const { rewrite } = useInstall();
	const key = useMemo(() => JSON.stringify(theme) ?? "", [theme]);
	const { text, own, unsaved, type, startOver } = useFilled(saved ?? "", key, (each) => filledIn(each, theme), left);
	const { broken: wrong } = useMemo(() => readOverrides(text), [text]);
	const remarks = useMemo(() => remarksOn(text), [text]);
	const shape = useShape();
	const marks = useMemo(
		() =>
			wrong === undefined
				? remarks.map(({ from, to, text: what }) => ({ from, to, text: messageText(what) }))
				: [{ ...rangeAt(text, wrong.at), text: t(BROKEN[wrong.problem]) }],
		[text, wrong, remarks, messageText, t],
	);
	const [broken, setBroken] = useState<string>();
	const [done, setDone] = useState(false);
	const changed = useChanged();
	const count = useMemo(() => readOverrides(saved ?? "").overrides.length, [saved]);

	/** A theme of one's own is changed itself. The text starts over once it has the colors. */
	const [into, setInto] = useState<{ readonly key: string; readonly rest: string }>();
	const saveInto = async ({ theme: colors, rest }: ReturnType<typeof savedInto>) => {
		if (entry === undefined || theme === undefined) return;
		if (JSON.stringify(colors) === JSON.stringify(theme.colors)) {
			const kept = await saving.run((ctx) => save(rest, ctx));
			return setDone(kept.kind === "done");
		}
		const written = await rewrite({ ...entry, ...colors });
		if (written.kind === "failed") return setBroken(written.why);
		if (rest !== saved && (await saving.run((ctx) => save(rest, ctx))).kind !== "done") return;
		setInto({ key, rest });
	};
	if (into !== undefined && into.key !== key && into.rest === saved) {
		setInto(undefined);
		startOver();
		setDone(true);
	}

	const onSave = async () => {
		if (wrong === undefined) {
			if (theme?.own === true && entry !== undefined) return saveInto(savedInto(own.kept, theme));
			const kept = await saving.run((ctx) => save(own.kept, ctx));
			return setDone(kept.kind === "done");
		}
		setBroken(t("atLine", lineAt(text, wrong.at), t(BROKEN[wrong.problem])));
		const { from, to } = rangeAt(text, wrong.at);
		field.current?.select(from, to);
	};
	const start = (next: string) => {
		type(next);
		setBroken(undefined);
		setDone(false);
	};

	return (
		<section className={`${styles.group} ${styles.changes}`} data-color-overrides="">
			<Text>{t(theme === undefined ? "changesWithoutTheme" : theme.own ? "ownHint" : "changesHint")}</Text>
			<JsonEditor
				changed={unsaved}
				disabled={saved === undefined}
				invalid={broken !== undefined}
				marks={marks}
				onText={start}
				own={own.at}
				ref={field}
				shape={shape}
				text={text}
				words={{ label: t("changesText"), leave: t("editorLeave"), pick: t("editorPick") }}
			/>
			<ErrorLine text={broken ?? saving.error} />
			{remarks.length === 0 ? null : (
				<ul aria-label={t("notUsed")} className={styles.remarks} data-color-remarks="">
					{remarks.map(({ line, text: what }, index) => (
						<li key={index}>
							<Text>{t("atLine", line, messageText(what))}</Text>
						</li>
					))}
				</ul>
			)}
			<div className={styles.acts}>
				<Button
					disabled={!unsaved || saving.pending}
					focusableWhenDisabled
					hierarchy="primary"
					onClick={() => void onSave()}
				>
					{t("save")}
				</Button>
				{changed === undefined ? null : (
					<Button
						// It shares what is saved.
						disabled={unsaved}
						focusableWhenDisabled
						hierarchy="secondary"
						onClick={onShare}
						title={unsaved ? t("saveFirst") : undefined}
					>
						{t("shareTheme")}
					</Button>
				)}
				{unsaved ? (
					<Button
						hierarchy="tertiary"
						onClick={() => {
							startOver();
							setBroken(undefined);
						}}
					>
						{t("discard")}
					</Button>
				) : null}
				{theme === undefined && text.trim() === "" ? (
					<Button data-themes-create-from="" hierarchy="secondary" onClick={onCreate}>
						{t("createTheme")}
					</Button>
				) : saved === "" && (theme?.own === true || !unsaved) ? null : (
					<ConfirmPopover
						act={t("reset")}
						onConfirm={async (ctx) => {
							await save("", ctx);
							startOver("");
							setBroken(undefined);
						}}
						text={t("resetHint")}
						title={t("resetTitle", count)}
						trigger={<Button hierarchy="tertiary">{t("reset")}</Button>}
					/>
				)}
				<output>{done && !unsaved ? <Text>{t("saved")}</Text> : null}</output>
			</div>
		</section>
	);
}

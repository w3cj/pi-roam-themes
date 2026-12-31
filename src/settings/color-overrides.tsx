// The person's own colors over their themes, edited as the text they are kept as.

import { Button, Text } from "@earendil-works/elanor-react";
import { ConfirmPopover, ErrorLine, useAction, useMessages, useMessageText } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useMemo, useRef, useState } from "react";
import { JsonEditor, type JsonEditorHandle } from "../json-editor/json-editor.tsx";
import { rangeAt } from "../json-editor/marks.ts";
import { lineAt } from "../json/read.ts";
import { messages } from "../messages.ts";
import { Overrides } from "../overrides/contract.ts";
import { readOverrides } from "../overrides/read.ts";
import { BROKEN, remarksOn } from "../overrides/remarks.ts";
import { useFill } from "../overrides/use-fill.ts";
import { useShape } from "../overrides/use-shape.ts";
import styles from "./themes-section.module.css";

const EXAMPLE = `{
	"workbench.colorCustomizations": {
		// In every theme.
		"editor.background": "#101010",
		// In one theme, by its name.
		"[Dracula Theme]": {
			"terminal.ansiRed": "#ff6e6e",
		},
	},
	"editor.tokenColorCustomizations": {
		"comments": "#7f848e",
	},
}
`;

/** What was typed and not saved, for when the person comes back to it. */
let unsaved: string | undefined;

export function ColorOverrides() {
	const { t } = useMessages(messages);
	const messageText = useMessageText();
	const [saved, save] = usePreference(Overrides);
	const saving = useAction();
	const field = useRef<JsonEditorHandle>(null);
	/** What is typed; `undefined`: what is saved, whoever changes it. */
	const [typed, setTyped] = useState(unsaved);
	useEffect(() => {
		unsaved = typed;
	}, [typed]);
	const [broken, setBroken] = useState<string>();
	const text = typed ?? saved;
	const remarks = useMemo(() => remarksOn(text), [text]);

	const theme = useFill();
	const shape = useShape();
	const marks = useMemo(() => {
		const wrong = readOverrides(text).broken;
		return wrong === undefined
			? remarks.map(({ from, to, text: what }) => ({ from, to, text: messageText(what) }))
			: [{ ...rangeAt(text, wrong.at), text: t(BROKEN[wrong.problem]) }];
	}, [text, remarks, messageText, t]);

	const type = (next: string) => {
		setTyped(next);
		setBroken(undefined);
	};
	/** Whether the text can't be read: then it says where. */
	const isBroken = () => {
		const wrong = readOverrides(text).broken;
		if (wrong === undefined) return false;
		setBroken(t("atLine", lineAt(text, wrong.at), t(BROKEN[wrong.problem])));
		const { from, to } = rangeAt(text, wrong.at);
		field.current?.select(from, to);
		return true;
	};
	const onSave = async () => {
		if (isBroken()) return;
		const done = await saving.run((ctx) => save(text, ctx));
		// Typed on meanwhile: that stays.
		if (done.kind === "done") setTyped((now) => (now === text ? undefined : now));
	};

	return (
		<section className={`${styles.group} ${styles.changes}`} data-color-overrides="">
			<Text>{t("changesHint")}</Text>
			<JsonEditor
				changed={typed !== undefined}
				invalid={broken !== undefined}
				lines={{ least: 6, most: 20 }}
				marks={marks}
				onText={type}
				ref={field}
				shape={shape}
				text={text}
				words={{ label: t("changesText"), leave: t("editorLeave"), pick: t("editorPick") }}
			/>
			<ErrorLine text={broken ?? saving.error} />
			{remarks.length === 0 ? null : (
				<div data-color-remarks="">
					<Text>{t("notUsed")}</Text>
					<ul className={styles.remarks}>
						{remarks.map(({ line, text: what }, index) => (
							<li key={index}>
								<Text>{t("atLine", line, messageText(what))}</Text>
							</li>
						))}
					</ul>
				</div>
			)}
			<div className={styles.acts}>
				<Button
					disabled={typed === undefined || typed === saved || saving.pending}
					focusableWhenDisabled
					hierarchy="primary"
					onClick={() => void onSave()}
				>
					{t("save")}
				</Button>
				{theme === undefined ? null : (
					<Button
						data-fill-colors=""
						hierarchy="secondary"
						onClick={() => {
							const next = isBroken() ? undefined : theme.fill(text);
							if (next !== undefined) type(next);
						}}
					>
						{t("fill")}
					</Button>
				)}
				{text.trim() === "" ? (
					<Button hierarchy="tertiary" onClick={() => type(EXAMPLE)}>
						{t("example")}
					</Button>
				) : (
					<ConfirmPopover
						act={t("reset")}
						onConfirm={async (ctx) => {
							await save("", ctx);
							setTyped(undefined);
							setBroken(undefined);
						}}
						text={t("resetHint")}
						title={t("resetTitle")}
						trigger={<Button hierarchy="tertiary">{t("reset")}</Button>}
					/>
				)}
			</div>
		</section>
	);
}

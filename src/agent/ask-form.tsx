// The card with which an agent asks to change the person's themes. Pressing its button changes them on their own page, as
// if they had done it themselves, and tells the agent what they have now.

import { Button, Stack, Text } from "@earendil-works/elanor-react";
import type { JsonValue, Preference, RequestId } from "@earendil-works/pi-roam/v1";
import { type RequestFormProps, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";
import { AskCard, AskLines } from "../agent-asks/ask-card.tsx";
import { themeNamed } from "../browse/match.ts";
import { type IconKind, IconSets, PickedIcons } from "../icons/contract.ts";
import type { FoundTheme } from "../install/install.ts";
import { EXTENSION, parseLink } from "../install/link.ts";
import { useInstall } from "../install/use-install.ts";
import { CODICON_SET, PickedInterface } from "../interface-icons/contract.ts";
import { Library, Picked } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import { messages } from "../messages.ts";
import { Overrides } from "../overrides/contract.ts";
import { Swatch } from "../settings/previews.tsx";
import { readFiles } from "../share/read-text.ts";
import { afterAsk, type Around, changeToUndo, modeToShow, notesOn, nowOf, type Themes } from "./changes.ts";
import { type Answer, type Ask, NONE, type Picks, PicksBefore } from "./contract.ts";

const MOST_LINES = 8;

export function AskForm(form: RequestFormProps<Ask, Answer>) {
	const { t } = useMessages(messages);
	const { input: ask, request, status } = form;
	const { themes, act } = useAsk();
	const lines = useLines(ask, themes?.picks);
	const applied = status === "resolved" && ask.kind !== "show";
	return (
		<AskCard
			act={() => act(ask, request)}
			after={
				applied && changeToUndo(themes?.before ?? [], request)?.state !== "undone" ? (
					<PutBack card={request} />
				) : null
			}
			form={form}
			ready={themes !== undefined}
			words={{ yes: t(`do ${ask.kind}`), no: t("notNow"), notSent: t("notSent") }}
		>
			{ask.kind === "create" ? (
				<Stack align="start">
					<Swatch palette={ask.theme.palette} />
				</Stack>
			) : null}
			<AskLines
				lines={lines.slice(0, MOST_LINES)}
				more={lines.length > MOST_LINES ? t("moreChanges", lines.length - MOST_LINES) : undefined}
			/>
			{form.canAnswer && ask.kind === "show" ? <Text>{t("agentSees")}</Text> : null}
		</AskCard>
	);
}

/** The way back, for the person themself. */
function PutBack({ card }: { readonly card: RequestId }) {
	const { t } = useMessages(messages);
	const { themes, act } = useAsk();
	const [why, setWhy] = useState<string>();
	// Another person's card, or one too long ago.
	if (themes === undefined || changeToUndo(themes.before, card) === undefined) return null;
	const back = async () => {
		const answer = await act({ kind: "undo", card }, `${card}:back` as RequestId);
		if (typeof answer === "string") setWhy(answer);
	};
	return (
		<Stack align="end" gap="small">
			{why === undefined ? null : <Text>{why}</Text>}
			<Button data-themes-put-back="" hierarchy="secondary" onClick={() => void back()}>
				{t("do undo")}
			</Button>
		</Stack>
	);
}

const SETS = ["sets"] as const;

/** Does what a card asks to the themes there are. */
function useAsk() {
	const { t } = useMessages(messages);
	const { read } = useInstall();
	const icons = useHeld(IconSets, {}, SETS);
	const saving = useAction();
	const library = useKept(Library);
	const before = useKept(PicksBefore);
	const mode = useKept(Theme);
	const dark = useKept(Picked.dark);
	const light = useKept(Picked.light);
	const overrides = useKept(Overrides);
	const fileIcons = useKept(PickedIcons);
	const interfaceIcons = useKept(PickedInterface);
	const sets = icons.kind === "ready" ? icons.held.data.sets : undefined;
	const themes: Themes | undefined =
		library.now === undefined ||
		before.now === undefined ||
		mode.now === undefined ||
		dark.now === undefined ||
		light.now === undefined ||
		overrides.now === undefined ||
		fileIcons.now === undefined ||
		interfaceIcons.now === undefined ||
		sets === undefined
			? undefined
			: {
					library: library.now,
					before: before.now,
					picks: {
						mode: mode.now,
						dark: dark.now,
						light: light.now,
						overrides: overrides.now,
						fileIcons: fileIcons.now,
						interfaceIcons: interfaceIcons.now,
					},
				};

	/** Gets what `ask` names from elsewhere, by the ways people install it; a text: why it can't. */
	const fetched = async (ask: Ask): Promise<{ found?: FoundTheme; added: Around["added"] } | string> => {
		if (ask.kind !== "change") return { added: {} };
		const added: Partial<Record<IconKind, string>> = {};
		for (const [kind, name] of [
			["file", ask.fileIcons],
			["interface", ask.interfaceIcons],
		] as const) {
			const extension = name === undefined ? undefined : extensionIn(name);
			if (extension === undefined || icons.kind !== "ready") continue;
			const { plain } = icons.held;
			const answer = await saving.run((ctx) => plain.add({ kind, extension }, ctx));
			if (answer.kind !== "done") return answer.kind === "failed" ? answer.error : t("notReady");
			if (answer.value.kind === "problem") return t(answer.value.problem);
			const [set] = answer.value.kind === "added" ? answer.value.sets : [];
			if (set === undefined) return t("iconsFull");
			added[kind] = set;
		}
		const link = ask.theme === undefined ? undefined : parseLink(ask.theme);
		if (ask.theme === undefined || link === undefined) return { added };
		const answer = await read(ask.theme);
		if (answer.kind === "failed") return answer.why;
		if (answer.kind === "files") {
			const shared = readFiles(answer.files, t("untitled"), themes?.library ?? []);
			const [found] = shared.kind === "failed" ? [] : shared.themes;
			return found === undefined ? t("noThemes") : { found, added };
		}
		const found = themeNamed(answer.themes, link.kind === "extension" ? link.theme : undefined);
		return found === undefined ? t("noThemes") : { found, added };
	};

	const act = async (ask: Ask, card: RequestId): Promise<Answer | string> => {
		if (themes === undefined || sets === undefined) return t("notReady");
		const got = await fetched(ask);
		const around: Around = {
			device: deviceMode(),
			sets,
			...(typeof got === "string" ? {} : got),
		};
		const { themes: next, problem } =
			typeof got === "string" ? { themes, problem: got } : afterAsk(themes, ask, card, around);
		if (next !== themes) {
			const { picks } = next;
			// The way back first, and a theme before it is picked: cut off between, nothing is lost.
			const saved = await saving.run(async (ctx) => {
				await before.keep([...next.before], ctx);
				if (next.library !== themes.library) await library.keep([...next.library], ctx);
				await dark.keep(picks.dark, ctx);
				await light.keep(picks.light, ctx);
				await overrides.keep(picks.overrides, ctx);
				await fileIcons.keep(picks.fileIcons, ctx);
				await interfaceIcons.keep(picks.interfaceIcons, ctx);
				await mode.keep(picks.mode, ctx);
			});
			if (saved.kind !== "done") return saved.kind === "failed" ? saved.error : t("notReady");
		}
		return {
			now: nowOf(next, around, ask.kind === "show"),
			notes: problem === undefined ? notesOn(next, ask, around) : [],
			...(problem === undefined ? {} : { problem }),
		};
	};
	return { themes, act };
}

/** A preference as it is saved, and saving another value of it. */
function useKept<T extends JsonValue>(preference: Preference<T>) {
	const now = useSaved(preference);
	const [, set] = usePreference(preference);
	return {
		now,
		keep: async (next: T, ctx: Parameters<typeof set>[1]) => {
			if (next !== now) await set(next, ctx);
		},
	};
}

/** The Marketplace extension that `name` is, or is a link to. */
function extensionIn(name: string): string | undefined {
	if (EXTENSION.test(name)) return name;
	const link = parseLink(name);
	return link?.kind === "extension" ? link.id : undefined;
}

const deviceMode = () => (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");

/** What changes, in the words of the settings. */
function useLines(ask: Ask, picks: Picks | undefined): readonly string[] {
	const { t } = useMessages(messages);
	const modeLine = (mode: "system" | "light" | "dark") => `${t("mode")}: ${t(`mode_${mode}`)}`;
	const changesMode =
		ask.kind === "create" &&
		ask.mode !== undefined &&
		(picks === undefined || modeToShow(picks, ask.mode, deviceMode()) !== picks.mode);
	if (ask.kind === "create")
		return [t("newTheme", ask.theme.name), ...(changesMode ? [modeLine(ask.mode ?? "system")] : [])];
	if (ask.kind !== "change") return [];
	const named = (name: string) =>
		name.toLowerCase() === NONE ? t("noTheme") : name.toLowerCase() === CODICON_SET ? t("codicons") : name;
	return [
		...(ask.theme === undefined ? [] : [`${t("themeWord")}: ${named(ask.theme)}`]),
		...(ask.mode === undefined ? [] : [modeLine(ask.mode)]),
		...(ask.fileIcons === undefined ? [] : [`${t("fileIcons")}: ${named(ask.fileIcons)}`]),
		...(ask.interfaceIcons === undefined ? [] : [`${t("interfaceIcons")}: ${named(ask.interfaceIcons)}`]),
		...Object.entries(ask.colors ?? {}).map(
			([name, color]) => `${t(`about ${name}` as "about foreground")}: ${color ?? t("themesOwn")}`,
		),
		...(ask.over === "every theme" ? [t("everyTheme")] : []),
	];
}

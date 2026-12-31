// The card with which an agent asks to change the person's themes. Pressing its button changes them on their own page, as
// if they had done it themselves, and tells the agent what they have now.

import { Button, Stack, Text } from "@earendil-works/elanor-react";
import {
	type JsonValue,
	type MessagesOf,
	PI_WORKSPACE,
	type Preference,
	type RequestId,
	RolePlaces,
} from "@earendil-works/pi-roam/v1";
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
import { RowIcons, SessionIcons } from "../row-icons/contract.ts";
import { lineCalled } from "../row-icons/search.ts";
import { Swatch } from "../settings/previews.tsx";
import { readFiles } from "../share/read-text.ts";
import {
	afterAsk,
	type Around,
	changeToUndo,
	leavesFaint,
	modeToShow,
	notesOn,
	nowOf,
	rowsAsked,
	rowsBack,
	type Themes,
} from "./changes.ts";
import { type Answer, type Ask, NONE, type Picks, PicksBefore, type RowGiven } from "./contract.ts";

const MOST_LINES = 10;
/** The largest picture kept to give it again, in characters. */
const MOST_PICTURE = 60_000;

export function AskForm(form: RequestFormProps<Ask, Answer>) {
	const { t } = useMessages(messages);
	const { input: ask, request, status } = form;
	const { themes, act } = useAsk(form.session, needsPlaces(ask));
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
			{form.canAnswer && themes !== undefined && leavesFaint(themes, ask, deviceMode()) ? (
				<Text data-ask-faint="">{t("hardToRead")}</Text>
			) : null}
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

const LIST = ["list"] as const;
const ICONS = ["icons"] as const;
const PLACES = { under: PI_WORKSPACE, kind: "", containers: false, makes: "", activity: false };

const needsPlaces = (ask: Ask) => (ask.kind === "change" || ask.kind === "create") && ask.rowIcons !== undefined;

/** Does what a card asks to the themes there are. `placed`: it names sessions or projects. */
function useAsk(session?: string, placed = false) {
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
	const sessionIcons = useKept(SessionIcons);
	const rowIcons = useHeld(RowIcons, {}, ICONS);
	const rowCalls = rowIcons.kind === "ready" ? rowIcons.held : undefined;
	/** Those there are, read as it is drawn: a hold that is only looked at after a press is told of as needless. */
	const given = rowCalls?.data.icons;
	const allPlaces = useHeld(RolePlaces, placed ? PLACES : undefined, LIST);
	const places = allPlaces.kind === "ready" ? allPlaces.held.data.list.rows : undefined;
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
		sessionIcons.now === undefined ||
		rowCalls === undefined ||
		(placed && places === undefined) ||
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
						sessionIcons: sessionIcons.now,
					},
				};

	/** Gets what `ask` names from elsewhere, by the ways people install it; a text: why it can't. */
	const fetched = async (ask: Ask): Promise<{ found?: FoundTheme; added: Around["added"] } | string> => {
		if (ask.kind !== "change" && ask.kind !== "create") return { added: {} };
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
		if (ask.kind === "create") return { added };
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

	/** The icons that the sessions and projects of `rows` have now, to give them again; `undefined`: they can't be had. */
	const iconsNow = async (rows: readonly RowGiven[]): Promise<RowGiven[] | undefined> => {
		if (rowCalls === undefined || given === undefined) return undefined;
		const now = rows.map(({ workspace }) => ({
			workspace,
			icon: given.find((each) => each.workspace === workspace)?.icon,
		}));
		const ids = now.flatMap(({ icon }) => (icon?.kind === "picture" ? [icon.picture] : []));
		const answer = ids.length === 0 ? [] : await saving.run((ctx) => rowCalls.plain.pictures({ ids }, ctx));
		const pictures = "kind" in answer ? (answer.kind === "done" ? answer.value : []) : answer;
		const kept = now.map(({ workspace, icon }): RowGiven | undefined => {
			if (icon === undefined) return { workspace, icon: { kind: "own" } };
			if (icon.kind === "line") return { workspace, icon };
			const picture = pictures.find(({ id }) => id === icon.picture);
			if (picture === undefined || picture.data.length > MOST_PICTURE) return undefined;
			return { workspace, icon: { kind: "image", type: picture.type, data: picture.data } };
		});
		return kept.includes(undefined) ? undefined : (kept as RowGiven[]);
	};

	/** The icons `ask` gives, and those there are. A text: why it can't. */
	const rowsFor = async (ask: Ask): Promise<{ next: readonly RowGiven[]; now: readonly RowGiven[] } | string> => {
		const { rows, missing } =
			ask.kind === "undo"
				? { rows: rowsBack(themes?.before ?? [], ask.card), missing: [] }
				: rowsAsked(ask, places ?? [], session);
		if (missing.length > 0) return messages.in(undefined)("noSuchRows", missing.join(", "));
		const now = await iconsNow(rows);
		return now === undefined ? messages.in(undefined)("rowsKept") : { next: rows, now };
	};

	const act = async (ask: Ask, card: RequestId): Promise<Answer | string> => {
		if (themes === undefined || sets === undefined || rowCalls === undefined) return t("notReady");
		const rows = await rowsFor(ask);
		const got = typeof rows === "string" ? rows : await fetched(ask);
		const around: Around = {
			device: deviceMode(),
			sets,
			...(typeof rows === "string" ? {} : { rows: rows.now }),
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
				// What was there may not have arrived yet where it is taken back at once: then all is written.
				const always = ask.kind === "undo";
				await dark.keep(picks.dark, ctx, always);
				await light.keep(picks.light, ctx, always);
				await overrides.keep(picks.overrides, ctx, always);
				await fileIcons.keep(picks.fileIcons, ctx, always);
				await interfaceIcons.keep(picks.interfaceIcons, ctx, always);
				await mode.keep(picks.mode, ctx, always);
				if (picks.sessionIcons !== undefined) await sessionIcons.keep(picks.sessionIcons, ctx, always);
				for (const row of typeof rows === "string" ? [] : rows.next) await rowCalls.plain.set(row, ctx);
			});
			if (saved.kind !== "done") return saved.kind === "failed" ? saved.error : t("notKept");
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
		/** `always`: also what seems to be so already. */
		keep: async (next: T, ctx: Parameters<typeof set>[1], always = false) => {
			if (always || next !== now) await set(next, ctx);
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
		return [
			t("newTheme", ask.theme.name),
			...(changesMode ? [modeLine(ask.mode ?? "system")] : []),
			...iconLines(t, ask),
		];
	if (ask.kind !== "change") return [];
	return [
		...(ask.theme === undefined ? [] : [`${t("themeWord")}: ${called(t, ask.theme)}`]),
		...(ask.mode === undefined ? [] : [modeLine(ask.mode)]),
		...iconLines(t, ask),
		...Object.entries(ask.colors ?? {}).map(
			([name, color]) => `${t(`about ${name}` as "about foreground")}: ${color ?? t("themesOwn")}`,
		),
		...(ask.over === "every theme" ? [t("everyTheme")] : []),
	];
}

type Words = ReturnType<typeof useMessages<typeof messages.namespace, MessagesOf<typeof messages>>>["t"];

const called = (t: Words, name: string) =>
	name.toLowerCase() === NONE ? t("noTheme") : name.toLowerCase() === CODICON_SET ? t("codicons") : name;

const iconLines = (t: Words, ask: Extract<Ask, { kind: "change" | "create" }>): readonly string[] => [
	...(ask.fileIcons === undefined ? [] : [`${t("fileIcons")}: ${called(t, ask.fileIcons)}`]),
	...(ask.interfaceIcons === undefined ? [] : [`${t("interfaceIcons")}: ${called(t, ask.interfaceIcons)}`]),
	...(ask.sessionIcons === undefined ? [] : [`${t("sessionIcons")}: ${t(`sessionIcons_${ask.sessionIcons}`)}`]),
	...Object.entries(ask.rowIcons ?? {}).map(([name, icon]) => {
		const title = icon === null ? t("ownIcon") : (lineCalled(icon.id)?.title ?? icon.id);
		const color = icon === null || icon.color === "default" ? "" : `, ${t(`color_${icon.color}`)}`;
		return `${t("iconTitle", name)}: ${title}${color}`;
	}),
];

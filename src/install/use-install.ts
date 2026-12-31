// Adding themes on the page: a link read by the server, and themes put in the person's library.

import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { Library, NO_THEME, Picked, sameTheme, withTheme } from "../library/library.ts";
import { useSaved } from "../library/use-saved.ts";
import { messages } from "../messages.ts";
import { type Mode, MOST_THEMES, type ThemeEntry } from "../palette.ts";
import { LONGEST_LINK, ThemeInstall } from "./contract.ts";
import type { FoundTheme, Installed } from "./install.ts";

export type Found = Extract<Installed, { kind: "themes" }>;

/** Texts with themes, not read yet. */
export type FoundFiles = Extract<Installed, { kind: "files" }>;

/** What went wrong, in the person's words. */
export type Failed = { readonly kind: "failed"; readonly why: string };

type Done = Failed | { readonly kind: "done" };

const NONE: ThemeEntry[] = [];

/** The installer holds no state: its call is all there is to it. */
const NO_READ = [] as const;

export type Installer = ReturnType<typeof useInstall>;

export function useInstall() {
	const { t } = useMessages(messages);
	const [, setLibrary] = usePreference(Library);
	const known = useSaved(Library);
	const library = known ?? NONE;
	const [dark, setDark] = usePreference(Picked.dark);
	const [light, setLight] = usePreference(Picked.light);
	const picks = { dark: { picked: dark, pick: setDark }, light: { picked: light, pick: setLight } };
	const saving = useAction();
	const hold = useHeld(ThemeInstall, {}, NO_READ);
	const installer = hold.kind === "ready" ? hold.held : undefined;
	const reading = useAction(installer);
	const failed = (why: string): Failed => ({ kind: "failed", why });

	/** What is behind `link`. */
	const read = async (link: string): Promise<Found | FoundFiles | Failed> => {
		// Longer than the server takes: some other text.
		if (link.length > LONGEST_LINK) return failed(t("notLink"));
		if (installer === undefined) return failed(t("notReady"));
		const answer = await reading.run((ctx) => installer.plain.read({ link }, ctx));
		if (answer.kind !== "done") return failed(answer.kind === "failed" ? answer.error : t("notReady"));
		if (answer.value.kind === "problem") return failed(t(answer.value.problem));
		if (answer.value.kind === "files") return answer.value;
		// The schema checked each color's form, which its own type can't say.
		return { ...answer.value, themes: answer.value.themes as FoundTheme[] };
	};

	/** The themes behind `link`, one of an extension: that leads to nothing else. */
	const readThemes = async (link: string): Promise<Found | Failed> => {
		const answer = await read(link);
		return answer.kind === "files" ? failed(t("badFile")) : answer;
	};

	/** Keeps `next` as the library. */
	const replace = async (next: ThemeEntry[]): Promise<Done> => {
		// Nothing is written over themes that aren't here yet.
		if (known === undefined) return failed(t("notReady"));
		const saved = await saving.run((ctx) => setLibrary(next, ctx));
		if (saved.kind === "done") return { kind: "done" };
		return failed(saved.kind === "failed" ? saved.error : t("notKept"));
	};

	const putToUse = async (mode: Mode, id: string): Promise<Done> => {
		const saved = await saving.run((ctx) => picks[mode].pick(id, ctx));
		return saved.kind === "failed" ? failed(saved.error) : { kind: "done" };
	};

	/** Adds `themes`, all or none, and puts none to use. */
	const add = async (themes: readonly FoundTheme[]): Promise<Done> => {
		const next = themes.reduce<ThemeEntry[]>(withTheme, library);
		if (next.length > MOST_THEMES) return failed(t(themes.length === 1 ? "tooMany" : "tooManyAtOnce", MOST_THEMES));
		return replace(next);
	};

	/** Adds `theme` and puts it to use for its mode. */
	const install = async (theme: FoundTheme): Promise<Done> => {
		const added = await add([theme]);
		const entry = withTheme(library, theme).find((each) => sameTheme(each, theme));
		return added.kind === "failed" || entry === undefined ? added : putToUse(entry.mode, entry.id);
	};

	/** Keeps `next` in place of the library without `theme` in its mode, which has Default again if that was in use. */
	const without = async (theme: ThemeEntry, next: ThemeEntry[]): Promise<Done> => {
		const saved = await replace(next);
		// A theme added later may get the same id.
		return saved.kind === "done" && picks[theme.mode].picked === theme.id ? putToUse(theme.mode, NO_THEME) : saved;
	};
	const remove = (theme: ThemeEntry) =>
		without(
			theme,
			library.filter(({ id }) => id !== theme.id),
		);
	/** Has `theme` offered in the other mode. */
	const move = (theme: ThemeEntry) => {
		const mode = theme.mode === "dark" ? "light" : "dark";
		return without(
			theme,
			library.map((entry) => (entry.id === theme.id ? { ...entry, mode } : entry)),
		);
	};

	/** Keeps `theme` in place of the one with its id. */
	const rewrite = (theme: ThemeEntry) => replace(library.map((entry) => (entry.id === theme.id ? theme : entry)));

	return {
		library,
		/** Whether the library is there. */
		known: known !== undefined,
		reading: reading.pending,
		busy: reading.pending || saving.pending,
		read,
		readThemes,
		add,
		install,
		remove,
		move,
		rewrite,
	};
}

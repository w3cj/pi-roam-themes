// Adding themes on the page: a link read by the server, and themes put in the person's library.

import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { Library, sameTheme, withTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import { MOST_THEMES, type ThemeEntry } from "../palette.ts";
import { LONGEST_LINK, ThemeInstall } from "./contract.ts";
import type { FoundTheme, Installed } from "./install.ts";

export type Found = Extract<Installed, { kind: "themes" }>;

/** What went wrong, in the person's words. */
export type Failed = { readonly kind: "failed"; readonly why: string };

/** The installer holds no state: its call is all there is to it. */
const NO_READ = [] as const;

export function useInstall() {
	const { t } = useMessages(messages);
	const [library, setLibrary] = usePreference(Library);
	const saving = useAction();
	const install = useHeld(ThemeInstall, {}, NO_READ);
	const installer = install.kind === "ready" ? install.held : undefined;
	const reading = useAction(installer);
	const failed = (why: string): Failed => ({ kind: "failed", why });

	/** The themes behind `link`. */
	const read = async (link: string): Promise<Found | Failed> => {
		// Longer than the server takes: some other text.
		if (link.length > LONGEST_LINK) return failed(t("notLink"));
		if (installer === undefined) return failed(t("notReady"));
		const answer = await reading.run((ctx) => installer.plain.read({ link }, ctx));
		if (answer.kind !== "done") return failed(answer.kind === "failed" ? answer.error : t("notReady"));
		if (answer.value.kind === "problem") return failed(t(answer.value.problem));
		// The schema checked each colour's form, which its own type can't say.
		return { ...answer.value, themes: answer.value.themes as FoundTheme[] };
	};

	/** Keeps `next` as the library. */
	const replace = async (next: ThemeEntry[]): Promise<Failed | { readonly kind: "done" }> => {
		const saved = await saving.run((ctx) => setLibrary(next, ctx));
		if (saved.kind === "done") return { kind: "done" };
		return failed(saved.kind === "failed" ? saved.error : t("notReady"));
	};

	/** Adds `themes`, all or none; answers them as the library has them. */
	const add = async (
		themes: readonly FoundTheme[],
	): Promise<Failed | { readonly kind: "added"; readonly themes: readonly ThemeEntry[] }> => {
		const next = themes.reduce<ThemeEntry[]>(withTheme, library);
		if (next.length > MOST_THEMES) return failed(t(themes.length === 1 ? "tooMany" : "tooManyAtOnce", MOST_THEMES));
		const saved = await replace(next);
		if (saved.kind === "failed") return saved;
		return { kind: "added", themes: next.filter((entry) => themes.some((theme) => sameTheme(entry, theme))) };
	};

	return { library, reading: reading.pending, busy: reading.pending || saving.pending, read, add, replace };
}

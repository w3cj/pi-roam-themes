// The person's file icon sets on the page: what they have, which is picked, and the calls that add and remove.

import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import type { IconOffer } from "../install/contract.ts";
import { messages } from "../messages.ts";
import { type IconSet, IconSets, MOST_SETS, PickedIcons } from "./contract.ts";

const SETS = ["sets"] as const;
const NONE: readonly IconSet[] = [];

/** The set an offer becomes once it is added. */
export const setOf = ({ extension, theme }: Pick<IconOffer, "extension" | "theme">) =>
	`${extension.toLowerCase()}/${theme}`;

export function useIconSets() {
	const { t } = useMessages(messages);
	const hold = useHeld(IconSets, {}, SETS);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { run, pending } = useAction(held);
	const [picked, setPicked] = usePreference(PickedIcons);
	const calls = held?.plain;

	/** Adds an extension's sets, or its one called `theme`; what went wrong, in the person's words. */
	const add = async (extension: string, theme?: string): Promise<string | undefined> => {
		if (calls === undefined) return t("notReady");
		const answer = await run((ctx) => calls.add({ extension, ...(theme === undefined ? {} : { theme }) }, ctx));
		if (answer.kind !== "done") return answer.kind === "failed" ? answer.error : undefined;
		if (answer.value.kind === "tooMany") return t("fileIconsMost", MOST_SETS);
		return answer.value.kind === "problem" ? t(answer.value.problem) : undefined;
	};
	const remove = async (set: string): Promise<string | undefined> => {
		if (calls === undefined) return t("notReady");
		const answer = await run((ctx) => calls.remove({ set }, ctx));
		return answer.kind === "failed" ? answer.error : undefined;
	};
	return { sets: held?.data.sets ?? NONE, picked, setPicked, calls, busy: pending, add, remove };
}

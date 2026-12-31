// The person's icon sets on the page: what they have, which is picked, and the calls that add and remove.

import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useMemo } from "react";
import { PickedInterface } from "../interface-icons/contract.ts";
import { messages } from "../messages.ts";
import { type IconKind, type IconSet, IconSets, kindOf, MOST_SETS, PickedIcons } from "./contract.ts";

const SETS = ["sets"] as const;
const NONE: readonly IconSet[] = [];

/** Where each kind's pick is saved. */
export const PICKED = { file: PickedIcons, interface: PickedInterface } as const;

/** The sets of `kind`. */
export function useIconSets(kind: IconKind) {
	const { t } = useMessages(messages);
	const hold = useHeld(IconSets, {}, SETS);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { run, pending } = useAction(held);
	const [picked, setPicked] = usePreference(PICKED[kind]);
	const calls = held?.plain;

	/** Adds an extension's sets, or its one called `theme`, and picks the first; what went wrong, in the person's words. */
	const add = async (extension: string, theme?: string): Promise<string | undefined> => {
		if (calls === undefined) return t("notReady");
		const answer = await run((ctx) => calls.add({ kind, extension, ...(theme === undefined ? {} : { theme }) }, ctx));
		if (answer.kind !== "done") return answer.kind === "failed" ? answer.error : undefined;
		if (answer.value.kind === "tooMany") return t("iconsMost", MOST_SETS);
		if (answer.value.kind === "problem") return t(answer.value.problem);
		const [first] = answer.value.sets;
		const saved = first === undefined ? undefined : await run((ctx) => setPicked(first, ctx));
		return saved?.kind === "failed" ? saved.error : undefined;
	};
	const remove = async (set: string): Promise<string | undefined> => {
		if (calls === undefined) return t("notReady");
		const answer = await run((ctx) => calls.remove({ set }, ctx));
		if (answer.kind !== "done" || set !== picked) return answer.kind === "failed" ? answer.error : undefined;
		const saved = await run((ctx) => setPicked("", ctx));
		return saved.kind === "failed" ? saved.error : undefined;
	};
	const all = held?.data.sets;
	const sets = useMemo(() => all?.filter(({ set }) => kindOf(set) === kind) ?? NONE, [all, kind]);
	/** `known`: whether the server has said which there are. */
	return { sets, known: all !== undefined, picked, setPicked, calls, busy: pending, add, remove };
}

// Keeps the picked interface icons on every page, for the page's life, and follows the person's pick live.

import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useState } from "react";
import { IconSets } from "../icons/contract.ts";
import { IconSheet } from "../icons/icon-sheet.ts";
import { useSaved } from "../library/use-saved.ts";
import { CODICON_SET, PickedInterface } from "./contract.ts";
import { interfaceCss, wayHere } from "./css.ts";
import { keepInterface, keptInterface } from "./kept.ts";
import { shownInterface } from "./shown.ts";

const SETS = ["sets"] as const;

export function InterfaceHold() {
	const picked = useSaved(PickedInterface);
	const hold = useHeld(IconSets, {}, SETS);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap } = useAction(held);
	const sets = held?.data.sets;
	const calls = held?.plain;
	/** The set to show; `undefined`: not known yet. */
	const rev =
		picked === "" || picked === CODICON_SET
			? picked
			: picked && sets
				? (sets.find(({ set }) => set === picked)?.rev ?? "")
				: undefined;
	// Until the one to show is there, and while the server is away, the one shown last: at first this browser's kept one.
	const [shown, setShown] = useState(keptInterface);
	if (rev === "" && shown !== undefined) setShown(undefined);
	if (rev === CODICON_SET && shown?.rev !== rev) setShown({ rev, drawings: {} });

	useEffect(() => {
		if (rev === undefined || rev === "" || rev === shown?.rev || calls === undefined) return;
		let left = false;
		void overlap((ctx) => calls.drawings({ rev }, ctx)).then((answer) => {
			if (left || answer.kind !== "done" || answer.value === null) return;
			const drawings = Object.fromEntries(answer.value.map(({ name, drawing }) => [name, drawing]));
			setShown({ rev, drawings });
		});
		return () => {
			left = true;
		};
	}, [rev, shown, calls, overlap]);

	useLayoutEffect(() => {
		shownInterface.use(shown?.drawings);
		return () => shownInterface.use(undefined);
	}, [shown]);
	useLayoutEffect(() => {
		if (shown === undefined) return;
		const sheet = new IconSheet();
		sheet.reset([interfaceCss(shown.drawings, wayHere())]);
		return () => sheet.remove();
	}, [shown]);
	useEffect(() => {
		if (rev !== undefined) keepInterface(shown);
	}, [rev, shown]);
	return null;
}

// Keeps the sidebar's icons on every page, for the page's life, and draws the picker the row's menu asks for.

import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useSaved } from "../library/use-saved.ts";
import { askedRow } from "./action.ts";
import { RowIcons, SessionIcons } from "./contract.ts";
import { RowDrawer } from "./drawer.ts";
import { IconPicker } from "./picker.tsx";

const ICONS = ["icons"] as const;

export function RowIconHold() {
	const hold = useHeld(RowIcons, {}, ICONS);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap } = useAction(held);
	const sessions = useSaved(SessionIcons);
	const icons = held?.data.icons;
	const calls = held?.plain;
	const drawer = useRef<RowDrawer>(undefined);
	useLayoutEffect(() => {
		const made = new RowDrawer();
		drawer.current = made;
		return () => {
			made.stop();
			drawer.current = undefined;
		};
	}, []);
	useLayoutEffect(() => {
		if (icons !== undefined && sessions !== undefined) drawer.current?.show(icons, sessions);
	}, [icons, sessions]);
	useEffect(() => {
		const drawing = drawer.current;
		if (drawing === undefined || calls === undefined) return;
		drawing.connect(async (ids) => {
			const answer = await overlap((ctx) => calls.pictures({ ids }, ctx));
			if (answer.kind !== "done") return undefined;
			return new Map(answer.value.map(({ id, type, data }) => [id, `data:${type};base64,${data}`]));
		});
		return () => drawing.connect(undefined);
	}, [calls, overlap]);

	const asked = useSyncExternalStore(askedRow.subscribe, askedRow.read);
	if (asked === undefined) return null;
	return (
		<IconPicker
			current={icons?.find(({ workspace }) => workspace === asked.workspace)?.icon}
			key={asked.workspace}
			onClose={() => askedRow.set(undefined)}
			row={asked}
			sessions={sessions ?? "none"}
		/>
	);
}

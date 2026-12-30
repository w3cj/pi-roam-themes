// Keeps the picked set's icons on every page, for the page's life, and follows the person's pick live.

import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { shownMode } from "../apply/sheet.ts";
import { useSaved } from "../library/use-saved.ts";
import { IconSets, PickedIcons } from "./contract.ts";
import { type Ask, IconDrawer } from "./drawer.ts";
import { keepIcons, keptIcons } from "./kept.ts";

const SETS = ["sets"] as const;

export function IconHold() {
	const picked = useSaved(PickedIcons);
	const hold = useHeld(IconSets, {}, SETS);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap } = useAction(held);
	const sets = held?.data.sets;
	const live = picked === "" ? "" : picked && sets ? (sets.find(({ set }) => set === picked)?.rev ?? "") : undefined;
	// Until both answer, and while they are away, the set known last: at first the one this browser's icons are of.
	const [known, setKnown] = useState(() => keptIcons()?.rev ?? "");
	if (live !== undefined && live !== known) setKnown(live);
	const rev = live ?? known;
	const light = useLight();
	const drawer = useRef<IconDrawer>(undefined);
	useLayoutEffect(() => {
		if (rev === "") return;
		const made = new IconDrawer(rev, light);
		drawer.current = made;
		return () => {
			made.stop();
			drawer.current = undefined;
		};
	}, [rev, light]);
	useEffect(() => {
		if (live === "") keepIcons(undefined);
	}, [live]);

	const calls = held?.plain;
	useEffect(() => {
		const drawing = drawer.current;
		if (drawing === undefined || calls === undefined) return;
		const answer = async <T,>(call: Promise<{ kind: "done"; value: T } | { kind: "failed" | "busy" }>) => {
			const settled = await call;
			return settled.kind === "done" ? settled.value : undefined;
		};
		const ask: Ask = {
			look: (question) => answer(overlap((ctx) => calls.look(question, ctx))),
			font: (question) => answer(overlap((ctx) => calls.font(question, ctx))),
		};
		drawing.connect(ask);
		return () => drawing.connect(undefined);
		// Another set or mode has another drawer.
	}, [rev, light, calls, overlap]);
	return null;
}

/** Whether the page is shown in light mode now. */
function useLight(): boolean {
	const [light, setLight] = useState(() => shownMode() === "light");
	useEffect(() => {
		const read = () => setLight(shownMode() === "light");
		const system = matchMedia("(prefers-color-scheme: light)");
		const chosen = new MutationObserver(read);
		chosen.observe(document.documentElement, { attributeFilter: ["data-color-scheme"] });
		system.addEventListener("change", read);
		read();
		return () => {
			chosen.disconnect();
			system.removeEventListener("change", read);
		};
	}, []);
	return light;
}

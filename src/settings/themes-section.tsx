// The settings of Themes, as their section of the person's settings and as a tab beside the chat. The first page says
// what is in use; each of its rows leads to a page of its own, with an address of its own.

import { useHostedRoute, useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import type { PreferenceSectionProps } from "@earendil-works/pi-roam/v1/web/preferences";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef } from "react";
import { AddPage } from "./add-page.tsx";
import { ColorsPage } from "./colors-page.tsx";
import { CreatePage } from "./create-page.tsx";
import { IconsPage } from "./icons-page.tsx";
import { SharePage } from "./share-page.tsx";
import { StartPage } from "./start-page.tsx";
import { ThemePage } from "./theme-page.tsx";
import { type View, viewRoute } from "./view-route.ts";
import rows from "../narrow/rows.module.css";
import styles from "./themes-section.module.css";

export type Go = (view: View) => void;

export function ThemesSection({ piece, onPiece }: PreferenceSectionProps) {
	const route = useHostedRoute(viewRoute, piece, onPiece);
	return <Pages go={route.go} inDialog view={route.value} />;
}

/** Those with an editor: as high as what holds them, so its buttons stay in view. */
const FULL: readonly View[] = ["colors", "share", "add", "add-icons"];

/** The same beside the chat, as a tab. */
export function ThemesPaneView({ route }: SidePartProps<View>) {
	return (
		<div className={styles.pane} data-themes-pane="">
			<Pages go={route.go} inDialog={false} view={route.value} />
		</div>
	);
}

type PagesProps = { readonly view: View; readonly go: Go; readonly inDialog: boolean };

function Pages({ view, go, inDialog }: PagesProps) {
	const root = useRef<HTMLDivElement>(null);
	const narrow = useNarrowViewport();
	const before = useRef(view);
	useEffect(() => {
		const from = before.current;
		if (from === view) return;
		before.current = view;
		const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
		// Back to the row it came from, or to a page's start: its field, but for a phone, whose keyboard would cover it.
		if (view === "start") return find(`[data-themes-row="${from}"]`)?.focus();
		root.current?.scrollIntoView({ block: "start" });
		((narrow ? undefined : find("[data-themes-field]")) ?? find("[data-themes-title]"))?.focus({
			preventScroll: true,
		});
	}, [view, narrow]);
	return (
		<div className={`${rows.rows} ${FULL.includes(view) ? styles.full : ""}`} data-themes-page={view} ref={root}>
			<Page go={go} inDialog={inDialog} key={view} view={view} />
		</div>
	);
}

function Page({ view, go, inDialog }: PagesProps) {
	switch (view) {
		case "start":
			return <StartPage go={go} inDialog={inDialog} />;
		case "dark":
		case "light":
			return <ThemePage go={go} mode={view} />;
		case "create":
			return <CreatePage go={go} />;
		case "colors":
			return <ColorsPage go={go} />;
		case "share":
			return <SharePage go={go} />;
		case "file-icons":
			return <IconsPage go={go} kind="file" />;
		case "interface-icons":
			return <IconsPage go={go} kind="interface" />;
		case "add":
			return <AddPage go={go} />;
		case "add-icons":
			return <AddPage go={go} icons />;
	}
}

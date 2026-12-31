// How a theme or an icon set looks, small enough for a row.

import { useAction } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import { useMode } from "../apply/use-mode.ts";
import type { IconKind } from "../icons/contract.ts";
import { fontFor, iconUrl } from "../icons/icon-url.ts";
import { NO_ICON } from "../icons/lookup.ts";
import { useIconSets } from "../icons/use-icon-sets.ts";
import { CODICON_SET } from "../interface-icons/contract.ts";
import { drawingOf } from "../interface-icons/css.ts";
import type { Palette } from "../palette.ts";
import styles from "./previews.module.css";

const SWATCH = ["background", "codeKeyword", "codeString", "codeFunction", "codeNumber"] as const;

/** A few of a theme's colors. */
export function Swatch({ palette }: { readonly palette: Palette }) {
	return (
		<span aria-hidden="true" className={styles.swatch}>
			{SWATCH.map((color) => (
				<span key={color} style={{ backgroundColor: palette[color] }} />
			))}
		</span>
	);
}

/** An icon as a picture, or as the drawing of one that takes the text's color. */
type Shown = { readonly url: string } | { readonly drawing: string };

/** What a set's icons are shown of: files most people know, and icons of the interface by Pi Roam's names. */
const FILES = ["a.ts", "a.json", "a.html", "a.css", "a.py"];
const INTERFACE = ["search", "settings", "folder", "add", "terminal"];
/** Beside a set that has none for these. */
const FOLDER = "src";

/** The previews this page has, so that a row shown again has them at once. */
const known = new Map<string, readonly Shown[]>();

type SetPreviewProps = {
	readonly kind: IconKind;
	/** The set's, or `CODICON_SET`. */
	readonly rev: string;
	/** How many icons at most. */
	readonly most: number;
};

/** A few of a set's icons. */
export function SetPreview({ kind, rev, most }: SetPreviewProps) {
	const { calls } = useIconSets(kind);
	const { overlap } = useAction();
	const light = useMode() === "light";
	const key = `${rev} ${kind === "file" && light}`;
	const [, setLoaded] = useState("");
	useEffect(() => {
		if (known.has(key) || calls === undefined) return;
		let left = false;
		const ask = async <T,>(call: Parameters<typeof overlap<T>>[0]): Promise<T | undefined> => {
			const answer = await overlap(call);
			return answer.kind === "done" ? answer.value : undefined;
		};
		const files = async (): Promise<readonly Shown[]> => {
			const names = [...FILES.map((name) => ({ name, folder: false })), { name: FOLDER, folder: true }];
			const answer = await ask((ctx) => calls.look({ rev, light, names, have: [] }, ctx));
			const fontOf = async (font: number) => {
				const found = await ask((ctx) => calls.font({ rev, font }, ctx));
				return found ? fontFor(`cj-themes-preview-${font}`, found) : undefined;
			};
			const ids = new Set(answer?.found.map(({ icon }) => icon).filter((icon) => icon !== NO_ICON));
			const urls = await Promise.all(
				(answer?.icons ?? []).filter(({ id }) => ids.has(id)).map((icon) => iconUrl(icon, fontOf)),
			);
			return urls.flatMap((url) => (url === undefined ? [] : [{ url }]));
		};
		const drawings = async (): Promise<readonly Shown[]> => {
			const answer = rev === CODICON_SET ? [] : await ask((ctx) => calls.drawings({ rev }, ctx));
			if (!answer) return [];
			const own = Object.fromEntries(answer.map(({ name, drawing }) => [name, drawing]));
			return INTERFACE.flatMap((icon) => drawingOf(icon, own) ?? []).map((drawing) => ({ drawing }));
		};
		void (kind === "file" ? files() : drawings()).then((shown) => {
			if (shown.length > 0) known.set(key, shown);
			if (!left) setLoaded(key);
		});
		return () => {
			left = true;
		};
	}, [key, kind, rev, light, calls, overlap]);
	return (
		<span aria-hidden="true" className={styles.icons} data-set-preview={rev}>
			{known
				.get(key)
				?.slice(0, most)
				.map((icon, index) =>
					"url" in icon ? (
						<img alt="" key={index} src={icon.url} />
					) : (
						<svg fill="currentColor" key={index} viewBox="0 -960 960 960">
							<path d={icon.drawing} />
						</svg>
					),
				)}
		</span>
	);
}

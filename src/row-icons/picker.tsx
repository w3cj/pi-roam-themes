// The picker of a row's icon: a search, the colors, the built-in icons, and below them those of the person's file icon
// set. A press on an icon gives it to the row and closes the sheet.

import { Button, Input, Text } from "@earendil-works/elanor-react";
import {
	ErrorLine,
	RowHeading,
	useAction,
	useHeld,
	useMessages,
	useNarrowViewport,
} from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { ListSheet } from "../browse/list-sheet.tsx";
import { IconSets } from "../icons/contract.ts";
import { fontFor, iconUrl } from "../icons/icon-url.ts";
import { useIconSets } from "../icons/use-icon-sets.ts";
import { messages } from "../messages.ts";
import type { Asked } from "./action.ts";
import { ICON_COLORS, type IconColor, type Picture, type RowIcon, RowIcons } from "./contract.ts";
import { COLOR_CSS } from "./css.ts";
import { linesNamed } from "./search.ts";
import { suggestedIcon } from "./suggest.ts";
import styles from "./picker.module.css";

type IconPickerProps = {
	readonly row: Asked;
	/** The icon the person picked, if any. */
	readonly current: RowIcon | undefined;
	/** Whether sessions get icons from their names. */
	readonly suggest: boolean;
	readonly onClose: () => void;
};

/** The calls are all the picker needs; the page's hold has the icons. */
const NO_READ = [] as const;

export function IconPicker({ row, current, suggest, onClose }: IconPickerProps) {
	const { t } = useMessages(messages);
	const hold = useHeld(RowIcons, {}, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap, error } = useAction(held);
	const [text, setText] = useState("");
	const body = useRef<HTMLDivElement>(null);
	/** What its name says. */
	const fromName = row.session && suggest ? suggestedIcon(row.name) : undefined;
	const suggested = current === undefined ? fromName : undefined;
	const shown = current?.kind === "line" ? current.id : suggested;
	const [color, setColor] = useState<IconColor>(current?.kind === "line" ? current.color : "default");
	const found = useMemo(() => linesNamed(text), [text]);

	const set = async (icon: Parameters<NonNullable<typeof held>["plain"]["set"]>[0]["icon"]) => {
		if (held === undefined) return false;
		return (await overlap((ctx) => held.plain.set({ workspace: row.workspace, icon }, ctx))).kind === "done";
	};
	const pick = async (icon: Parameters<typeof set>[0]) => {
		if (await set(icon)) onClose();
	};
	const recolor = (next: IconColor) => {
		setColor(next);
		// The icon it has takes the color at once; the picker stays, for another.
		if (shown !== undefined) void set({ kind: "line", id: shown, color: next });
	};
	const onKeyDown = (event: KeyboardEvent) => {
		const to = nextIcon(body.current, event.key);
		if (to === undefined) return;
		event.preventDefault();
		to.focus();
	};
	const hasIcon = current === undefined ? suggested !== undefined : current.kind !== "none";

	return (
		<ListSheet onClose={onClose} title={t("iconTitle", row.name)}>
			{/* The arrow keys are a shorter way: every icon is a button. */}
			{/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
			<div className={styles.picker} data-icon-picker="" onKeyDown={onKeyDown} ref={body}>
				<Search
					onEnter={() => {
						if (text.trim() !== "") body.current?.querySelector<HTMLButtonElement>(ICON)?.click();
					}}
					onText={setText}
					text={text}
				/>
				<fieldset aria-label={t("iconColor")} className={styles.colors}>
					{ICON_COLORS.map((each) => (
						<button
							aria-label={t(`color_${each}`)}
							aria-pressed={each === color}
							className={styles.color}
							data-icon-color={each}
							key={each}
							onClick={() => recolor(each)}
							style={{ color: COLOR_CSS[each] }}
							title={t(`color_${each}`)}
							type="button"
						/>
					))}
					{hasIcon ? (
						<Button
							className={styles.remove}
							hierarchy="tertiary"
							// A project has Pi Roam's folder again; a session none, also not from its name.
							onClick={() => void pick({ kind: row.session ? "none" : "own" })}
						>
							{t("removeIcon")}
						</Button>
					) : null}
					{fromName !== undefined && current?.kind === "none" ? (
						<Button className={styles.remove} hierarchy="tertiary" onClick={() => void pick({ kind: "own" })}>
							{t("useSuggested")}
						</Button>
					) : null}
				</fieldset>
				<ErrorLine text={error} />
				<div className={styles.grid} style={{ color: COLOR_CSS[color] }}>
					{found.map(({ id, title, path }) => (
						<button
							aria-label={title}
							aria-pressed={id === shown}
							className={styles.icon}
							data-row-icon={id}
							key={id}
							onClick={() => void pick({ kind: "line", id, color })}
							title={title}
							type="button"
						>
							<svg aria-hidden="true" fill="currentColor" viewBox="0 -960 960 960">
								{/* The space keeps it apart from Pi Roam's own icons, which another set of icons redraws by their start. */}
								<path d={` ${path}`} />
							</svg>
						</button>
					))}
				</div>
				<SetIcons
					empty={found.length === 0}
					onPick={(picture) => void pick({ kind: "image", ...picture })}
					text={text.trim()}
				/>
			</div>
		</ListSheet>
	);
}

type SearchProps = {
	readonly text: string;
	readonly onText: (text: string) => void;
	readonly onEnter: () => void;
};

/** The search, which has the focus as the sheet opens. */
function Search({ text, onText, onEnter }: SearchProps) {
	const { t } = useMessages(messages);
	const narrow = useNarrowViewport();
	const field = useRef<HTMLInputElement>(null);
	useEffect(() => {
		// A phone's keyboard would cover the icons.
		if (!narrow) field.current?.focus();
	}, [narrow]);
	return (
		<Input
			aria-label={t("iconSearch")}
			onChange={(event) => onText(event.currentTarget.value)}
			onKeyDown={(event) => {
				if (event.key === "Enter") onEnter();
			}}
			placeholder={t("iconSearch")}
			ref={field}
			value={text}
		/>
	);
}

type SetIconsProps = {
	readonly text: string;
	/** Whether there are no icons above. */
	readonly empty: boolean;
	readonly onPick: (picture: Picture) => void;
};

type Drawn = { readonly title: string; readonly url: string };

/** The picked file icon set's icons: those a search finds, or all once they are asked for. */
function SetIcons({ text, empty, onPick }: SetIconsProps) {
	const { t } = useMessages(messages);
	const { sets, picked } = useIconSets("file");
	const set = sets.find((each) => each.set === picked);
	const [open, setOpen] = useState(false);
	if (set === undefined) return empty ? <Text>{t("iconNone")}</Text> : null;
	if (text === "" && !open)
		return (
			<Button hierarchy="secondary" onClick={() => setOpen(true)}>
				{t("iconsOfSet", set.name)}
			</Button>
		);
	return (
		<section className={styles.set} data-icon-set-part="">
			<RowHeading>{t("iconsOfSet", set.name)}</RowHeading>
			<Found empty={empty} key={`${set.rev} ${text}`} onPick={onPick} rev={set.rev} text={text} />
		</section>
	);
}

/** How long a person may type on before the server is asked. */
const TYPING_MS = 150;

function Found({ rev, text, empty, onPick }: SetIconsProps & { readonly rev: string }) {
	const { t } = useMessages(messages);
	const hold = useHeld(IconSets, {}, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap, pending } = useAction(held);
	const calls = held?.plain;
	const [icons, setIcons] = useState<readonly Drawn[]>();
	const [more, setMore] = useState(false);
	const [asked, setAsked] = useState(0);
	const [problem, setProblem] = useState<string>();

	useEffect(() => {
		if (calls === undefined) return;
		let left = false;
		const load = async () => {
			const answer = await overlap((ctx) => calls.search({ rev, text, from: asked }, ctx));
			if (left) return;
			if (answer.kind === "failed") return setProblem(answer.error);
			const fonts = new Map<number, Promise<FontFace | undefined>>();
			const fontOf = (font: number) => {
				const known =
					fonts.get(font) ??
					overlap((ctx) => calls.font({ rev, font }, ctx)).then((given) =>
						given.kind === "done" && given.value !== null
							? fontFor(`cj-themes-picker-${font}`, given.value)
							: undefined,
					);
				fonts.set(font, known);
				return known;
			};
			const drawn = await Promise.all(
				answer.value.icons.map(async ({ title, icon }) => ({ title, url: await iconUrl(icon, fontOf) })),
			);
			if (left) return;
			const shown = drawn.flatMap(({ title, url }) => (url === undefined ? [] : [{ title, url }]));
			setIcons((before) => (asked === 0 ? shown : [...(before ?? []), ...shown]));
			setMore(answer.value.more);
		};
		const wait = setTimeout(() => void load(), asked === 0 && text !== "" ? TYPING_MS : 0);
		return () => {
			left = true;
			clearTimeout(wait);
		};
	}, [calls, overlap, rev, text, asked]);

	if (problem !== undefined) return <ErrorLine text={problem} />;
	if (icons === undefined) return null;
	if (icons.length === 0) return empty ? <Text>{t("iconNone")}</Text> : null;
	return (
		<>
			<div className={styles.grid}>
				{icons.map(({ title, url }, index) => (
					<button
						aria-label={title}
						className={styles.icon}
						data-row-picture={title}
						// Two of a set's icons may share a name.
						key={`${index} ${title}`}
						onClick={() => {
							const picture = pictureOf(url);
							if (picture === undefined) setProblem(t("iconTooLarge"));
							else onPick(picture);
						}}
						title={title}
						type="button"
					>
						<img alt="" src={url} />
					</button>
				))}
			</div>
			{more ? (
				<Button hierarchy="secondary" onClick={() => setAsked(icons.length)} pending={pending}>
					{t("more")}
				</Button>
			) : null}
		</>
	);
}

/** A picture as the server takes it. */
const MOST_DATA = 400_000;

function pictureOf(url: string): Picture | undefined {
	const [, type, data = ""] = /^data:([^;]+);base64,(.*)$/s.exec(url) ?? [];
	return type === undefined || data.length > MOST_DATA ? undefined : { type: type as Picture["type"], data };
}

const ICON = "[data-row-icon],[data-row-picture]";

/** The icon `key`, an arrow, leads to from where the focus is; `undefined`: nowhere. */
function nextIcon(body: HTMLElement | null, key: string): HTMLElement | undefined {
	const icons = [...(body?.querySelectorAll<HTMLElement>(ICON) ?? [])];
	const from = document.activeElement;
	const at = icons.findIndex((icon) => icon === from);
	if (at < 0) return key === "ArrowDown" && from instanceof HTMLInputElement ? icons[0] : undefined;
	if (key === "ArrowRight") return icons[at + 1];
	if (key === "ArrowLeft") return icons[at - 1];
	if (key !== "ArrowDown" && key !== "ArrowUp") return undefined;
	const { left, top } = icons[at]!.getBoundingClientRect();
	const down = key === "ArrowDown";
	// The nearest row that way, then its icon nearest to this column.
	const beyond = icons
		.map((icon) => ({ icon, box: icon.getBoundingClientRect() }))
		.filter(({ box }) => (down ? box.top > top + 1 : box.top < top - 1));
	const row = down ? Math.min(...beyond.map(({ box }) => box.top)) : Math.max(...beyond.map(({ box }) => box.top));
	return beyond
		.filter(({ box }) => Math.abs(box.top - row) <= 1)
		.toSorted((a, b) => Math.abs(a.box.left - left) - Math.abs(b.box.left - left))[0]?.icon;
}

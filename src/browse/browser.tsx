// Browse themes: vscodethemes.com's themes as cards, one for each extension, with its other themes a press away.

import { Button, Dropdown, Link, SegmentedControl, Text } from "@earendil-works/elanor-react";
import { ArrowBackIcon, ErrorLine, SearchField, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { shownMode } from "../apply/sheet.ts";
import { type Found, useInstall } from "../install/use-install.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";
import { UseNow } from "../settings/use-now.tsx";
import {
	LONGEST_SEARCH,
	PAGE,
	type Search,
	type SiteExtension,
	type SiteTheme,
	type Sort,
	SORTS,
	ThemeSite,
	type Tone,
	TONES,
} from "./contract.ts";
import styles from "./browser.module.css";

const SITE = "https://vscodethemes.com";

/** How long the typing rests before it is searched for. */
const REST_MS = 400;

const NO_READ = [] as const;

/** Where an install from a card is, by the theme's place on the site. */
type Install =
	| { readonly kind: "installing" }
	| { readonly kind: "added"; readonly theme: ThemeEntry }
	| { readonly kind: "failed"; readonly why: string };

type Shown = { readonly extensions: readonly SiteExtension[]; readonly total: number; readonly pages: number };

export type ThemeBrowserProps = {
	readonly onBack: () => void;
	/** The theme pressed couldn't be told from its extension's others: they are handed on, to pick from. */
	readonly onFound: (found: Found) => void;
};

export function ThemeBrowser({ onBack, onFound }: ThemeBrowserProps) {
	const { t } = useMessages(messages);
	const hold = useHeld(ThemeSite, {}, NO_READ);
	const site = hold.kind === "ready" ? hold.held : undefined;
	const plain = site?.plain;
	const { overlap, pending } = useAction(site);

	const [text, setText] = useState("");
	const [query, setQuery] = useState<Omit<Search, "page">>(() => ({ text: "", sort: "installs", tone: shownMode() }));
	const [shown, setShown] = useState<Shown>();
	const [away, setAway] = useState(false);
	useEffect(() => {
		const rest = setTimeout(() => {
			const next = text.trim().slice(0, LONGEST_SEARCH);
			setQuery((now) => (now.text === next ? now : { ...now, text: next }));
		}, REST_MS);
		return () => clearTimeout(rest);
	}, [text]);

	// The search shown: an answer to one before it comes too late.
	const latest = useRef(query);
	const load = async (page: number) => {
		if (plain === undefined) return;
		const answer = await overlap((ctx) => plain.search({ ...query, page }, ctx));
		if (latest.current !== query) return;
		if (answer.kind !== "done" || answer.value.kind === "away") {
			setAway(true);
			return;
		}
		const { total, extensions } = answer.value;
		setAway(false);
		setShown((before) => {
			const first = page === 1 ? [] : (before?.extensions ?? []);
			// The order moves on while someone reads: one can come again on the next page.
			const known = new Set(first.map(({ id }) => id));
			return { extensions: [...first, ...extensions.filter(({ id }) => !known.has(id))], total, pages: page };
		});
	};
	const search = useRef(load);
	useEffect(() => {
		search.current = load;
	});
	useEffect(() => {
		latest.current = query;
		if (plain !== undefined) void search.current(1);
	}, [plain, query]);

	const { busy, read, add } = useInstall();
	const [installs, setInstalls] = useState<Readonly<Record<string, Install>>>({});
	const install = async (place: string) => {
		const set = (state: Install) =>
			setInstalls((before) => {
				// A theme of the same name took the place of one added before.
				const others = Object.entries(before).filter(
					([, other]) => state.kind !== "added" || other.kind !== "added" || other.theme.id !== state.theme.id,
				);
				return { ...Object.fromEntries(others), [place]: state };
			});
		set({ kind: "installing" });
		const found = await read(`${SITE}/e/${place}`);
		if (found.kind === "failed") return set(found);
		if (found.themes.length > 1) return onFound(found);
		const saved = await add(found.themes);
		if (saved.kind === "failed") return set(saved);
		const [theme] = saved.themes;
		if (theme !== undefined) set({ kind: "added", theme });
	};

	const sorts = SORTS.map((sort) => ({ value: sort, label: t(sort) }));
	return (
		<div className={styles.browser}>
			<div className={styles.head}>
				<Button hierarchy="tertiary" iconStart={<ArrowBackIcon />} onClick={onBack}>
					{t("back")}
				</Button>
				<Text>
					{t("from")}{" "}
					<Link href={SITE} rel="noopener noreferrer" target="_blank">
						vscodethemes.com
					</Link>
				</Text>
			</div>
			<div className={styles.filters}>
				<div className={styles.search}>
					<SearchField autoFocus={false} onChange={setText} placeholder={t("search")} value={text} />
				</div>
				<SegmentedControl.Root<Tone>
					aria-label={t("tone")}
					onValueChange={([tone]) => {
						if (tone !== undefined) setQuery((now) => ({ ...now, tone }));
					}}
					value={[query.tone]}
				>
					{TONES.map((tone) => (
						<SegmentedControl.Item key={tone} value={tone}>
							{t(TONE_LABELS[tone])}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
				<div className={styles.sort}>
					<Dropdown.Root<Sort>
						items={sorts}
						onValueChange={(sort) => {
							if (sort !== null) setQuery((now) => ({ ...now, sort }));
						}}
						value={query.sort}
					>
						<Dropdown.Trigger aria-label={t("sort")}>
							<Dropdown.Value />
							<Dropdown.Icon />
						</Dropdown.Trigger>
						<Dropdown.Portal>
							<Dropdown.Positioner>
								<Dropdown.Popup>
									<Dropdown.List>
										{sorts.map(({ value, label }) => (
											<Dropdown.Item key={value} value={value}>
												<Dropdown.ItemText>{label}</Dropdown.ItemText>
												<Dropdown.ItemIndicator />
											</Dropdown.Item>
										))}
									</Dropdown.List>
								</Dropdown.Popup>
							</Dropdown.Positioner>
						</Dropdown.Portal>
					</Dropdown.Root>
				</div>
			</div>
			<ErrorLine text={away || hold.kind === "failed" || hold.kind === "unavailable" ? t("siteAway") : undefined} />
			{shown === undefined ? (
				away ? (
					<Button hierarchy="secondary" onClick={() => void load(1)} pending={pending}>
						{t("again")}
					</Button>
				) : (
					<Text>{t("searching")}</Text>
				)
			) : shown.extensions.length === 0 ? (
				<Text>{t("nothing")}</Text>
			) : (
				<ul aria-busy={pending} className={styles.cards}>
					{shown.extensions.map((extension) => (
						<Card
							busy={busy}
							extension={extension}
							installs={installs}
							key={extension.id}
							onInstall={(place) => void install(place)}
						/>
					))}
				</ul>
			)}
			{shown === undefined || shown.pages * PAGE >= shown.total ? null : (
				<Button hierarchy="secondary" onClick={() => void load(shown.pages + 1)} pending={pending}>
					{t("more")}
				</Button>
			)}
		</div>
	);
}

const TONE_LABELS = { any: "toneAny", dark: "toneDark", light: "toneLight" } as const;

type CardProps = {
	readonly extension: SiteExtension;
	readonly installs: Readonly<Record<string, Install>>;
	readonly busy: boolean;
	readonly onInstall: (place: string) => void;
};

function Card({ extension, installs, busy, onInstall }: CardProps) {
	const { t } = useMessages(messages);
	const { id, themes } = extension;
	const [slug, setSlug] = useState<string>();
	const theme = themes.find((each) => each.slug === slug) ?? themes[0];
	if (theme === undefined) return null;
	const place = `${id}/${theme.slug}`;
	const install = installs[place];
	const page = `${SITE}/e/${place}`;
	return (
		<li className={styles.card} data-theme-card={id}>
			<Picture key={theme.picture} theme={theme} />
			<div className={styles.about}>
				<Link className={styles.name} href={page} rel="noopener noreferrer" target="_blank" variant="inherit">
					{theme.name}
				</Link>
				<span className={styles.by}>{t("by", extension.name, extension.publisher)}</span>
			</div>
			{themes.length < 2 ? null : (
				<div className={styles.swatches}>
					{themes.map((each) => (
						<button
							aria-label={each.name}
							aria-pressed={each === theme}
							className={styles.swatch}
							key={each.slug}
							onClick={() => setSlug(each.slug)}
							style={{ backgroundColor: each.background }}
							title={each.name}
							type="button"
						/>
					))}
					{extension.total > themes.length ? (
						<span className={styles.by}>{t("others", extension.total - themes.length)}</span>
					) : null}
				</div>
			)}
			<div className={styles.act}>
				{install?.kind === "added" ? (
					<UseNow theme={install.theme} />
				) : (
					<Button
						aria-label={t("installNamed", theme.name)}
						disabled={busy && install?.kind !== "installing"}
						hierarchy="secondary"
						onClick={() => onInstall(place)}
						pending={install?.kind === "installing"}
					>
						{t(install?.kind === "installing" ? "installing" : "install")}
					</Button>
				)}
				{install?.kind === "added" ? <span className={styles.by}>{t("installed")}</span> : null}
			</div>
			<ErrorLine text={install?.kind === "failed" ? install.why : undefined} />
		</li>
	);
}

/** A theme's picture, asked for once it is on the screen. Its colour stands there until it comes, or if it never does. */
function Picture({ theme }: { readonly theme: SiteTheme }) {
	const hold = useHeld(ThemeSite, {}, NO_READ);
	const site = hold.kind === "ready" ? hold.held : undefined;
	const plain = site?.plain;
	const { overlap } = useAction(site);
	const frame = useRef<HTMLDivElement>(null);
	const [source, setSource] = useState<string>();
	const { picture } = theme;
	useEffect(() => {
		const element = frame.current;
		if (element === null || plain === undefined) return;
		const seen = new IntersectionObserver((entries) => {
			if (!entries.some((entry) => entry.isIntersecting)) return;
			seen.disconnect();
			void overlap((ctx) => plain.picture({ picture }, ctx)).then((answer) => {
				// Only ever an image: a page would run what an SVG holds.
				if (answer.kind === "done" && answer.value !== "")
					setSource(`data:image/svg+xml,${encodeURIComponent(answer.value)}`);
			});
		});
		seen.observe(element);
		return () => seen.disconnect();
	}, [plain, overlap, picture]);
	return (
		<div className={styles.picture} ref={frame} style={{ backgroundColor: theme.background }}>
			{source === undefined ? null : <img alt="" src={source} />}
		</div>
	);
}

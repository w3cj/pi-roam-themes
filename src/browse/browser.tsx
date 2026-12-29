// Browse themes: vscodethemes.com's themes as cards, one for each extension. Everything about an extension happens at
// its card (`card.tsx`), so the place among the others is never lost.

import { Button, Link, Text } from "@earendil-works/elanor-react";
import { ArrowBackIcon, ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { shownMode } from "../apply/sheet.ts";
import { useInstall } from "../install/use-install.ts";
import { messages } from "../messages.ts";
import { ThemeCard } from "./card.tsx";
import { PAGE, type SiteExtension } from "./contract.ts";
import { Filters, type Query } from "./filters.tsx";
import { SITE, useSite } from "./use-site.ts";
import styles from "./browser.module.css";

type Shown = { readonly extensions: readonly SiteExtension[]; readonly total: number; readonly pages: number };

export function ThemeBrowser({ onBack }: { readonly onBack: () => void }) {
	const { t } = useMessages(messages);
	const { site, gone, overlap, pending } = useSite();
	const installer = useInstall();
	const [query, setQuery] = useState<Query>(() => ({ text: "", sort: "installs", tone: shownMode() }));
	const [shown, setShown] = useState<Shown>();
	const [away, setAway] = useState(false);

	// The search shown: an answer to one before it comes too late.
	const latest = useRef(query);
	const load = async (page: number) => {
		if (site === undefined) return;
		const answer = await overlap((ctx) => site.search({ ...query, page }, ctx));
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
			const listed = new Set(first.map(({ id }) => id));
			return { extensions: [...first, ...extensions.filter(({ id }) => !listed.has(id))], total, pages: page };
		});
	};
	const search = useRef(load);
	useEffect(() => {
		search.current = load;
	});
	useEffect(() => {
		latest.current = query;
		if (site !== undefined) void search.current(1);
	}, [site, query]);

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
			<Filters onQuery={setQuery} query={query} />
			<ErrorLine text={away || gone ? t("siteAway") : undefined} />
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
						<ThemeCard extension={extension} installer={installer} key={extension.id} />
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

// An extension's card: a theme's picture, circles for its first few, and Install. An extension of one theme is added at
// once; one of several opens the list of them (`theme-list.tsx`). The card shows one of its themes at a time, whichever
// a circle or the list last pointed at.

import { Button, Link } from "@earendil-works/elanor-react";
import { ErrorLine, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useRef, useState } from "react";
import type { FoundTheme } from "../install/install.ts";
import type { Found, Installer } from "../install/use-install.ts";
import { sameTheme } from "../library/library.ts";
import { messages } from "../messages.ts";
import { ThemeButton } from "../settings/theme-button.tsx";
import { Chooser, useChooser } from "./chooser.tsx";
import type { SiteExtension, SiteTheme } from "./contract.ts";
import { matchVariants } from "./match.ts";
import { Picture } from "./picture.tsx";
import { ThemeList } from "./theme-list.tsx";
import { SITE, useSite } from "./use-site.ts";
import styles from "./card.module.css";

type CardProps = { readonly extension: SiteExtension; readonly installer: Installer };

/** The theme shown, as it was pointed at: one of the site's by a circle, or one found by the list. */
type Pointed = { readonly slug?: string; readonly theme?: FoundTheme };

const NONE: readonly FoundTheme[] = [];

export function ThemeCard({ extension, installer }: CardProps) {
	const { t } = useMessages(messages);
	const { id, total, themes: few } = extension;
	const { site, overlap } = useSite();
	const { library, busy, read, add } = installer;
	const card = useRef<HTMLLIElement>(null);
	const chooser = useChooser();
	const [all, setAll] = useState<readonly SiteTheme[]>();
	const [found, setFound] = useState<Found>();
	const [working, setWorking] = useState(false);
	const [why, setWhy] = useState<string>();
	const [pointed, setPointed] = useState<Pointed>({});

	const variants = all ?? few;
	const matched = useMemo(() => matchVariants(found?.themes ?? NONE, variants, total), [found, variants, total]);
	const variant =
		pointed.theme === undefined
			? (variants.find(({ slug }) => slug === pointed.slug) ?? few[0])
			: matched.get(pointed.theme);
	const theme = pointed.theme ?? found?.themes.find((each) => matched.get(each)?.slug === variant?.slug);
	const name = theme?.name ?? variant?.name ?? extension.name;
	const added = library.find((entry) => sameTheme(entry, theme ?? { name, from: id }));

	const several = total > 1 || (found?.themes.length ?? 0) > 1;
	const during = async (work: () => Promise<unknown>) => {
		setWorking(true);
		setWhy(undefined);
		await work();
		setWorking(false);
	};
	const load = async () => {
		const [first] = few;
		// The search gave the first few only. The list doesn't wait for the rest: it draws samples until they come.
		if (total > few.length && first !== undefined && site !== undefined)
			void overlap((ctx) => site.variants({ id, slug: first.slug }, ctx)).then((answer) => {
				if (answer.kind === "done" && answer.value.kind === "found") setAll(answer.value.themes);
			});
		const answer = await read(`${SITE}/e/${id}`);
		if (answer.kind === "failed") setWhy(answer.why);
		else setFound(answer);
		return answer;
	};
	const list = () => {
		// The popover's trigger opens it, and closes it again.
		if (chooser.inSheet) chooser.open();
		if (found === undefined && !working) void during(load);
	};
	const addOnly = () =>
		during(async () => {
			const answer = await load();
			if (answer.kind === "failed") return;
			// File icons alone, which the site knows nothing of.
			if (answer.themes.length === 0) return setWhy(t("noThemes"));
			// More than the site said.
			if (answer.themes.length > 1) return chooser.open();
			const saved = await add(answer.themes);
			if (saved.kind === "failed") setWhy(saved.why);
		});

	return (
		<li className={styles.card} data-theme-card={id} ref={card}>
			<Picture theme={theme} variant={variant} />
			<div className={styles.about}>
				<Link
					className={styles.name}
					href={variant === undefined ? `${SITE}/e/${id}` : `${SITE}/e/${id}/${variant.slug}`}
					rel="noopener noreferrer"
					target="_blank"
					variant="inherit"
				>
					{name}
				</Link>
				<span className={styles.by}>{t("by", extension.name, extension.publisher)}</span>
			</div>
			{few.length < 2 ? null : (
				<div className={styles.swatches}>
					{few.map((each) => (
						<button
							aria-label={each.name}
							aria-pressed={each.slug === variant?.slug}
							className={styles.swatch}
							key={each.slug}
							onClick={() => setPointed({ slug: each.slug })}
							style={{ backgroundColor: each.background }}
							title={each.name}
							type="button"
						/>
					))}
					{total > few.length ? <span className={styles.by}>{t("others", total - few.length)}</span> : null}
				</div>
			)}
			<div className={styles.act}>
				<Chooser
					anchor={card}
					chooser={chooser}
					several={several}
					title={t("themesIn", extension.name)}
					trigger={
						several ? (
							<Button
								aria-label={t("installNamed", extension.name)}
								disabled={busy && !working && !chooser.isOpen}
								hierarchy="secondary"
								onClick={({ currentTarget }) => {
									// Safari doesn't focus a button pressed: closing the list goes back to what had the focus.
									currentTarget.focus();
									list();
								}}
							>
								{t("install")}
							</Button>
						) : (
							<ThemeButton
								add={{
									label: t(working ? "installing" : "install"),
									name: t("installNamed", name),
									onAdd: () => void addOnly(),
									pending: working,
									disabled: busy,
								}}
								theme={added}
							/>
						)
					}
				>
					<ThemeList
						found={found}
						installer={installer}
						matched={matched}
						onAgain={() => void during(load)}
						preview={chooser.inSheet}
						onPoint={(next) => setPointed({ theme: next })}
						shown={theme}
						why={why}
					/>
				</Chooser>
				{/* The list has the same button, for each. */}
				{several && added !== undefined && !chooser.isOpen ? <ThemeButton theme={added} /> : null}
				{added === undefined || several ? null : <span className={styles.by}>{t("installed")}</span>}
			</div>
			<ErrorLine text={several ? undefined : why} />
		</li>
	);
}

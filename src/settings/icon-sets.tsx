// Your settings' File icons and Interface icons, which work alike: the set picked, the sets a person has, and popular ones to install. Beside it, the rows of
// the sets a pasted link leads to.

import { Button, Text } from "@earendil-works/elanor-react";
import { ErrorLine, RowHeading, RowList, useAction, useMessages, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { PreferenceChoice, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useCallback, useEffect, useState } from "react";
import { ICON_KINDS, type IconKind, type IconSet, type Popular, setOf } from "../icons/contract.ts";
import { PICKED, useIconSets } from "../icons/use-icon-sets.ts";
import type { IconOffer } from "../install/contract.ts";
import { CODICON_SET } from "../interface-icons/contract.ts";
import { messages } from "../messages.ts";
import buttonStyles from "./theme-button.module.css";
import styles from "./themes-section.module.css";

/** How the two parts differ. */
const PARTS = {
	file: { title: "fileIcons", hint: "fileIconsHint", own: [] },
	interface: { title: "interfaceIcons", hint: "interfaceIconsHint", own: [CODICON_SET] },
} as const;

type Kind = { readonly kind: IconKind };

export function IconsPart({ kind }: Kind) {
	const { t } = useMessages(messages);
	const { sets, picked, setPicked, busy, remove } = useIconSets(kind);
	const { title, hint, own } = PARTS[kind];
	const choices = [
		{ value: "", label: t("noTheme") },
		// Those the plugin has with it.
		...own.map((set) => ({ value: set, label: t(set) })),
		...sets.map(({ set, name }) => ({ value: set, label: name })),
	];
	const [problem, setProblem] = useState<string>();
	return (
		<section className={styles.group} data-icons-part={kind}>
			<RowHeading>{t(title)}</RowHeading>
			<RowList>
				<PreferenceChoice
					data={{ "data-preference-choice": PICKED[kind].name }}
					description={t(hint)}
					label={t("iconSet")}
					onPick={setPicked}
					options={choices}
					value={choices.some(({ value }) => value === picked) ? picked : ""}
				/>
				{sets.map(({ set, name, from }) => (
					<ValueRow
						control={
							<Button
								aria-label={t("removeNamed", name)}
								disabled={busy}
								hierarchy="tertiary"
								onClick={() => void remove(set).then(setProblem)}
							>
								{t("remove")}
							</Button>
						}
						description={from}
						key={set}
						label={name}
					/>
				))}
			</RowList>
			<ErrorLine text={problem} />
			<PopularSets kind={kind} />
		</section>
	);
}

function PopularSets({ kind }: Kind) {
	const { t } = useMessages(messages);
	const { calls } = useIconSets(kind);
	const { overlap, pending } = useAction();
	/** None: the Marketplace can't be reached. */
	const [popular, setPopular] = useState<readonly Popular[]>();
	const load = useCallback(() => {
		if (calls === undefined) return;
		void overlap((ctx) => calls.popular({ kind }, ctx)).then((answer) =>
			setPopular(answer.kind === "done" ? answer.value.sets : []),
		);
	}, [calls, overlap, kind]);
	useEffect(load, [load]);
	if (popular === undefined) return <Text>{t("fileIconsLoading")}</Text>;
	if (popular.length === 0)
		return (
			<div className={styles.acts}>
				<Text>{t("fileIconsAway")}</Text>
				<Button hierarchy="secondary" onClick={load} pending={pending}>
					{t("again")}
				</Button>
			</div>
		);
	return (
		<>
			<Text>{t("fileIconsMore")}</Text>
			<RowList>
				{popular.map(({ id, name, publisher, installs }) => (
					<SetRow
						description={`${publisher} · ${t("installCount", COUNT.format(installs))}`}
						extension={id}
						key={id}
						kind={kind}
						name={name}
					/>
				))}
			</RowList>
		</>
	);
}

const COUNT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** The sets a link leads to, each kind for itself. `titled`: there are color themes above them. */
export function IconOffers({ offers, titled }: { readonly offers: readonly IconOffer[]; readonly titled: boolean }) {
	const { t } = useMessages(messages);
	const kinds = ICON_KINDS.filter((kind) => offers.some((offer) => offer.kind === kind));
	return kinds.map((kind) => (
		<section className={styles.group} data-icon-offers={kind} key={kind}>
			{titled || kinds.length > 1 ? <RowHeading>{t(PARTS[kind].title)}</RowHeading> : null}
			<RowList>
				{offers
					.filter((offer) => offer.kind === kind)
					.map(({ extension, theme, name }) => (
						<SetRow
							description={extension}
							extension={extension}
							key={setOf(kind, extension, theme)}
							kind={kind}
							name={name}
							theme={theme}
						/>
					))}
			</RowList>
		</section>
	));
}

type SetRowProps = Kind & {
	readonly name: string;
	readonly description: string;
	readonly extension: string;
	/** One of the extension's sets; none: all of them. */
	readonly theme?: string;
};

function SetRow({ kind, name, description, extension, theme }: SetRowProps) {
	const { sets, picked, busy, add } = useIconSets(kind);
	const [problem, setProblem] = useState<string>();
	const own = sets.filter(({ set }) =>
		theme === undefined ? set.startsWith(setOf(kind, extension)) : set === setOf(kind, extension, theme),
	);
	return (
		<ValueRow
			control={
				<SetButton
					busy={busy}
					kind={kind}
					name={name}
					onAdd={() => {
						setProblem(undefined);
						void add(extension, theme).then(setProblem);
					}}
					own={own}
					picked={picked}
				/>
			}
			data={{ "data-icon-set": extension }}
			description={problem === undefined ? description : <ErrorLine text={problem} />}
			label={name}
		/>
	);
}

type SetButtonProps = Kind & {
	/** The sets it stands for that the person has. */
	readonly own: readonly IconSet[];
	readonly name: string;
	readonly picked: string;
	readonly busy: boolean;
	readonly onAdd: () => void;
};

/** It installs and puts to use, or only that, then says so: one button all along, so the focus stays on it. */
function SetButton({ kind, own, name, picked, busy, onAdd }: SetButtonProps) {
	const { t } = useMessages(messages);
	const [, setPicked] = usePreference(PICKED[kind]);
	const picking = useAction();
	const [first] = own;
	const inUse = own.some(({ set }) => set === picked);
	// Which of several isn't this button's to say.
	const done = inUse || own.length > 1;
	const label = t(
		inUse ? "inUse" : busy ? "installing" : own.length > 1 ? "installed" : first === undefined ? "install" : "useNow",
	);
	return (
		<Button
			aria-label={`${label}: ${name}`}
			className={done ? buttonStyles.inUse : undefined}
			disabled={done}
			focusableWhenDisabled
			hierarchy={done ? "tertiary" : first === undefined ? "secondary" : "primary"}
			onClick={() => (first === undefined ? onAdd() : void picking.run((ctx) => setPicked(first.set, ctx)))}
			pending={busy || picking.pending}
		>
			{label}
		</Button>
	);
}

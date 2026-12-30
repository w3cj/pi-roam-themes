// Your settings' File icons: the set picked, the sets a person has, and popular ones to install. Beside it, the rows of
// the sets a pasted link leads to.

import { Button, Text } from "@earendil-works/elanor-react";
import { ErrorLine, RowHeading, RowList, useAction, useMessages, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { PreferenceChoice, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useCallback, useEffect, useState } from "react";
import { type IconSet, PickedIcons, type Popular } from "../icons/contract.ts";
import { setOf, useIconSets } from "../icons/use-icon-sets.ts";
import type { IconOffer } from "../install/contract.ts";
import { messages } from "../messages.ts";
import buttonStyles from "./theme-button.module.css";
import styles from "./themes-section.module.css";

export function FileIcons() {
	const { t } = useMessages(messages);
	const { sets, picked, setPicked, busy, remove } = useIconSets();
	const [problem, setProblem] = useState<string>();
	return (
		<section className={styles.group} data-file-icons="">
			<RowHeading>{t("fileIcons")}</RowHeading>
			<RowList>
				<PreferenceChoice
					data={{ "data-preference-choice": PickedIcons.name }}
					description={t("fileIconsHint")}
					label={t("iconSet")}
					onPick={setPicked}
					options={[
						{ value: "", label: t("noTheme") },
						...sets.map(({ set, name }) => ({ value: set, label: name })),
					]}
					value={sets.some(({ set }) => set === picked) ? picked : ""}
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
			<PopularSets />
		</section>
	);
}

function PopularSets() {
	const { t } = useMessages(messages);
	const { calls } = useIconSets();
	const { overlap, pending } = useAction();
	/** None: the Marketplace can't be reached. */
	const [popular, setPopular] = useState<readonly Popular[]>();
	const load = useCallback(() => {
		if (calls === undefined) return;
		void overlap((ctx) => calls.popular({}, ctx)).then((answer) =>
			setPopular(answer.kind === "done" ? answer.value.sets : []),
		);
	}, [calls, overlap]);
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
						name={name}
					/>
				))}
			</RowList>
		</>
	);
}

const COUNT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** The sets a link leads to. `titled`: there are color themes above them. */
export function IconOffers({ offers, titled }: { readonly offers: readonly IconOffer[]; readonly titled: boolean }) {
	const { t } = useMessages(messages);
	if (offers.length === 0) return null;
	return (
		<section className={styles.group} data-icon-offers="">
			{titled ? <RowHeading>{t("fileIcons")}</RowHeading> : null}
			<RowList>
				{offers.map(({ extension, theme, name }) => (
					<SetRow
						description={extension}
						extension={extension}
						key={setOf({ extension, theme })}
						name={name}
						theme={theme}
					/>
				))}
			</RowList>
		</section>
	);
}

type SetRowProps = {
	readonly name: string;
	readonly description: string;
	readonly extension: string;
	/** One of the extension's sets; none: all of them. */
	readonly theme?: string;
};

function SetRow({ name, description, extension, theme }: SetRowProps) {
	const { sets, picked, busy, add } = useIconSets();
	const [problem, setProblem] = useState<string>();
	const own = sets.filter(({ set }) =>
		theme === undefined ? set.startsWith(`${extension.toLowerCase()}/`) : set === setOf({ extension, theme }),
	);
	return (
		<ValueRow
			control={
				<SetButton
					busy={busy}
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

type SetButtonProps = {
	/** The sets it stands for that the person has. */
	readonly own: readonly IconSet[];
	readonly name: string;
	readonly picked: string;
	readonly busy: boolean;
	readonly onAdd: () => void;
};

/** It installs, then puts to use, then says so: one button all along, so the focus stays on it. */
function SetButton({ own, name, picked, busy, onAdd }: SetButtonProps) {
	const { t } = useMessages(messages);
	const [, setPicked] = usePreference(PickedIcons);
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

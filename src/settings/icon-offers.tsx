// Icon sets that can be installed, as rows: the popular ones (`icons-page.tsx`), and those a pasted link leads to.

import { Button } from "@earendil-works/elanor-react";
import { ErrorLine, RowHeading, RowList, useAction, useMessages, ValueRow } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useState } from "react";
import { ICON_KINDS, type IconKind, type IconSet, setOf } from "../icons/contract.ts";
import { PICKED, useIconSets } from "../icons/use-icon-sets.ts";
import type { IconOffer } from "../install/contract.ts";
import { messages } from "../messages.ts";
import buttonStyles from "./theme-button.module.css";
import styles from "./themes-section.module.css";

const TITLES = { file: "fileIcons", interface: "interfaceIcons" } as const;

type Kind = { readonly kind: IconKind };

/** The sets a link leads to, each kind for itself. `titled`: there are color themes above them. */
export function IconOffers({ offers, titled }: { readonly offers: readonly IconOffer[]; readonly titled: boolean }) {
	const { t } = useMessages(messages);
	const kinds = ICON_KINDS.filter((kind) => offers.some((offer) => offer.kind === kind));
	return kinds.map((kind) => (
		<section className={styles.group} data-icon-offers={kind} key={kind}>
			{titled || kinds.length > 1 ? <RowHeading>{t(TITLES[kind])}</RowHeading> : null}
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

export function SetRow({ kind, name, description, extension, theme }: SetRowProps) {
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

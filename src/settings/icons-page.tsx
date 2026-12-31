// The page of the file icons, or of the interface's: the sets the person has, one in use, and popular ones to install.

import { Button, Text } from "@earendil-works/elanor-react";
import { DeleteIcon, ErrorLine, RowHeading, RowList, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useState } from "react";
import type { IconKind, Popular } from "../icons/contract.ts";
import { useIconSets } from "../icons/use-icon-sets.ts";
import { CODICON_SET } from "../interface-icons/contract.ts";
import { messages } from "../messages.ts";
import { type Choice, ChoiceList } from "./choice-list.tsx";
import { SetRow } from "./icon-offers.tsx";
import { PageFrame } from "./page-frame.tsx";
import { SetPreview } from "./previews.tsx";
import { PageRow } from "./start-page.tsx";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

type IconsPageProps = { readonly kind: IconKind; readonly go: Go };

export function IconsPage({ kind, go }: IconsPageProps) {
	const { t } = useMessages(messages);
	const { sets, picked, setPicked, remove } = useIconSets(kind);
	const picking = useAction();
	const [problem, setProblem] = useState<string>();
	const title = t(kind === "file" ? "fileIcons" : "interfaceIcons");
	const choices: Choice[] = [
		{ value: "", name: t("noTheme") },
		// The plugin has these with it.
		...(kind === "interface"
			? [
					{
						value: CODICON_SET,
						name: t("codicons"),
						preview: <SetPreview kind={kind} most={5} rev={CODICON_SET} />,
					},
				]
			: []),
		...sets.map(({ set, name, rev }) => ({
			value: set,
			name,
			preview: <SetPreview kind={kind} most={5} rev={rev} />,
			acts: [{ label: t("remove"), icon: <DeleteIcon />, onChoose: () => remove(set).then(setProblem) }],
		})),
	];
	return (
		<PageFrame go={go} title={title}>
			<section data-icons-part={kind}>
				<RowHeading>{t("installed")}</RowHeading>
				<ChoiceList
					choices={choices}
					label={title}
					onPick={(set) => void picking.run((ctx) => setPicked(set, ctx))}
					value={choices.some(({ value }) => value === picked) ? picked : ""}
				/>
				<ErrorLine text={problem ?? picking.error} />
				<RowHeading>{t("findMore")}</RowHeading>
				<PopularSets kind={kind} />
			</section>
			{/* The Marketplace has more than the popular ones. */}
			<RowList>
				<PageRow go={go} label={t("addIcons")} view="add-icons" />
			</RowList>
		</PageFrame>
	);
}

function PopularSets({ kind }: { readonly kind: IconKind }) {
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
	if (popular === undefined) return <Text className={styles.note}>{t("iconsLoading")}</Text>;
	if (popular.length === 0)
		return (
			<div className={`${styles.acts} ${styles.note}`}>
				<Text>{t("iconsAway")}</Text>
				<Button hierarchy="secondary" onClick={load} pending={pending}>
					{t("again")}
				</Button>
			</div>
		);
	return (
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
	);
}

const COUNT = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

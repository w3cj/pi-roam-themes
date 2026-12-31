// What a person has of a kind, one of it in use: a press on another puts that to use at once, as do the arrow keys. Each
// can have a "⋯" with what else can be done with it.

import { Button, IconButton } from "@earendil-works/elanor-react";
import {
	CheckIcon,
	ConfirmSheet,
	Menu,
	MoreHorizIcon,
	useMessages,
	usePopup,
	useSheet,
} from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useId, useRef, useState } from "react";
import { messages } from "../messages.ts";
import styles from "./choice-list.module.css";

export type Choice = {
	readonly value: string;
	readonly name: string;
	readonly preview?: ReactNode;
	readonly acts?: readonly Act[];
};

type Act = {
	readonly label: string;
	readonly icon: ReactNode;
	readonly onChoose: () => Promise<unknown>;
	/** What is asked first, for what can't be undone. */
	readonly ask?: { readonly title: string; readonly text: string };
};

const ASK = "ask-first";

type ChoiceListProps = {
	/** What the choices are of. */
	readonly label: string;
	readonly choices: readonly Choice[];
	readonly value: string;
	readonly onPick: (value: string) => void;
};

/** More than these are shown when they are asked for: what comes below stays in reach. */
const MOST_SHOWN = 8;
/** How many of a longer list show. */
const FEW = 6;

export function ChoiceList({ label, choices, value, onPick }: ChoiceListProps) {
	const { t } = useMessages(messages);
	const group = useId();
	const root = useRef<HTMLDivElement>(null);
	const [all, setAll] = useState(false);
	const long = !all && choices.length > MOST_SHOWN;
	const shown = long ? choices.filter((choice, index) => index < FEW || choice.value === value) : choices;
	/** The row goes with what was done, and the focus with it: to the one in use. */
	const after = () => root.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
	const sheet = useSheet();
	const [asked, setAsked] = useState<Act>();
	const did = useRef(false);
	const choose = (act: Act) => {
		if (act.ask === undefined) return void act.onChoose().then(after);
		did.current = false;
		setAsked(act);
		sheet.open(ASK);
	};
	return (
		<div data-choices="" ref={root}>
			<div aria-label={label} className={styles.list} role="radiogroup">
				{shown.map(({ value: own, name, preview, acts = [] }) => (
					<div className={styles.row} data-choice={name} data-current={own === value ? "" : undefined} key={own}>
						<label className={styles.choice}>
							<input
								checked={own === value}
								className={styles.radio}
								name={group}
								onChange={() => onPick(own)}
								type="radio"
								value={own}
							/>
							<span aria-hidden="true" className={styles.check}>
								{own === value ? <CheckIcon /> : null}
							</span>
							{preview}
							<span className={styles.name}>{name}</span>
						</label>
						{acts.length === 0 ? null : <Acts acts={acts} name={name} onChoose={choose} />}
					</div>
				))}
			</div>
			{long ? (
				<Button
					className={styles.all}
					hierarchy="tertiary"
					onClick={() => {
						setAll(true);
						after();
					}}
				>
					{t("showAll", choices.length)}
				</Button>
			) : null}
			{asked?.ask !== undefined && sheet.isOpen(ASK) ? (
				<ConfirmSheet
					act={asked.label}
					onClose={() => {
						sheet.close();
						// The sheet gives the focus back first.
						if (did.current) setTimeout(after, 0);
					}}
					onConfirm={async () => {
						await asked.onChoose();
						did.current = true;
					}}
					text={asked.ask.text}
					title={asked.ask.title}
				/>
			) : null}
		</div>
	);
}

type ActsProps = { readonly acts: readonly Act[]; readonly name: string; readonly onChoose: (act: Act) => void };

function Acts({ acts, name, onChoose }: ActsProps) {
	const { t } = useMessages(messages);
	const popup = usePopup();
	return (
		<Menu.Root popup={popup}>
			<Menu.Trigger
				render={<IconButton aria-label={t("actions", name)} className={styles.more} hierarchy="tertiary" />}
			>
				<MoreHorizIcon />
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup>
						{acts.map((act) => (
							<Menu.Item className={styles.act} icon={act.icon} key={act.label} onClick={() => onChoose(act)}>
								{act.label}
							</Menu.Item>
						))}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

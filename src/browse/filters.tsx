// What to look for: the words, dark or light, and the order.

import { Dropdown, SegmentedControl } from "@earendil-works/elanor-react";
import { SearchField, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import { messages } from "../messages.ts";
import { LONGEST_SEARCH, type Search, type Sort, SORTS, type Tone, TONES } from "./contract.ts";
import styles from "./browser.module.css";

export type Query = Omit<Search, "page">;

/** How long the typing rests before it is searched for. */
const REST_MS = 400;

const TONE_LABELS = { any: "toneAny", dark: "toneDark", light: "toneLight" } as const;

type FiltersProps = { readonly query: Query; readonly onQuery: (change: (now: Query) => Query) => void };

export function Filters({ query, onQuery }: FiltersProps) {
	const { t } = useMessages(messages);
	const [text, setText] = useState(query.text);
	useEffect(() => {
		const rest = setTimeout(() => {
			const next = text.trim().slice(0, LONGEST_SEARCH);
			onQuery((now) => (now.text === next ? now : { ...now, text: next }));
		}, REST_MS);
		return () => clearTimeout(rest);
	}, [text, onQuery]);
	const sorts = SORTS.map((sort) => ({ value: sort, label: t(sort) }));
	return (
		<div className={styles.filters}>
			<div className={styles.search}>
				<SearchField autoFocus={false} onChange={setText} placeholder={t("search")} value={text} />
			</div>
			<SegmentedControl.Root<Tone>
				aria-label={t("tone")}
				onValueChange={([tone]) => {
					if (tone !== undefined) onQuery((now) => ({ ...now, tone }));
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
						if (sort !== null) onQuery((now) => ({ ...now, sort }));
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
	);
}

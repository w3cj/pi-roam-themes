// The frame of a card's list: a popover beside the card, which stays in sight, or a sheet on a phone.

import { Popover, useNarrowViewport, usePopup, useSheet } from "@earendil-works/pi-roam/v1/web";
import { type ReactElement, type ReactNode, type RefObject, useRef } from "react";
import { ListSheet } from "./list-sheet.tsx";
import styles from "./chooser.module.css";

const SHEET = "choose";

export function useChooser() {
	const narrow = useNarrowViewport();
	const sheet = useSheet();
	const popup = usePopup();
	// One open as a sheet stays one when the page widens.
	const inSheet = narrow || sheet.isOpen(SHEET);
	return {
		popup,
		sheet,
		inSheet,
		isOpen: popup.open || sheet.isOpen(SHEET),
		open: () => (inSheet ? sheet.open(SHEET) : popup.onOpenChange(true)),
	};
}

type ChooserProps = {
	readonly chooser: ReturnType<typeof useChooser>;
	/** What the popover stands beside. */
	readonly anchor: RefObject<HTMLElement | null>;
	/** Whether the trigger opens it; else only `chooser.open` does. */
	readonly several: boolean;
	readonly trigger: ReactElement;
	readonly title: string;
	readonly children: ReactNode;
};

export function Chooser({ chooser, anchor, several, trigger, title, children }: ChooserProps) {
	const { popup, sheet, inSheet } = chooser;
	const list = useRef<HTMLDivElement>(null);
	if (inSheet)
		return (
			<>
				{trigger}
				{sheet.isOpen(SHEET) ? (
					<ListSheet onClose={sheet.close} title={title}>
						{children}
					</ListSheet>
				) : null}
			</>
		);
	return (
		<Popover.Root popup={popup}>
			{several ? <Popover.Trigger render={trigger} /> : trigger}
			<Popover.Portal>
				<Popover.Positioner align="start" anchor={anchor} side="inline-end" sideOffset={8}>
					<Popover.Popup
						aria-label={title}
						className={styles.popup}
						initialFocus={() => list.current?.querySelector<HTMLElement>(SHOWN) ?? true}
						ref={list}
					>
						{children}
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

/** The list's row of the theme shown. */
const SHOWN = `[data-theme-show][aria-pressed="true"]`;

// The button of one theme, through its whole way: it adds the theme, then puts it to use for the mode it is of, then
// says that it is in use. It is one button all along, never one in another's place: the focus is on it when it is
// pressed, and an element that goes takes the focus with it (Base UI's popups then move it to the popup, a frame later).

import { Button } from "@earendil-works/elanor-react";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { shownMode } from "../apply/sheet.ts";
import { Picked } from "../library/library.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";
import styles from "./theme-button.module.css";

/** How a theme that isn't in the library is added. */
type Add = {
	readonly label: string;
	/** What it adds, for who can't see what it stands beside. */
	readonly name: string;
	readonly onAdd: () => void;
	readonly pending: boolean;
	readonly disabled?: boolean;
};

type ThemeButtonProps =
	| { readonly theme: ThemeEntry; readonly add?: Add }
	/** Not in the library yet. */
	| { readonly theme: undefined; readonly add: Add };

export function ThemeButton({ theme, add }: ThemeButtonProps) {
	const { t } = useMessages(messages);
	const mode = theme?.mode ?? "dark";
	const [picked, pick] = usePreference(Picked[mode]);
	const picking = useAction();
	if (theme === undefined)
		return (
			<Button
				aria-label={add.name}
				disabled={add.disabled}
				focusableWhenDisabled
				hierarchy="secondary"
				onClick={add.onAdd}
				pending={add.pending}
			>
				{add.label}
			</Button>
		);
	const inUse = picked === theme.id;
	const now = shownMode() === mode;
	const label = inUse
		? t(now ? "inUse" : mode === "dark" ? "inUseDark" : "inUseLight")
		: t(now ? "useNow" : mode === "dark" ? "useDark" : "useLight");
	return (
		<Button
			aria-label={`${label}: ${theme.name}`}
			className={inUse ? styles.inUse : undefined}
			disabled={inUse}
			focusableWhenDisabled
			hierarchy={inUse ? "tertiary" : "primary"}
			onClick={() => void picking.run((ctx) => pick(theme.id, ctx))}
			pending={picking.pending}
		>
			{label}
		</Button>
	);
}

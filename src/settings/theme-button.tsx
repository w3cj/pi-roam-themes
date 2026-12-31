// The button of one theme: it installs the theme and puts it to use for the mode it is of, or only that, then says so. It is one button all along, never one in another's place: the focus is on it when it is
// pressed, and an element that goes takes the focus with it (Base UI's popups then move it to the popup, a frame later).

import { Button } from "@earendil-works/elanor-react";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useMode } from "../apply/use-mode.ts";
import { Picked } from "../library/library.ts";
import { messages } from "../messages.ts";
import type { ThemeEntry } from "../palette.ts";
import styles from "./theme-button.module.css";

/** How a theme that isn't in the library is installed. */
type Install = {
	/** What it installs, for who can't see what it stands beside. */
	readonly name: string;
	readonly onInstall: () => void;
	readonly pending: boolean;
	readonly disabled?: boolean;
};

type ThemeButtonProps =
	| { readonly theme: ThemeEntry; readonly install?: Install }
	/** Not in the library yet. */
	| { readonly theme: undefined; readonly install: Install };

export function ThemeButton({ theme, install }: ThemeButtonProps) {
	const { t } = useMessages(messages);
	const mode = theme?.mode ?? "dark";
	const [picked, pick] = usePreference(Picked[mode]);
	const picking = useAction();
	const now = useMode() === mode;
	if (theme === undefined)
		return (
			<Button
				aria-label={t("installNamed", install.name)}
				disabled={install.disabled}
				focusableWhenDisabled
				hierarchy="secondary"
				onClick={install.onInstall}
				pending={install.pending}
			>
				{t(install.pending ? "installing" : "install")}
			</Button>
		);
	const inUse = picked === theme.id;
	const label = inUse
		? t(now ? "inUse" : mode === "dark" ? "usedInDark" : "usedInLight")
		: t(now ? "useNow" : mode === "dark" ? "useInDark" : "useInLight");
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

// The themes a link, a file or a paste led to, in a sheet: each shown before it is added, as in the browser. Its own
// screenshots are vscodethemes.com's where that knows the extension; without them, or before they come, drawn samples.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useMemo, useState } from "react";
import type { FoundTheme } from "../install/install.ts";
import type { Found, Installer } from "../install/use-install.ts";
import { messages } from "../messages.ts";
import { IconOffers } from "../settings/icon-offers.tsx";
import type { SiteTheme } from "./contract.ts";
import { ListSheet } from "./list-sheet.tsx";
import { matchVariants, themeNamed } from "./match.ts";
import { ThemeList } from "./theme-list.tsx";
import { useSite } from "./use-site.ts";

type FoundSheetProps = {
	readonly found: Found;
	/** The theme the link names, as its address writes it: the one to start at. */
	readonly named: string | undefined;
	readonly installer: Installer;
	readonly onClose: () => void;
};

const NONE: readonly SiteTheme[] = [];

export function FoundSheet({ found, named, installer, onClose }: FoundSheetProps) {
	const { t } = useMessages(messages);
	const { site, overlap } = useSite();
	const { themes, about } = found;
	const [variants, setVariants] = useState(NONE);
	const id = about?.id;
	useEffect(() => {
		if (id === undefined || site === undefined) return;
		void overlap((ctx) => site.variants({ id }, ctx)).then((answer) => {
			if (answer.kind === "done" && answer.value.kind === "found") setVariants(answer.value.themes);
		});
	}, [id, site, overlap]);
	const matched = useMemo(() => matchVariants(themes, variants, variants.length), [themes, variants]);
	const [pointed, setPointed] = useState<FoundTheme | undefined>(() => themeNamed(themes, named));
	return (
		<ListSheet
			onClose={onClose}
			title={
				themes.length === 0
					? t(found.icons.every(({ kind }) => kind === "interface") ? "interfaceIcons" : "fileIcons")
					: themes.length === 1
						? t("preview")
						: t("themesIn", about?.name ?? themes[0]?.from ?? "")
			}
		>
			{themes.length + found.failed.length === 0 ? null : (
				<ThemeList
					found={found}
					installer={installer}
					matched={matched}
					onPoint={setPointed}
					preview
					shown={pointed}
				/>
			)}
			<IconOffers offers={found.icons} titled={themes.length > 0} />
		</ListSheet>
	);
}

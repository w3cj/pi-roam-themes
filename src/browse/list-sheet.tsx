// The sheet a list of themes stands in: a dialog, or the whole screen of a phone.

import { SheetFrame } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useLayoutEffect, useState } from "react";

type ListSheetProps = { readonly title: string; readonly onClose: () => void; readonly children: ReactNode };

export function ListSheet({ title, onClose, children }: ListSheetProps) {
	// The list takes the focus as it is drawn, before the frame notes whom to give it back to: so that is done here,
	// with what had it before either was there.
	const [opener] = useState(() => document.activeElement);
	useLayoutEffect(
		() => () => {
			if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
		},
		[opener],
	);
	return (
		<SheetFrame onClose={onClose} title={title}>
			{children}
		</SheetFrame>
	);
}

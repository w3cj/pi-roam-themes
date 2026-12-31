// The mode the page is shown in, as it changes.

import { useEffect, useState } from "react";
import type { Mode } from "../palette.ts";
import { shownMode } from "./sheet.ts";

export function useMode(): Mode {
	const [mode, setMode] = useState(shownMode);
	useEffect(() => {
		const read = () => setMode(shownMode());
		const system = matchMedia("(prefers-color-scheme: light)");
		const chosen = new MutationObserver(read);
		chosen.observe(document.documentElement, { attributeFilter: ["data-color-scheme"] });
		system.addEventListener("change", read);
		read();
		return () => {
			chosen.disconnect();
			system.removeEventListener("change", read);
		};
	}, []);
	return mode;
}

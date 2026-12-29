// The page's hold of `ThemeSite`, for its calls.

import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { ThemeSite } from "./contract.ts";

/** Where people see the site themselves. */
export const SITE = "https://vscodethemes.com";

/** It holds no state: its calls are all there is to it. */
const NO_READ = [] as const;

export function useSite() {
	const hold = useHeld(ThemeSite, {}, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const { overlap, pending } = useAction(held);
	return { site: held?.plain, gone: hold.kind === "failed" || hold.kind === "unavailable", overlap, pending };
}

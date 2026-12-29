// Serves `ThemeInstall` to people.

import { allow, constant, deny, type FacetHost, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { ThemeInstall } from "./contract.ts";
import { installFrom } from "./install.ts";

/** How long one install may take in all. */
const INSTALL_MS = 60_000;

const NOT_PERSON = deny("themes: only a person adds themes");

export function serveInstall(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(
		ThemeInstall,
		() => ({
			read: ({ link }, ctx) => {
				const ends = AbortSignal.timeout(INSTALL_MS);
				const signal = ctx.abortSignal === undefined ? ends : AbortSignal.any([ends, ctx.abortSignal]);
				return installFrom((url, init) => fetch(url, init), link, signal);
			},
		}),
		{
			admit: (_params, principal) =>
				constant(principal.kind === "person" ? allow({ person: principal.person }) : NOT_PERSON),
		},
	);
}

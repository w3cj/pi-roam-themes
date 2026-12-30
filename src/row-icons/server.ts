// Serves `RowIcons` to people, over the store.

import { createHash } from "node:crypto";
import { allow, constant, contribute, deny, type FacetHost, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { PersonsRemoved } from "@earendil-works/pi-roam/v1/server";
import type { ImageType } from "../icons/pack.ts";
import { themesPlugin } from "../plugin.ts";
import { MOST_ROWS, RowIcons } from "./contract.ts";
import { RowIconStore, serveRowIconStore } from "./store.ts";

/** The most of pictures in one answer, in characters. */
const MOST_ANSWER = 1_500_000;

const NOT_PERSON = deny("themes: only a person has icons");

export function serveRowIcons(host: FacetHost<PiRoamPrincipal>): void {
	serveRowIconStore(host);
	host.serve(
		RowIcons,
		(_params, _principal, { person }, self) => {
			const store = self.get(RowIconStore, {});
			return {
				icons: self.derive(
					[self.liveQuery(store.icons.ofPerson, { person }, { first: MOST_ROWS })],
					([{ rows }]) => [...rows],
				),
				set: ({ workspace, icon }, ctx) => {
					if (icon.kind === "own") return store.remove({ person, workspace }, ctx);
					if (icon.kind !== "image") return store.put({ person, workspace, icon, pictures: [] }, ctx);
					const { type, data } = icon;
					const id = createHash("sha256").update(`${type} ${data}`).digest("base64url");
					const picture = { kind: "picture", picture: id } as const;
					return store.put({ person, workspace, icon: picture, pictures: [{ id, type, data }] }, ctx);
				},
				pictures: async ({ ids }, ctx) => {
					const found = [];
					let size = 0;
					for (const id of ids) {
						if (size > MOST_ANSWER) break;
						const [picture] = await store.picture({ id }, ctx);
						if (picture === undefined) continue;
						size += picture.data.length;
						// `set` checked the type.
						found.push({ ...picture, type: picture.type as ImageType });
					}
					return found;
				},
			};
		},
		{
			admit: (_params, principal) =>
				constant(principal.kind === "person" ? allow({ person: principal.person }) : NOT_PERSON),
		},
	);
	contribute(host, themesPlugin.id("row-icon-people"), (self) => {
		const store = self.get(RowIconStore, {});
		self.contribute(PersonsRemoved, async (persons, ctx) => {
			await store.forget({ persons: [...persons] }, ctx);
		});
	});
}

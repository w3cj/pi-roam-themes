// Each person's icons by session or project, and the pictures among them, kept once for each content. It checks no
// caller: `server.ts` admits them.

import {
	arr,
	eq,
	type FacetHost,
	int,
	json,
	method,
	obj,
	PersonId,
	type PiRoamPrincipal,
	queries,
	query,
	str,
	type Tx,
} from "@earendil-works/pi-roam/v1";
import { themesPlugin } from "../plugin.ts";
import { MOST_ROWS, RowIconSchema } from "./contract.ts";

const Rows = themesPlugin.table("icon-picks", {
	version: 1,
	columns: {
		person: PersonId,
		workspace: str(),
		icon: json(RowIconSchema, { version: 1 }),
		/** The icon's picture; empty: it has none. */
		picture: str(),
		at: int(),
	},
	key: ["person", "workspace"],
	indexes: { by_age: ["person", "at"], by_picture: ["picture"] },
});

const Pictures = themesPlugin.table("icon-pictures", {
	version: 1,
	columns: { id: str(), type: str(), data: str() },
	key: ["id"],
});

const PictureRow = obj({ id: str(), type: str(), data: str() });

export const RowIconStore = themesPlugin.local("row-icon-store", {
	version: 1,
	params: {},
	members: {
		icons: queries(obj({ workspace: str(), icon: RowIconSchema }), { ofPerson: obj({ person: PersonId }) }),
		/** `pictures`: the icon's own, or none. */
		put: method(
			obj({ person: PersonId, workspace: str(), icon: RowIconSchema, pictures: arr(PictureRow, { max: 1 }) }),
		),
		remove: method(obj({ person: PersonId, workspace: str() })),
		/** Picture `id`; none when it is gone. */
		picture: method(obj({ id: str() }), arr(PictureRow)),
		/** Persons gone from this Pi. */
		forget: method(obj({ persons: arr(PersonId) })),
	},
});

type Going = { readonly person: PersonId; readonly workspace: string; readonly picture: string };

export function serveRowIconStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(RowIconStore, (_params, self) => {
		const rows = self.table(Rows);
		const pictures = self.table(Pictures);
		// By `by_age`, the oldest first.
		const ofPerson = ({ person }: { person: PersonId }) =>
			query(Rows)
				.where((row) => eq(row.person, person))
				.orderBy((row) => row.at);
		/** Drops the pictures that nothing shows any more once the rows `going` are gone. */
		const release = async (tx: Tx, going: readonly Going[]) => {
			const gone = new Set(going.map(({ person, workspace }) => `${person} ${workspace}`));
			for (const picture of new Set(going.map((row) => row.picture))) {
				if (picture === "") continue;
				// By `by_picture`. A transaction reads what was there before it, so the rows going are still among them.
				const shown = query(Rows).where((row) => eq(row.picture, picture));
				const { items } = await tx.page(rows, shown, going.length + 1);
				if (items.every(({ person, workspace }) => gone.has(`${person} ${workspace}`)))
					tx.delete(pictures, { id: picture });
			}
		};
		return {
			icons: self.queries(
				rows,
				{ reads: ["workspace", "icon"], map: ({ workspace, icon }) => ({ workspace, icon }) },
				{ ofPerson },
			),
			put: ({ person, workspace, icon, pictures: [given] }, ctx) =>
				self.tx(async (tx) => {
					const old = await tx.get(rows, { person, workspace });
					const going: Going[] = old === undefined || old.picture === given?.id ? [] : [old];
					if (old === undefined) {
						const { items } = await tx.page(rows, ofPerson({ person }), MOST_ROWS);
						const [oldest] = items;
						if (oldest !== undefined && items.length >= MOST_ROWS) {
							tx.delete(rows, { person, workspace: oldest.workspace });
							if (oldest.picture !== given?.id) going.push(oldest);
						}
					}
					await release(tx, going);
					if (given !== undefined) tx.put(pictures, given);
					tx.put(rows, { person, workspace, icon, picture: given?.id ?? "", at: Date.now() });
					return null;
				}, ctx),
			remove: ({ person, workspace }, ctx) =>
				self.tx(async (tx) => {
					const old = await tx.get(rows, { person, workspace });
					if (old === undefined) return null;
					tx.delete(rows, { person, workspace });
					await release(tx, [old]);
					return null;
				}, ctx),
			picture: ({ id }, ctx) =>
				self.tx(async (tx) => {
					const found = await tx.get(pictures, { id });
					return found === undefined ? [] : [found];
				}, ctx),
			forget: ({ persons }, ctx) =>
				self.tx(async (tx) => {
					const going = [];
					for (const person of persons)
						going.push(...(await tx.page(rows, ofPerson({ person }), MOST_ROWS)).items);
					for (const { person, workspace } of going) tx.delete(rows, { person, workspace });
					await release(tx, going);
					return null;
				}, ctx),
		};
	});
}

// The sets people have, and the sets' files. Files are kept once for each `rev`, however many people have it, and go with
// the last one. It checks no caller: `server.ts` admits them.

import {
	arr,
	bool,
	eq,
	type FacetHost,
	method,
	nul,
	obj,
	PersonId,
	type PiRoamPrincipal,
	queries,
	query,
	str,
	type Tx,
	union,
} from "@earendil-works/pi-roam/v1";
import { themesPlugin } from "../plugin.ts";
import { IconSetSchema, MOST_SETS } from "./contract.ts";

const Kept = themesPlugin.table("icon-sets", {
	version: 1,
	columns: { person: PersonId, set: str(), name: str(), from: str(), rev: str() },
	key: ["person", "set"],
	indexes: { by_rev: ["rev"] },
});

const Packs = themesPlugin.table("icon-packs", {
	version: 1,
	columns: { rev: str(), data: str() },
	key: ["rev"],
});

export const IconStore = themesPlugin.local("icon-store", {
	version: 1,
	params: {},
	members: {
		sets: queries(IconSetSchema, { ofPerson: obj({ person: PersonId }) }),
		/** Adds the set, in place of the person's one of the same `set`; false: they have too many. */
		put: method(obj({ person: PersonId, set: IconSetSchema, data: str() }), bool()),
		remove: method(obj({ person: PersonId, set: str() })),
		/** A set's files, as `packed` made them. */
		pack: method(obj({ rev: str() }), union([str(), nul()])),
		/** Persons gone from this Pi. */
		forget: method(obj({ persons: arr(PersonId) })),
	},
});

export function serveIconStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(IconStore, (_params, self) => {
		const kept = self.table(Kept);
		const packs = self.table(Packs);
		// By the key: a person's sets in the order of their names.
		const ofPerson = ({ person }: { person: PersonId }) => query(Kept).where((row) => eq(row.person, person));
		/** Drops the files that nobody has any more once the rows `going` are gone. */
		const release = async (tx: Tx, going: readonly { person: PersonId; set: string; rev: string }[]) => {
			const gone = new Set(going.map(({ person, set }) => `${person} ${set}`));
			for (const rev of new Set(going.map((row) => row.rev))) {
				// By `by_rev`. A transaction reads what was there before it, so the rows going are still among them.
				const rows = query(Kept).where((row) => eq(row.rev, rev));
				const { items } = await tx.page(kept, rows, going.length + 1);
				if (items.every(({ person, set }) => gone.has(`${person} ${set}`))) tx.delete(packs, { rev });
			}
		};
		return {
			sets: self.queries(
				kept,
				{ reads: ["set", "name", "from", "rev"], map: ({ set, name, from, rev }) => ({ set, name, from, rev }) },
				{ ofPerson },
			),
			put: ({ person, set, data }, ctx) =>
				self.tx(async (tx) => {
					const old = await tx.get(kept, { person, set: set.set });
					if (
						old === undefined &&
						(await tx.page(kept, ofPerson({ person }), MOST_SETS)).items.length >= MOST_SETS
					)
						return false;
					tx.put(packs, { rev: set.rev, data });
					tx.put(kept, { person, ...set });
					if (old !== undefined && old.rev !== set.rev) await release(tx, [old]);
					return true;
				}, ctx),
			remove: ({ person, set }, ctx) =>
				self.tx(async (tx) => {
					const old = await tx.get(kept, { person, set });
					if (old === undefined) return null;
					tx.delete(kept, { person, set });
					await release(tx, [old]);
					return null;
				}, ctx),
			pack: async ({ rev }, ctx) => self.tx(async (tx) => (await tx.get(packs, { rev }))?.data ?? null, ctx),
			forget: ({ persons }, ctx) =>
				self.tx(async (tx) => {
					const going = [];
					for (const person of persons)
						going.push(...(await tx.page(kept, ofPerson({ person }), MOST_SETS)).items);
					for (const { person, set } of going) tx.delete(kept, { person, set });
					await release(tx, going);
					return null;
				}, ctx),
		};
	});
}

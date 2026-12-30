// Serves `IconSets` to people, over the store.

import { allow, constant, contribute, deny, type FacetHost, type PiRoamPrincipal } from "@earendil-works/pi-roam/v1";
import { PersonsRemoved } from "@earendil-works/pi-roam/v1/server";
import { keptAnswers } from "../browse/kept.ts";
import type { Fetch } from "../install/download.ts";
import { ProblemError } from "../install/problem.ts";
import type { InterfacePack } from "../interface-icons/pack.ts";
import { themesPlugin } from "../plugin.ts";
import { type Found, IconSets, MOST_LISTED, MOST_SETS, type Popular, type SentIcon } from "./contract.ts";
import { iconsNamed } from "./listing.ts";
import { type Lookup, lookupIn, NO_ICON } from "./lookup.ts";
import type { Icon, Pack } from "./pack.ts";
import { iconSetsFrom } from "./package.ts";
import { unpacked } from "./packed.ts";
import { popularSets } from "./popular.ts";
import { IconStore, serveIconStore } from "./store.ts";

/** How long one install may take in all. */
const INSTALL_MS = 60_000;
const HOUR = 60 * 60 * 1000;
/** A set in use takes some 5 MB of memory. */
const MOST_OPEN = 4;
/** The most of icons in one answer, in characters. */
const MOST_ANSWER = 1_500_000;

const NO_SIDE = { fileNames: [], fileExtensions: [], languageIds: [], folderNames: [], folderNamesExpanded: [] };
const NO_PACK: Pack = { icons: [], fonts: [], dark: NO_SIDE, light: NO_SIDE };

const NOT_PERSON = deny("themes: only a person has file icons");

type Open = { readonly pack: Pack; readonly dark: Lookup; readonly light: Lookup };

export function serveIcons(host: FacetHost<PiRoamPrincipal>): void {
	serveIconStore(host);
	const open = keptAnswers<Open>(MOST_OPEN, HOUR);
	const popular = keptAnswers<Popular[]>(2, 24 * HOUR);
	const ask: Fetch = (url, init) => fetch(url, init);
	host.serve(
		IconSets,
		(_params, _principal, { person }, self) => {
			const store = self.get(IconStore, {});
			/** The set `rev`; `undefined`: nobody has it now. */
			const openPack = async (rev: string, ctx: Parameters<typeof store.pack>[1]) => {
				const data = await store.pack({ rev }, ctx);
				if (data === null) return undefined;
				return open(rev, async () => {
					const found = JSON.parse(await unpacked(data)) as Pack | InterfacePack;
					// One for the interface has no icons for files.
					const pack = "icons" in found ? found : NO_PACK;
					return { pack, dark: lookupIn(pack, false), light: lookupIn(pack, true) };
				});
			};
			return {
				sets: self.derive([self.liveQuery(store.sets.ofPerson, { person }, { first: MOST_SETS })], ([{ rows }]) => [
					...rows,
				]),
				add: async ({ kind, extension, theme }, ctx) => {
					const ends = AbortSignal.timeout(INSTALL_MS);
					const signal = ctx.abortSignal === undefined ? ends : AbortSignal.any([ends, ctx.abortSignal]);
					try {
						const sets = await iconSetsFrom(ask, kind, extension, theme, signal);
						for (const { data, ...set } of sets)
							if (!(await store.put({ person, set, data }, ctx))) return { kind: "tooMany" };
						return { kind: "added", sets: sets.map(({ set }) => set) };
					} catch (error) {
						if (error instanceof ProblemError) return { kind: "problem", problem: error.problem };
						throw error;
					}
				},
				remove: ({ set }, ctx) => store.remove({ person, set }, ctx),
				popular: async ({ kind }) => {
					try {
						// Shared by everyone here, so one person leaving doesn't end it; its own time does.
						return { sets: await popular(kind, () => popularSets(ask, kind, new AbortController().signal)) };
					} catch (error) {
						if (error instanceof ProblemError) return { sets: [] };
						throw error;
					}
				},
				look: async ({ rev, light, names, have }, ctx) => {
					const set = await openPack(rev, ctx);
					return set === undefined ? { found: [], icons: [] } : looked(set, light, names, new Set(have));
				},
				search: async ({ rev, text, from }, ctx) => {
					const set = await openPack(rev, ctx);
					const named = set === undefined ? [] : iconsNamed(set.pack.icons, text);
					const icons = named
						.slice(from, from + MOST_LISTED)
						.map(({ id, title }) => ({ title, icon: sentIcon(id, set!.pack.icons[id]!) }));
					return { icons, more: named.length > from + MOST_LISTED };
				},
				drawings: async ({ rev }, ctx) => {
					const data = await store.pack({ rev }, ctx);
					if (data === null) return null;
					const found = JSON.parse(await unpacked(data)) as Pack | InterfacePack;
					if (!("drawings" in found)) return null;
					return Object.entries(found.drawings).map(([name, drawing]) => ({ name, drawing }));
				},
				font: async ({ rev, font }, ctx) => (await openPack(rev, ctx))?.pack.fonts[font] ?? null,
			};
		},
		{
			admit: (_params, principal) =>
				constant(principal.kind === "person" ? allow({ person: principal.person }) : NOT_PERSON),
		},
	);
	contribute(host, themesPlugin.id("icon-people"), (self) => {
		const store = self.get(IconStore, {});
		self.contribute(PersonsRemoved, async (persons, ctx) => {
			await store.forget({ persons: [...persons] }, ctx);
		});
	});
}

/** The icons of `names`, for as many as fit in one answer: always one at least. */
export function looked(
	{ pack, ...sides }: Open,
	light: boolean,
	names: readonly { readonly name: string; readonly folder: boolean }[],
	have: ReadonlySet<number>,
): { found: Found[]; icons: SentIcon[] } {
	const found: Found[] = [];
	const icons = new Map<number, SentIcon>();
	let size = 0;
	for (const { name, folder } of names) {
		if (size > MOST_ANSWER) break;
		const each = (light ? sides.light : sides.dark)(name, folder);
		found.push(each);
		for (const { icon, open } of [each, ...(each.under ?? [])])
			for (const id of [icon, open]) {
				if (id === NO_ICON || have.has(id) || icons.has(id)) continue;
				const sent = sentIcon(id, pack.icons[id]!);
				size += sent.kind === "image" ? sent.data.length : 0;
				icons.set(id, sent);
			}
	}
	return { found, icons: [...icons.values()] };
}

/** An icon as the page gets it; `iconUrl` makes an address of it there. */
export function sentIcon(id: number, icon: Icon): SentIcon {
	if (icon.kind === "glyph") {
		const { name: _, ...glyph } = icon;
		return { ...glyph, id };
	}
	const { type, text, data } = icon;
	return { kind: "image", id, type, data: text === undefined ? (data ?? "") : Buffer.from(text).toString("base64") };
}

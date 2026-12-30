// The file icon sets a person has, on the server. A set's files stay there: the page asks for the icons of the names it
// shows, and gets them over its own signed-in link. A CSS image can't sign in, so a route of files would have to be
// open to everyone.

import {
	arr,
	bool,
	int,
	lit,
	method,
	nul,
	num,
	obj,
	oneOf,
	opt,
	PersonId,
	Server,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { PROBLEMS } from "../install/problem.ts";
import { themesPlugin } from "../plugin.ts";
import { FONT_TYPES, IMAGE_TYPES } from "./pack.ts";

/** The most sets a person keeps, of both kinds. */
export const MOST_SETS = 40;

/** The most names one question asks about. */
export const MOST_NAMES = 200;

/** How many icons a search answers at a time. */
export const MOST_LISTED = 60;

export const LONGEST_NAME = 300;

/** The set picked, by its `set`; empty: Pi Roam's own icons, as is a set that is gone. */
export const PickedIcons = themesPlugin.preference<string>("icons", {
	version: 1,
	schema: str({ max: 500 }),
	default: "",
});

/** What a set has icons for: files, or Pi Roam's own icons (`src/interface-icons/`). */
export const ICON_KINDS = ["file", "interface"] as const;
export type IconKind = (typeof ICON_KINDS)[number];

/** What the `set` of one for the interface starts with; a file's has nothing before it. */
export const INTERFACE = "interface:";

export const kindOf = (set: string): IconKind => (set.startsWith(INTERFACE) ? "interface" : "file");

/** The `set` of the sets of `kind` that `extension` has, or of the one with the id `theme`. */
export const setOf = (kind: IconKind, extension: string, theme = ""): string =>
	`${kind === "interface" ? INTERFACE : ""}${extension.toLowerCase()}/${theme}`;

/** A set a person has. */
export const IconSetSchema = obj({
	/** What `setOf` makes of it. */
	set: str(),
	name: str(),
	/** The extension's full name. */
	from: str(),
	/** What is in it, as a hash: installed again with other icons, it has another. */
	rev: str(),
});
export type IconSet = Static<typeof IconSetSchema>;

export const PopularSchema = obj({ id: str(), name: str(), publisher: str(), installs: int() });
export type Popular = Static<typeof PopularSchema>;

/** Icons by their number in the set; -1: the set has none for it. A file's `open` is its `icon`. */
const Pair = { icon: int(), open: int() };

const FoundSchema = obj({
	...Pair,
	/** Those it has in folders the set names, such as `.github`. */
	under: opt(arr(obj({ folder: str(), ...Pair }))),
});
export type Found = Static<typeof FoundSchema>;

const IconSchema = union([
	obj({ kind: lit("image"), id: int(), type: oneOf(...IMAGE_TYPES), data: str() }),
	/** A character of one of the set's fonts. `size` is how large it is in the icon's box, 1 as tall as that. */
	obj({ kind: lit("glyph"), id: int(), font: int(), character: str(), color: opt(str()), size: num() }),
]);
export type SentIcon = Static<typeof IconSchema>;

const Added = union([
	obj({ kind: lit("added"), sets: arr(str()) }),
	obj({ kind: lit("problem"), problem: oneOf(...PROBLEMS) }),
	/** More than `MOST_SETS`. */
	obj({ kind: lit("tooMany") }),
]);

export const IconSets = themesPlugin.remote("icon-sets", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { sets: arr(IconSetSchema) },
	methods: {
		/** Adds the sets of `kind` of `extension`, or the one with the id `theme` there. One already there is replaced. */
		add: method(
			obj({ kind: oneOf(...ICON_KINDS), extension: str({ max: 200 }), theme: opt(str({ max: 100 })) }),
			Added,
		),
		remove: method(obj({ set: str({ max: 500 }) })),
		/** What people install most on the Marketplace; none: it can't be reached. */
		popular: method(obj({ kind: oneOf(...ICON_KINDS) }), obj({ sets: arr(PopularSchema) })),
		/**
		 * The icons of `names` in the set `rev`, in light mode or dark: `found` has one for each name in their order, and
		 * fewer when the rest would be too much at once. `icons` are those that `found` needs beyond `have`.
		 */
		look: method(
			obj({
				rev: str({ max: 100 }),
				light: bool(),
				names: arr(obj({ name: str({ max: LONGEST_NAME }), folder: bool() }), { max: MOST_NAMES }),
				have: arr(int(), { max: 10_000 }),
			}),
			obj({ found: arr(FoundSchema), icons: arr(IconSchema) }),
		),
		/**
		 * The icons of the set `rev` with `text` in their names, the best first, or all of them: `MOST_LISTED` from
		 * number `from` on.
		 */
		search: method(
			obj({ rev: str({ max: 100 }), text: str({ max: 100 }), from: int({ min: 0, max: 100_000 }) }),
			obj({ icons: arr(obj({ title: str(), icon: IconSchema })), more: bool() }),
		),
		/** The drawings of the set `rev` for the interface, by VS Code's names for them; none: nobody has it now. */
		drawings: method(obj({ rev: str({ max: 100 }) }), union([arr(obj({ name: str(), drawing: str() })), nul()])),
		font: method(
			obj({ rev: str({ max: 100 }), font: int({ min: 0, max: 100 }) }),
			union([obj({ type: oneOf(...FONT_TYPES), weight: str(), style: str(), data: str() }), nul()]),
		),
	},
});

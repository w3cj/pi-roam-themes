// The icons a person gave their sessions and projects in the coding app's sidebar. They are the person's own, apart
// from themes and icon sets: an icon from a set is kept as a picture, so it stays when the set goes.

import { arr, lit, method, obj, oneOf, PersonId, Server, type Static, str, union } from "@earendil-works/pi-roam/v1";
import { IMAGE_TYPES } from "../icons/pack.ts";
import { themesPlugin } from "../plugin.ts";

/** The colors of a built-in icon. `default`: its row's text's. */
export const ICON_COLORS = ["default", "red", "orange", "yellow", "green", "teal", "blue", "purple"] as const;
export type IconColor = (typeof ICON_COLORS)[number];

/** The most rows a person has icons for: past them the oldest goes, as rows of deleted sessions stay. */
export const MOST_ROWS = 1000;

/** The most pictures one question asks for. */
export const MOST_PICTURES = 100;

const LineSchema = obj({
	kind: lit("line"),
	/** One of `ICON_WORDS`. */
	id: str({ max: 100 }),
	color: oneOf(...ICON_COLORS),
});

export const RowIconSchema = union([LineSchema, obj({ kind: lit("picture"), picture: str() })]);
export type RowIcon = Static<typeof RowIconSchema>;

/** What a row is given. `image`: a picture in base64. `own`: what the row has without a pick. */
export const GivenIconSchema = union([
	LineSchema,
	obj({
		kind: lit("image"),
		type: oneOf(...IMAGE_TYPES),
		data: str({ max: 400_000, pattern: "^[A-Za-z0-9+/]+={0,2}$" }),
	}),
	obj({ kind: lit("own") }),
]);
export type GivenIcon = Static<typeof GivenIconSchema>;

const RowSchema = obj({ workspace: str(), icon: RowIconSchema });
export type IconRow = Static<typeof RowSchema>;

const PictureSchema = obj({ type: oneOf(...IMAGE_TYPES), data: str() });
export type Picture = Static<typeof PictureSchema>;

/**
 * What sessions have that the person picked no icon for: one from their name, and a faint bubble where it says none; a
 * bubble; or nothing.
 */
export const SESSION_ICONS = ["suggested", "bubble", "none"] as const;
export type SessionIconsChoice = (typeof SESSION_ICONS)[number];

export const SessionIcons = themesPlugin.preference<SessionIconsChoice>("session-icons", {
	version: 1,
	schema: oneOf(...SESSION_ICONS),
	default: "suggested",
});

export const RowIcons = themesPlugin.remote("row-icons", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { icons: arr(RowSchema) },
	methods: {
		set: method(obj({ workspace: str({ min: 1, max: 200 }), icon: GivenIconSchema })),
		/** The person's pictures `ids`, in their order: fewer when the rest would be too much at once. */
		pictures: method(
			obj({ ids: arr(str({ max: 100 }), { max: MOST_PICTURES }) }),
			arr(obj({ id: str(), type: oneOf(...IMAGE_TYPES), data: str() })),
		),
	},
});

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
	/** One of `LINE_ICONS`. */
	id: str({ max: 100 }),
	color: oneOf(...ICON_COLORS),
});
/** Taken away: a session gets none from its name either. */
const NoneSchema = obj({ kind: lit("none") });

export const RowIconSchema = union([LineSchema, NoneSchema, obj({ kind: lit("picture"), picture: str() })]);
export type RowIcon = Static<typeof RowIconSchema>;

const RowSchema = obj({ workspace: str(), icon: RowIconSchema });
export type IconRow = Static<typeof RowSchema>;

const PictureSchema = obj({ type: oneOf(...IMAGE_TYPES), data: str() });
export type Picture = Static<typeof PictureSchema>;

/** Whether sessions without an icon get one from their name. */
export const SuggestIcons = themesPlugin.preference<boolean>("suggest-session-icons", {
	version: 1,
	schema: union([lit(true), lit(false)]),
	default: true,
});

export const RowIcons = themesPlugin.remote("row-icons", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { icons: arr(RowSchema) },
	methods: {
		/** `image`: a picture in base64. `own`: Pi Roam's own icon again. */
		set: method(
			obj({
				workspace: str({ min: 1, max: 200 }),
				icon: union([
					LineSchema,
					NoneSchema,
					obj({
						kind: lit("image"),
						type: oneOf(...IMAGE_TYPES),
						data: str({ max: 400_000, pattern: "^[A-Za-z0-9+/]+={0,2}$" }),
					}),
					obj({ kind: lit("own") }),
				]),
			}),
		),
		/** The person's pictures `ids`, in their order: fewer when the rest would be too much at once. */
		pictures: method(
			obj({ ids: arr(str({ max: 100 }), { max: MOST_PICTURES }) }),
			arr(obj({ id: str(), type: oneOf(...IMAGE_TYPES), data: str() })),
		),
	},
});

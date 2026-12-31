// What the agents' tools and the page say to each other: the tools' switches, the cards a person is asked with, and what
// themes there were before.

import {
	arr,
	lit,
	map,
	nul,
	obj,
	oneOf,
	opt,
	participant,
	type Preference,
	type RequestId,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { CARD_MS } from "../agent-asks/ask-time.ts";
import { LONGEST_LINK } from "../install/contract.ts";
import type { FoundTheme } from "../install/install.ts";
import { messages } from "../messages.ts";
import { FoundThemeSchema } from "../palette.ts";
import { themesPlugin } from "../plugin.ts";
import { GivenIconSchema, ICON_COLORS, SESSION_ICONS } from "../row-icons/contract.ts";

export const SWITCHES = ["guide", "colors", "find", "show", "change", "create", "undo"] as const;

/** The tools, each with a switch in a place's settings. */
export const ThemesToolsKind = themesPlugin.thing("tools", toolSwitches(SWITCHES, "Themes"));

export const MODES = ["system", "light", "dark"] as const;
/** What stands for Pi Roam's own colors or icons. */
export const NONE = "none";

// The schema checks each color's form, which its own type can't say.
const NewTheme = FoundThemeSchema as unknown as Preference<FoundTheme>["schema"];

const Name = str({ min: 1, max: 300 });

/** An icon of the sidebar's: a built-in one by its id; `null`: the automatic one again. */
const RowIconAsk = union([obj({ id: str({ max: 100 }), color: oneOf(...ICON_COLORS) }), nul()]);

/** The icons, which can come with a theme or alone. */
const ICONS = {
	/** A set by its name, the extension it is in, or `NONE`. */
	fileIcons: opt(Name),
	interfaceIcons: opt(Name),
	/** What sessions have that the person picked none for. */
	sessionIcons: opt(oneOf(...SESSION_ICONS)),
	/** By the name of a session or project, or `THIS_SESSION`. */
	rowIcons: opt(map(RowIconAsk)),
};
export const THIS_SESSION = "this session";

const ChangeSchema = obj({
	kind: lit("change"),
	mode: opt(oneOf(...MODES)),
	/** One of theirs by its name, a link to one, or `NONE`. */
	theme: opt(str({ min: 1, max: LONGEST_LINK })),
	...ICONS,
	/** Colors over a theme's; `null`: the theme's own again. */
	colors: opt(map(union([str({ max: 20 }), nul()]))),
	/** Whether they are over the theme in use alone, or over every theme. */
	over: opt(oneOf("this theme", "every theme")),
});
export type Change = Static<typeof ChangeSchema>;

const AskSchema = union([
	ChangeSchema,
	obj({ kind: lit("create"), theme: NewTheme, mode: opt(oneOf(...MODES)), ...ICONS }),
	/** `card`: the one whose change goes; the newest without it. */
	obj({ kind: lit("undo"), card: opt(str<RequestId>({ max: 200 })) }),
	obj({ kind: lit("show") }),
]);
export type Ask = Static<typeof AskSchema>;

const NowSchema = obj({
	mode: str(),
	dark: str(),
	light: str(),
	fileIcons: str(),
	interfaceIcons: str(),
	sessionIcons: opt(str()),
	/** Their own colors over the themes, as JSON. */
	ownColors: str(),
	themes: arr(str()),
	iconSets: arr(str()),
	/** The colors of the theme shown now, by the names they are changed by: only for `show`. */
	colors: opt(map(str())),
});

const AnswerSchema = obj({
	now: NowSchema,
	/** What isn't as they may think, such as a theme for the mode that isn't shown. */
	notes: arr(str()),
	/** Why it couldn't be done, for the agent; all is as it was. */
	problem: opt(str()),
});
export type Now = Static<typeof NowSchema>;
export type Answer = Static<typeof AnswerSchema>;

/** The card in the chat. Only the person asked can press it, and their own page changes their themes. */
export const ThemesAsk = themesPlugin.request("themes", {
	version: 2,
	// Version 1 had fewer icons to ask for, and the rest the same.
	migrate: { input: (old) => old as Ask, answer: (old) => old as Answer },
	input: AskSchema,
	answer: AnswerSchema,
	title: messages.message("title"),
	describe: ({ kind }) => messages.in(undefined)(`ask ${kind}`),
	answeredBy: { atLeast: participant },
	raisedBy: "agents",
	workerRaise: true,
	// The tool that asked waits for the answer: it needs no message about it.
	notice: false,
	lasts: CARD_MS,
});

const PicksSchema = obj({
	mode: oneOf(...MODES),
	dark: str(),
	light: str(),
	overrides: str(),
	fileIcons: str(),
	interfaceIcons: str(),
	// Not in those kept before there was a choice of it here.
	sessionIcons: opt(oneOf(...SESSION_ICONS)),
});
/** What a person has picked. */
export type Picks = Static<typeof PicksSchema>;

const RowSchema = obj({ workspace: str(), icon: GivenIconSchema });
/** The icon of a session or project, as it is given. */
export type RowGiven = Static<typeof RowSchema>;

const BeforeSchema = obj({
	/** The card that changed it. */
	card: str<RequestId>(),
	picks: PicksSchema,
	/** The icons there were of the sessions and projects it changed. */
	rows: opt(arr(RowSchema)),
	/** `undo`: the card put something earlier back; `undone`: its change is taken back. */
	state: opt(union([lit("undo"), lit("undone")])),
});
export type Before = Static<typeof BeforeSchema>;

export const MOST_BEFORE = 20;

/** The person's picks before each change of an agent's, the oldest first. */
export const PicksBefore = themesPlugin.preference<Before[]>("before", {
	version: 1,
	schema: arr(BeforeSchema, { max: MOST_BEFORE }),
	default: [],
});

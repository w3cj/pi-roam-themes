// The agents' tools for a person's themes. Those that only tell something answer at once; the others ask the person.

import {
	agentTool,
	arr,
	bool,
	described,
	int,
	invalid,
	map,
	nul,
	obj,
	oneOf,
	opt,
	type RequestId,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import { answered, type CodeModeTool, defineTool } from "@earendil-works/pi-roam/v1/worker/harness";
import { askPerson, SAID, takeBack } from "../agent-asks/ask.ts";
import { LONGEST_SEARCH, PAGE, SORTS, ThemeSite } from "../browse/contract.ts";
import { SITE } from "../browse/site-address.ts";
import { LONGEST_LINK } from "../install/contract.ts";
import { messages } from "../messages.ts";
import { ICON_COLORS, SESSION_ICONS } from "../row-icons/contract.ts";
import { lineCalled, linesNamed } from "../row-icons/search.ts";
import { type Ask, type Change, MODES, type SWITCHES, ThemesAsk, ThemesToolsKind } from "./contract.ts";
import { faintAmong } from "./contrast.ts";
import { colorProblems, makeTheme } from "./make-theme.ts";
import { mainColors } from "./picture-colors.ts";
import { colorsText, GUIDE } from "./words.ts";

const About = described(
	str({ min: 1, max: 200 }),
	"One short line on the card, for the person: what they will see, such as “A warm light theme”.",
);

/** For change and create alike, so a whole makeover is one card. With a title, `api()` writes it out once. */
const Icons = obj(
	{
		files: opt(described(str({ min: 1, max: 300 }), "An extension from find, a set of theirs by its name, or none.")),
		interface: opt(described(str({ min: 1, max: 300 }), "The same for Pi Roam's own; Codicons need no install.")),
		sessions: opt(described(oneOf(...SESSION_ICONS), "What sessions have by themselves; suggested: by their name.")),
		rows: opt(
			described(
				map(union([obj({ icon: str({ max: 100 }), color: opt(oneOf(...ICON_COLORS)) }), nul()])),
				"By name of a session or project, or “this session”: { icon: from find, color? }, or null for the automatic one.",
			),
		),
	},
	{ title: "Icons" },
);

const AllowFaint = described(bool(), "Only when the person wants texts that are hard to read.");
const HARD = "Hard to read:";

/** The icons asked for, or what is wrong with them. */
function iconsOf({ files, interface: own, sessions, rows }: Static<typeof Icons> = {}):
	| { readonly given: Pick<Change, "fileIcons" | "interfaceIcons" | "sessionIcons" | "rowIcons"> }
	| readonly string[] {
	const problems: string[] = [];
	const rowIcons: NonNullable<Change["rowIcons"]> = {};
	for (const [name, asked] of Object.entries(rows ?? {})) {
		const line = asked === null ? undefined : lineCalled(asked.icon);
		if (asked === null) rowIcons[name] = null;
		else if (line !== undefined) rowIcons[name] = { id: line.id, color: asked.color ?? "default" };
		else {
			const like = linesNamed(asked.icon).slice(0, 5);
			const more = like.length === 0 ? "" : ` Like it: ${like.map(({ title }) => title).join(", ")}.`;
			problems.push(`There is no icon “${asked.icon}”.${more} find lists them all.`);
		}
	}
	if (problems.length > 0) return problems;
	return {
		given: {
			...(files === undefined ? {} : { fileIcons: files }),
			...(own === undefined ? {} : { interfaceIcons: own }),
			...(sessions === undefined ? {} : { sessionIcons: sessions }),
			...(rows === undefined ? {} : { rowIcons }),
		},
	};
}

const Result = obj({
	done: described(bool(), "Whether it happened."),
	said: opt(described(str(), "Why it didn't, or what to know about it.")),
	card: described(str<RequestId>(), "What undo takes to go back to before this."),
	now: opt(
		described(str(), "What the person has now, as JSON: mode, themes, icons, ownColors; from show the colors too."),
	),
	workedOut: opt(described(map(str()), "The new theme's colors that you didn't give.")),
});

type ToolName = (typeof SWITCHES)[number];
const named = (tool: ToolName) => agentTool(ThemesToolsKind.name, tool);

type Asking = {
	readonly ask: Ask;
	readonly why: string;
	readonly workedOut?: Record<string, string>;
};

/** A tool that asks the person; `ask`: what for, or what is wrong with the arguments. */
function asking<P extends object>(tool: {
	readonly name: ToolName;
	readonly description: string;
	readonly parameters: P;
	readonly ask: (args: Static<P>) => Asking | readonly string[];
}) {
	return defineTool({
		name: named(tool.name),
		description: tool.description,
		parameters: tool.parameters,
		structuredOutputSchema: Result,
		// It is only ever the person's.
		scope: "main",
		// The same call raises the same card.
		replay: "safe",
		execute: async (args, api, context) => {
			const checked = tool.ask(args as Static<P>);
			if ("length" in checked) throw invalid("args", `Nothing was changed.\n${checked.join("\n")}`);
			const { ask, why, workedOut } = checked;
			const ended = await askPerson(ThemesAsk, { input: ask, why }, api, context);
			if (ended.kind === "sleep") return ended;
			const { card } = ended;
			if (ended.kind !== "answered") return answered({ done: false, card, said: SAID[ended.kind] });
			const { now, notes, problem } = ended.answer;
			const said = problem ?? notes.join("\n");
			return answered({
				done: problem === undefined,
				card,
				now: JSON.stringify(now),
				...(said === "" ? {} : { said }),
				...(workedOut === undefined ? {} : { workedOut }),
			});
		},
		cancel: (_args, api, context) => takeBack(api, context),
	});
}

const text = (name: ToolName, description: string, read: () => string) =>
	defineTool({
		name: named(name),
		description,
		parameters: obj({}),
		structuredOutputSchema: str(),
		replay: "safe",
		execute: async () => answered(read()),
	});

/** The site is a small one: each picture is asked for alone. */
const WITH_COLORS = 8;

const Found = obj({
	total: opt(int()),
	themes: opt(
		arr(
			obj({
				name: str(),
				from: described(str(), "Its extension, whose themes a person may know by that name."),
				background: str(),
				colors: opt(described(arr(str()), "The most used first: grounds and texts, then code.")),
				link: described(str(), "What change takes as `theme`."),
			}),
		),
	),
	icons: opt(
		described(
			arr(obj({ name: str(), use: described(str(), "What change and create take.") })),
			"Icon sets, or icons.",
		),
	),
});

const WHAT = ["themes", "file icon sets", "interface icon sets", "session icons"] as const;

export const themesTools: readonly CodeModeTool[] = [
	text("guide", "How to make a theme, or copy the colors of a screenshot: read it before either.", () => GUIDE),
	text("colors", "Every color that can be changed or given to create, with what it is for.", colorsText),
	defineTool({
		name: named("find"),
		description:
			"Finds themes on vscodethemes.com by words or background color, icon sets for files or for Pi Roam's own icons, or icons " +
			"for sessions and projects. Icon sets are the most installed; another works by its Marketplace extension.",
		parameters: obj({
			what: opt(described(oneOf(...WHAT), "Themes, if you don't say.")),
			text: opt(
				described(
					str({ max: LONGEST_SEARCH }),
					"Words, or for themes a color such as #1e1e2e. None: the most popular themes, or all session icons.",
				),
			),
			mode: opt(described(oneOf("dark", "light"), "For themes: which they are; dark if you don't say.")),
			sort: opt(described(oneOf(...SORTS), "relevance with a text, else installs, if you don't say.")),
			colors: opt(
				described(bool(), `Also the main colors of each, from its picture; only the first ${WITH_COLORS} then.`),
			),
			page: opt(described(int({ min: 1, max: 1000 }), `Each has up to ${PAGE} extensions.`)),
		}),
		structuredOutputSchema: Found,
		replay: "safe",
		execute: async (
			{
				what = "themes",
				text = "",
				mode = "dark",
				sort = text === "" ? "installs" : "relevance",
				colors = false,
				page = 1,
			},
			_api,
			context,
		) => {
			if (what === "session icons")
				return answered({ icons: linesNamed(text).map(({ title }) => ({ name: title, use: title })) });
			const found = await chord(async (ctx): Promise<Static<typeof Found> | undefined> => {
				const site = await ctx.get(ThemeSite, {});
				if (what !== "themes") {
					const sets = await site.popularIcons({ kind: what === "file icon sets" ? "file" : "interface" }, ctx);
					const words = text.toLowerCase();
					const icons = sets.filter(({ id, name }) => `${id} ${name}`.toLowerCase().includes(words));
					return icons.length === 0 && sets.length === 0
						? undefined
						: { icons: icons.map(({ id, name }) => ({ name, use: id })) };
				}
				const answer = await site.search({ text, tone: mode, sort, page }, ctx);
				if (answer.kind === "away") return undefined;
				const themes = answer.extensions.flatMap(({ id, name: from, themes: all }) =>
					all.map(({ name, slug, background, picture }) => ({
						theme: { name, from, background, link: `${SITE}/e/${id}/${slug}` },
						picture,
					})),
				);
				if (!colors) return { total: answer.total, themes: themes.map(({ theme }) => theme) };
				const first = themes.slice(0, WITH_COLORS).map(async ({ theme, picture }) => ({
					...theme,
					colors: mainColors(await site.picture({ picture }, ctx)),
				}));
				return { total: answer.total, themes: await Promise.all(first) };
			}, context);
			if (found === undefined)
				throw invalid("args", messages.in(undefined)(what === "themes" ? "siteAway" : "iconsAway"));
			return answered(found);
		},
	}),
	asking({
		name: "show",
		description:
			"The person's themes, icon sets, mode and the colors they see now, once they press Show: only for when your choice " +
			"depends on them, as change and create answer the themes too.",
		parameters: obj({}),
		ask: () => ({ ask: { kind: "show" }, why: "" }),
	}),
	asking({
		name: "change",
		description:
			"Picks a theme, icons or the mode, installing what isn't there yet, or changes single colors, which needs a theme in use; " +
			"the rest stays.",
		parameters: obj({
			about: About,
			mode: opt(oneOf(...MODES)),
			theme: opt(
				described(
					str({ min: 1, max: LONGEST_LINK }),
					"One of theirs by its name, a link from find, the Marketplace or GitHub, or none for Pi Roam's own colors. It is used in the mode it is made for.",
				),
			),
			icons: opt(Icons),
			colors: opt(
				described(
					map(union([str({ max: 20 }), nul()])),
					"By name, from colors; null: the theme's own color again.",
				),
			),
			over: opt(
				described(oneOf("this theme", "every theme"), "What `colors` are over; this theme if you don't say."),
			),
			allowFaint: opt(AllowFaint),
		}),
		ask: ({ about, icons, allowFaint = false, ...change }) => {
			const chosen = iconsOf(icons);
			if ("length" in chosen) return chosen;
			const given = Object.entries(change.colors ?? {});
			// A name to take away is checked with any color.
			const problems = colorProblems(Object.fromEntries(given.map(([name, color]) => [name, color ?? "#000000"])));
			if (problems.length > 0) return problems;
			const faint = faintAmong(change.colors ?? {});
			if (faint.length > 0 && !allowFaint) return [HARD, ...faint];
			const { over: _over, colors: _colors, ...picks } = change;
			if (given.length === 0 && Object.keys({ ...picks, ...chosen.given }).length === 0)
				return ["Say what to change: `mode`, `theme`, `colors` or icons."];
			return { ask: { kind: "change", ...change, ...chosen.given }, why: about };
		},
	}),
	asking({
		name: "create",
		description:
			"Makes a theme from colors, with icons if you like, adds it to the person's and uses it for its mode, or tells what is wrong or hard to read and " +
			"changes nothing. A name they have already gets “(edited)”.",
		parameters: obj({
			about: About,
			name: described(
				str({ min: 1, max: 100 }),
				"One to three words for how it looks: “Harbor Dusk”, not “My theme”.",
			),
			mode: described(oneOf("dark", "light"), "What it is made for."),
			colors: described(
				map(str({ max: 20 })),
				"By name, from colors. editor.background and foreground are needed; what is left out is worked out.",
			),
			switchMode: opt(
				described(
					bool(),
					"Turns Pi Roam to that mode, if it isn't in it now: it then stays so, and no longer follows their device. The theme of the other mode stays as it is.",
				),
			),
			icons: opt(Icons),
			allowFaint: opt(AllowFaint),
		}),
		ask: ({ about, name, mode, colors, switchMode = false, allowFaint = false, icons }) => {
			const chosen = iconsOf(icons);
			if ("length" in chosen) return chosen;
			const made = makeTheme(name, mode, colors);
			if (made.kind === "problems") return made.problems;
			if (made.faint.length > 0 && !allowFaint) return [HARD, ...made.faint];
			return {
				ask: { kind: "create", theme: made.theme, ...(switchMode ? { mode } : {}), ...chosen.given },
				why: about,
				workedOut: made.workedOut,
			};
		},
	}),
	asking({
		name: "undo",
		description:
			"Puts themes, icons, mode and colors back as they were before your last change, or with `card` before that one and all " +
			"after it, their own changes since then too. An undo can be undone by its own card. Themes installed stay in their list.",
		parameters: obj({
			card: opt(described(str<RequestId>({ max: 200 }), "From the answer of change, create or undo.")),
		}),
		ask: ({ card }) => ({ ask: { kind: "undo", ...(card === undefined ? {} : { card }) }, why: "" }),
	}),
];

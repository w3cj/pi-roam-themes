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
import { type Ask, MODES, type SWITCHES, ThemesAsk, ThemesToolsKind } from "./contract.ts";
import { colorProblems, makeTheme } from "./make-theme.ts";
import { mainColors } from "./picture-colors.ts";
import { colorsText, GUIDE } from "./words.ts";

const About = described(
	str({ min: 1, max: 200 }),
	"One short line on the card, for the person: what they will see, such as “A warm light theme”.",
);

const Result = obj({
	done: described(bool(), "Whether it happened."),
	said: opt(described(str(), "Why it didn't, or what to know about it.")),
	card: described(str<RequestId>(), "What undo takes to go back to before this."),
	now: opt(
		described(
			obj({
				mode: str(),
				dark: described(str(), "The theme for dark mode."),
				light: str(),
				fileIcons: str(),
				interfaceIcons: str(),
				ownColors: described(str(), "Their own colors over the themes, as JSON."),
				themes: arr(str()),
				iconSets: arr(str()),
				colors: opt(described(map(str()), "The colors shown now (show alone).")),
			}),
			"What the person has now.",
		),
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
				now,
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
	total: int(),
	themes: arr(
		obj({
			name: str(),
			from: described(str(), "Its extension, whose themes a person may know by that name."),
			background: str(),
			colors: opt(described(arr(str()), "The most used first: grounds and texts, then code.")),
			link: described(str(), "What change takes as `theme`."),
		}),
	),
});

export const themesTools: readonly CodeModeTool[] = [
	text("guide", "How to make a theme, or copy the colors of a screenshot: read it before either.", () => GUIDE),
	text("colors", "Every color that can be changed or given to create, with what it is for.", colorsText),
	defineTool({
		name: named("find"),
		description:
			"Searches vscodethemes.com by words, or by a color that themes have as their background; with `colors`, enough to pick.",
		parameters: obj({
			text: opt(
				described(str({ max: LONGEST_SEARCH }), "Words, or a color such as #1e1e2e; none: the most popular."),
			),
			mode: oneOf("dark", "light"),
			sort: opt(described(oneOf(...SORTS), "relevance with a text, else installs, if you don't say.")),
			colors: opt(
				described(bool(), `Also the main colors of each, from its picture; only the first ${WITH_COLORS} then.`),
			),
			page: opt(described(int({ min: 1, max: 1000 }), `Each has up to ${PAGE} extensions.`)),
		}),
		structuredOutputSchema: Found,
		replay: "safe",
		execute: async (
			{ text = "", mode, sort = text === "" ? "installs" : "relevance", colors = false, page = 1 },
			_api,
			context,
		) => {
			const found = await chord(async (ctx) => {
				const site = await ctx.get(ThemeSite, {});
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
			if (found === undefined) throw invalid("args", messages.in(undefined)("siteAway"));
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
			fileIcons: opt(
				described(
					str({ min: 1, max: 300 }),
					"A set of theirs by its name, the Marketplace extension that has it, such as PKief.material-icon-theme, or none.",
				),
			),
			interfaceIcons: opt(
				described(str({ min: 1, max: 300 }), "The same for Pi Roam's own icons; Codicons are there."),
			),
			colors: opt(
				described(
					map(union([str({ max: 20 }), nul()])),
					"By name, from colors; null: the theme's own color again.",
				),
			),
			over: opt(
				described(oneOf("this theme", "every theme"), "What `colors` are over; this theme if you don't say."),
			),
		}),
		ask: ({ about, ...change }) => {
			const given = Object.entries(change.colors ?? {});
			// A name to take away is checked with any color.
			const problems = colorProblems(Object.fromEntries(given.map(([name, color]) => [name, color ?? "#000000"])));
			if (problems.length > 0) return problems;
			const { over: _over, colors: _colors, ...picks } = change;
			if (given.length === 0 && Object.keys(picks).length === 0)
				return ["Say what to change: `mode`, `theme`, `fileIcons`, `interfaceIcons` or `colors`."];
			return { ask: { kind: "change", ...change }, why: about };
		},
	}),
	asking({
		name: "create",
		description:
			"Makes a theme from colors, adds it to the person's and uses it for its mode, or tells what is wrong or hard to read and " +
			"changes nothing. A name they have already gets “(edited)”.",
		parameters: obj({
			about: About,
			name: str({ min: 1, max: 100 }),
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
			allowFaint: opt(described(bool(), "Only when the person wants texts that are hard to read.")),
		}),
		ask: ({ about, name, mode, colors, switchMode = false, allowFaint = false }) => {
			const made = makeTheme(name, mode, colors);
			if (made.kind === "problems") return made.problems;
			if (made.faint.length > 0 && !allowFaint) return ["Hard to read:", ...made.faint];
			return {
				ask: { kind: "create", theme: made.theme, ...(switchMode ? { mode } : {}) },
				why: about,
				workedOut: made.workedOut,
			};
		},
	}),
	asking({
		name: "undo",
		description:
			"Puts themes, icons, mode and colors back as they were before your last change, or with `card` before that one and all " +
			"after it, their own changes since then too. An undo can be undone by its own card. Themes added stay in the list.",
		parameters: obj({
			card: opt(described(str<RequestId>({ max: 200 }), "From the answer of change, create or undo.")),
		}),
		ask: ({ card }) => ({ ask: { kind: "undo", ...(card === undefined ? {} : { card }) }, why: "" }),
	}),
];

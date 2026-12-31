// A theme made from the colors an agent gives: those as they are, and the others worked out from them as for a VS Code
// theme that sets only some.

import { opaque } from "../color.ts";
import type { FoundTheme } from "../install/install.ts";
import { messages } from "../messages.ts";
import { withOverrides } from "../overrides/apply.ts";
import { COLOR_KEYS, TOKEN_KEYS } from "../overrides/keys.ts";
import { COLORS, readOverrides, TOKENS } from "../overrides/read.ts";
import { remarksOn } from "../overrides/remarks.ts";
import type { Mode } from "../palette.ts";
import { completed, modeOf } from "../share/complete.ts";
import { colorNamed, faintTexts } from "./contrast.ts";

/** The colors a theme can't be without. */
export const NEEDED = ["editor.background", "foreground"];

type Colors = Readonly<Record<string, string>>;

export type Made =
	| {
			readonly kind: "made";
			readonly theme: FoundTheme;
			/** The colors that weren't given, as they became. */
			readonly workedOut: Record<string, string>;
			readonly faint: readonly string[];
	  }
	| { readonly kind: "problems"; readonly problems: readonly string[] };

/** The person's text of colors that says `colors`, by the group each is in; one there is not goes to the first. */
export function colorsText(colors: Readonly<Record<string, unknown>>): string {
	const entries = Object.entries(colors);
	const ofCode = ([name]: readonly [string, unknown]) => Object.hasOwn(TOKEN_KEYS, name);
	return JSON.stringify({
		[COLORS]: Object.fromEntries(entries.filter((entry) => !ofCode(entry))),
		[TOKENS]: Object.fromEntries(entries.filter(ofCode)),
	});
}

export const colorProblems = (colors: Readonly<Record<string, unknown>>): string[] =>
	remarksOn(colorsText(colors)).map(({ text }) => messages.in(undefined).render(text as never));

export function makeTheme(name: string, mode: Mode, colors: Colors): Made {
	const problems = colorProblems(colors);
	const missing = NEEDED.filter((each) => colors[each] === undefined);
	if (missing.length > 0) problems.push(`A theme needs ${missing.join(" and ")}.`);
	const background = opaque(colors["editor.background"]);
	if (background !== undefined && modeOf(colors) !== mode)
		problems.push(`“editor.background” ${background} isn't that of a ${mode} theme.`);
	if (problems.length > 0) return { kind: "problems", problems };

	// What was given is used as it is, also where a theme from elsewhere would be made easier to read.
	const link = colors["textLink.foreground"];
	// Text buttons go with the accent. Information keeps a blue of its own: icons and people's names in blue are drawn in it.
	const set = link === undefined ? colors : { "textButton.foreground": link, ...colors };
	const drawn = withOverrides(completed(colors), [], readOverrides(colorsText(set)).overrides);
	const others = [...Object.keys(COLOR_KEYS), ...Object.keys(TOKEN_KEYS)].filter(
		(each) => colors[each] === undefined && !each.startsWith("terminal.ansi"),
	);
	return {
		kind: "made",
		theme: { name, mode, ...drawn },
		workedOut: Object.fromEntries(others.map((each) => [each, colorNamed(drawn, each) ?? ""])),
		faint: faintTexts(drawn),
	};
}

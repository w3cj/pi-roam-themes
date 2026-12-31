// Why a link's themes, or one of them, or an extension's file icons can't be read.

/** Each is a key of the plugin's messages. */
export const PROBLEMS = [
	"notLink",
	"noExtension",
	"noRepo",
	"noGist",
	"gistLimited",
	"noThemes",
	"noIcons",
	"noInterfaceIcons",
	"missingFile",
	"notInExtension",
	"badFile",
	"badIcons",
	"badPackage",
	"tooBig",
	"githubAway",
	"marketplaceAway",
	"siteAway",
	"limited",
] as const;

export type Problem = (typeof PROBLEMS)[number];

/** Thrown while reading; `installFrom` answers it as its problem. */
export class ProblemError extends Error {
	readonly problem: Problem;

	constructor(problem: Problem) {
		super(problem);
		this.problem = problem;
	}
}

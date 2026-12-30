// The icon a session gets from its name, when it has none of its own: by whole words, from this list alone. A name no
// word of which is here gets none.

/**
 * Icons with their words. The first icon with a word in the name is taken, so what a session is about stands before
 * what is done to it: "Fix the login bug" is a bug, "Fix the login" a lock, "Fix the header" a wrench.
 */
export const SUGGESTED: readonly (readonly [icon: string, words: string])[] = [
	["bug-report", "bug bugs bugfix bugfixes crash crashes crashing regression regressions hotfix hotfixes"],
	["shield", "security vulnerability vulnerabilities cve exploit xss csrf"],
	["rocket-launch", "release releases releasing deploy deploys deploying deployment deployments ship shipping launch"],
	["science", "test tests testing e2e vitest jest playwright pytest flaky experiment experiments"],
	["menu-book", "docs doc documentation readme guide guides tutorial tutorials manual wiki changelog"],
	[
		"lock",
		"login logins logout signin signup auth authentication authorization oauth sso password passwords permissions",
	],
	["key", "secret secrets credentials"],
	["speed", "performance perf slow slowness faster optimize optimization benchmark benchmarks latency"],
	["database", "database databases db sql sqlite postgres postgresql mysql mongodb redis migration migrations"],
	["terminal", "terminal terminals shell cli bash zsh tmux"],
	["palette", "theme themes theming color colors css tailwind styling design redesign"],
	["accessibility-new", "accessibility a11y"],
	["translate", "translate translation translations i18n l10n localization"],
	["mail", "email emails mail mails newsletter newsletters inbox"],
	["notifications", "notification notifications alert alerts reminder reminders"],
	["credit-card", "payment payments billing invoice invoices checkout stripe subscription subscriptions"],
	["shopping-cart", "shop cart ecommerce"],
	["movie", "video videos movie movies youtube gif gifs"],
	["music-note", "music audio song songs playlist"],
	["mic", "podcast podcasts voice microphone"],
	["photo-camera", "photo photos camera"],
	["image", "image images screenshot screenshots picture pictures icon icons logo logos"],
	["videogame-asset", "game games gaming"],
	["smart-toy", "agent agents bot bots chatbot robot"],
	["neurology", "ai llm gpt claude embeddings"],
	["extension", "plugin plugins extension extensions addon addons"],
	["api", "api apis graphql webhook webhooks endpoint endpoints"],
	["cloud", "cloud aws azure gcp kubernetes k8s terraform"],
	["deployed-code", "docker container containers"],
	["dns", "server servers backend"],
	["smartphone", "mobile ios android phone"],
	["web", "website frontend browser homepage"],
	["dashboard", "dashboard dashboards"],
	["bar-chart", "analytics chart charts statistics stats metrics report reports"],
	["package-2", "dependency dependencies package packages npm upgrade upgrades"],
	["merge", "merge rebase"],
	["call-split", "git branch branches"],
	["newspaper", "blog news article articles"],
	["school", "learn learning course courses lesson lessons homework"],
	["flight", "travel trip vacation flight flights"],
	["calendar-month", "calendar schedule meeting meetings"],
	["checklist", "todo todos checklist plan planning roadmap"],
	["lightbulb", "idea ideas brainstorm brainstorming"],
	["search", "search research investigate investigation"],
	["visibility", "review reviews"],
	["settings", "settings config configuration preferences"],
	["brush", "refactor refactoring cleanup"],
	["build", "fix fixes fixing repair setup install"],
	["edit", "write writing draft rename"],
];

const ICONS = new Map(
	SUGGESTED.flatMap(([icon, words], place) => words.split(" ").map((word) => [word, { icon, place }])),
);

/** The icon for a session called `name`, by its id; `undefined`: nothing in the name says one. */
export function suggestedIcon(name: string): string | undefined {
	const found = (name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).flatMap((word) => ICONS.get(word) ?? []);
	return found.toSorted((a, b) => a.place - b.place)[0]?.icon;
}

// Which icon a session gets from its name: a hundred names as people write them, a third of which must get none.
import assert from "node:assert/strict";
import { it } from "node:test";
import { LINE_DRAWINGS } from "../../src/row-icons/drawings.ts";
import { ICON_WORDS, QUIET } from "../../src/row-icons/icon-words.ts";
import { suggestionFor } from "../../src/row-icons/suggest.ts";
import { PLAIN, TECHNOLOGIES } from "../../src/row-icons/technologies.ts";

/** The built-in icon, and after it the first file a set is asked for. */
const EXPECTED = {
	"Fix the login bug": "bug-report",
	"Fix login": "lock",
	"Fix the header": "view-sidebar",
	"Fix flaky test": "science",
	Debugging: "bug-report",
	"RELEASE 0.2": "rocket-launch",
	"v2 release notes": "rocket-launch",
	"Deploy to staging": "rocket-launch",
	"Security review": "shield",
	"e2e-tests": "science",
	"Docker setup": "deployed-code dockerfile",
	"React hooks": "web a.jsx",
	"React Native app for cooking": "web a.jsx",
	"Rewrite the parser in Rust": "code a.rs",
	"Remove rust from bike": "directions-bike",
	"Go to the server": "dns",
	"Go server for uploads": "code a.go",
	"Port crawler to Go": "code a.go",
	"Golang basics": "code a.go",
	"Learn Rust": "code a.rs",
	"Swift package layout": "code a.swift",
	"Next.js migration": "web next.config.js",
	"Node 22 upgrade": "code .node-version",
	"Node server crash": "bug-report",
	"Node diagram": "account-tree",
	"Python script for invoices": "code a.py",
	"C# API client": "code a.cs",
	"C++ memory leak": "code a.cpp",
	".NET upgrade": "code a.csproj",
	"TypeScript errors": "code a.ts",
	"Postgres backup": "database a.pgsql",
	"SQL query optimization": "database a.sql",
	"Redis caching": "database",
	"Kubernetes cluster upgrade": "deployed-code chart.yaml",
	"Terraform modules": "cloud a.tf",
	"Tailwind config": "palette tailwind.config.js",
	"Vitest setup": "science vitest.config.ts",
	"Playwright tests": "science",
	"Claude prompt ideas": "smart-toy claude.md",
	"npm publish": "package-2 .npmrc",
	"ESLint rules": "code .eslintrc",
	"GitHub Actions workflow": "call-split",
	"Merge conflicts": "merge",
	"Pull request template": "merge",
	"CI pipeline": "account-tree",
	"Add dark mode": "dark-mode",
	"Dark theme for the site": "palette",
	"Session icons": "image",
	"Settings page layout": "view-sidebar",
	"API docs": "api",
	"Write docs": "menu-book",
	"Refactor auth middleware": "lock",
	"Rename variables": "edit",
	"Clean up old branches": "call-split",
	"Improve database performance": "database",
	"Add support for webhooks": "api",
	"Dashboard charts": "dashboard",
	"Email notifications": "mail",
	"Search autocomplete": "search",
	"Payment form": "credit-card",
	"Stripe subscriptions": "credit-card",
	"Checkout the new branch": "call-split",
	"Upload images": "image",
	"Translate to German": "translate",
	"Learn Spanish": "translate",
	"Machine learning course": "neurology",
	"LLM evaluation": "neurology",
	"Trip to Japan": "flight",
	"Book a flight": "flight",
	"Meal plan": "restaurant",
	"Bread recipe": "bakery-dining",
	"Tax return": "account-balance",
	"Budget 2025": "savings",
	"Garden ideas": "potted-plant",
	"Workout routine": "fitness-center",
	"Birthday gift for mom": "celebration",
	"Job interview prep": "person-search",
	"Resume review": "visibility",
	"Blog post draft": "newspaper",
	"Podcast editing": "mic",
	"Home renovation": "home",
	"Buy a car": "directions-car",
	"Weather widget": "partly-cloudy-day",
	"Chess engine": "chess",
	"Music playlist": "music-note",
	"Meeting notes": "calendar-month",
	"Roadmap Q3": "flag",
	"Standup summary": "calendar-month",
	"Wedding speech": "favorite",
	"Rental contract": "apartment",
	"Learn guitar": "music-note",
	"Dog training": "pets",
	"Address review comments": "visibility",
	"Syntax tree": "code",
	"Contested documents": "description",
	"Swift 6 concurrency": "code a.swift",
	"Unity shader for water": "water-drop",
	"Team unity day": "group",
	"A bun for lunch": "restaurant",
	"bun install fails": "package-2 bun.lockb",
	"log in with Google": "lock",
	"Sign up page": "lock",
	"To-do list": "checklist",
	"Plan the sprint": "view-kanban",
	"Sprint retro": "view-kanban",
	"Kitchen upgrade": "package-2",
	"JSON to CSV": "data-object a.json",
	"Weekly report": "event-repeat",
	"Data import": "download",
	Notes: "note-stack",
};

/** Too little, or a word that means something else here. */
const NONE = [
	"A swift answer",
	"Next steps",
	"main",
	"New session",
	"test1",
	"Update stuff",
	"Make it look like the old one",
	"Look around",
	"Hello world",
	"Run it again",
	"Change the text",
	"Third party things",
	"Resume where we left off",
	"Push to main",
	"Trailing commas",
	"Space between cards",
	"Train a model",
	"Thread pool size",
	"Event bus",
	"Environment variables",
	"constructor",
	"The rest of it",
	"Quick question",
	"What is this?",
	"Boarding pass",
	"Caring for others",
	"Feeding times",
	"Untitled",
	"wip",
	"おはよう",
	"100%",
	"Next 15 minutes",
	"Yarn for a scarf",
	"Explore options",
	"Status",
	"Follow-up",
	"Help",
	"Part 2",
	"Bus to work",
];

it("takes a session's icon from what its name says", () => {
	for (const [name, expected] of Object.entries(EXPECTED)) {
		const { icon, files } = suggestionFor(name) ?? assert.fail(name);
		assert.equal([icon, ...files.slice(0, 1)].join(" "), expected, name);
	}
});

it("suggests nothing where a name doesn't say", () => {
	for (const name of ["", ...NONE]) assert.equal(suggestionFor(name), undefined, name);
});

it("has a drawing for each icon, and each word once", () => {
	assert.deepEqual(
		Object.keys(LINE_DRAWINGS),
		ICON_WORDS.map(([id]) => id),
	);
	const technologies = TECHNOLOGIES.flatMap(({ words }) => words.split(" "));
	const words = [...ICON_WORDS.flatMap(([, , own]) => own.split(" ")), ...technologies];
	assert.deepEqual(
		words.filter((word, at) => words.indexOf(word) !== at),
		[],
	);
	assert.deepEqual(
		[...QUIET].filter((word) => !words.includes(word)),
		[],
	);
	assert.deepEqual(
		TECHNOLOGIES.filter(({ icon }) => !(icon in LINE_DRAWINGS)),
		[],
	);
	assert.deepEqual(
		Object.values(PLAIN).filter((word) => !technologies.includes(word)),
		[],
	);
});

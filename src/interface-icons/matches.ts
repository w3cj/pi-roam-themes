// Which of VS Code's icons stands for each of Pi Roam's: what VS Code itself shows for the same thing, not what looks
// most alike. Pi Roam's are Material Symbols, by their names in Elanor's icon package.

/**
 * VS Code's names for each icon, the best first. A set is asked for each in turn; when it has none of them, the first
 * one's own drawing is used, so an older set never leaves a gap.
 */
export const MATCHES: Readonly<Record<string, readonly [string, ...string[]]>> = {
	add: ["add"],
	// Home, whose tiles it shows, and the list of apps.
	apps: ["layout"],
	archive: ["archive"],
	"arrow-back": ["arrow-left"],
	"arrow-downward": ["arrow-down"],
	"arrow-upward": ["arrow-up"],
	"auto-awesome": ["sparkle"],
	bolt: ["zap"],
	// The tools an agent uses.
	build: ["tools", "wrench"],
	"calendar-month": ["calendar"],
	// Branches and forked agents.
	"call-split": ["git-branch", "source-control"],
	"chat-bubble": ["comment"],
	check: ["check"],
	"chevron-left": ["chevron-left"],
	"chevron-right": ["chevron-right"],
	close: ["close"],
	"close-small": ["close"],
	cloud: ["cloud"],
	// Away from the server, and on the way back.
	"cloud-off": ["debug-disconnect"],
	"cloud-sync": ["sync"],
	code: ["code"],
	compress: ["fold"],
	computer: ["device-desktop", "vm"],
	"content-copy": ["copy"],
	"data-object": ["json"],
	delete: ["trash"],
	description: ["file"],
	"dock-to-left": ["layout-sidebar-right"],
	"dock-to-right": ["layout-sidebar-left"],
	download: ["download", "desktop-download"],
	draft: ["file"],
	draw: ["edit"],
	edit: ["edit"],
	"edit-square": ["edit"],
	error: ["error"],
	"expand-less": ["chevron-up"],
	"expand-more": ["chevron-down"],
	"filter-list": ["list-filter", "filter"],
	"fit-screen": ["screen-full"],
	folder: ["folder"],
	"folder-open": ["folder-opened"],
	forum: ["comment-discussion"],
	group: ["organization"],
	history: ["history"],
	home: ["home"],
	image: ["file-media"],
	inbox: ["inbox"],
	info: ["info"],
	"ink-eraser": ["eraser"],
	keep: ["pin"],
	"keep-off": ["unpin", "pinned"],
	key: ["key"],
	keyboard: ["keyboard", "record-keys"],
	"keyboard-arrow-down": ["chevron-down"],
	"keyboard-arrow-left": ["chevron-left"],
	"keyboard-arrow-right": ["chevron-right"],
	"keyboard-arrow-up": ["chevron-up"],
	// Ports made reachable, as "settings-ethernet".
	lan: ["radio-tower"],
	layers: ["layers"],
	link: ["link"],
	lock: ["lock"],
	logout: ["sign-out"],
	memory: ["chip", "circuit-board"],
	menu: ["menu", "three-bars"],
	"menu-book": ["book"],
	monitoring: ["graph-line", "pulse"],
	"more-horiz": ["ellipsis", "more"],
	"move-up": ["move"],
	// A model provider without a logo, as a model has it.
	neurology: ["sparkle"],
	"open-in-full": ["screen-full"],
	"open-in-new": ["link-external"],
	person: ["account", "accounts-view-bar-icon"],
	"person-add": ["person-add"],
	// A row that takes someone out of a group, and says so.
	"person-remove": ["remove"],
	// Only ever an MCP server's.
	"plug-connect": ["mcp", "plug"],
	policy: ["shield"],
	public: ["globe"],
	"published-with-changes": ["sync"],
	redo: ["redo"],
	refresh: ["refresh"],
	reply: ["reply"],
	"restart-alt": ["debug-restart"],
	search: ["search", "search-view-icon"],
	settings: ["settings-gear", "gear", "settings-view-bar-icon"],
	"settings-ethernet": ["radio-tower"],
	// Plugins.
	shapes: ["extensions", "extensions-view-icon"],
	"smart-toy": ["robot", "hubot"],
	// An agent's steps.
	steps: ["list-ordered"],
	stop: ["debug-stop"],
	"stop-circle": ["stop-circle"],
	// What comes from above.
	"subdirectory-arrow-right": ["indent"],
	"task-alt": ["pass"],
	terminal: ["terminal"],
	title: ["text-size"],
	unarchive: ["unarchive"],
	undo: ["discard"],
	"upload-file": ["cloud-upload"],
	// Side by side is what VS Code calls horizontal.
	"view-agenda": ["split-vertical"],
	"view-column-2": ["split-horizontal"],
	visibility: ["eye"],
	"visibility-off": ["eye-closed"],
	warning: ["warning"],
	"zoom-in": ["zoom-in"],
	"zoom-out": ["zoom-out"],
};

/** Those VS Code has nothing for that means the same: they stay Pi Roam's. */
export const UNMATCHED: readonly string[] = ["broken-image", "how-to-vote", "keyboard-command-key"];

/**
 * The icons Pi Roam draws itself, by how their drawing begins: the sidebar's switch for what it shows, in three steps, by
 * VS Code's layers with one, two and all three of them. `scripts/make-codicons.ts` cuts those.
 */
export const LAYERS: Readonly<Record<string, string>> = {
	"M480 -216L144 -480": "layers-one",
	"M480 -312L144 -576": "layers-two",
	"M480 -394L180 -630": "layers",
};

/** "Invite people", of a circle and two lines, of which this is the first. */
export const INVITE = "M207.5-167.5H132.5A347.5";

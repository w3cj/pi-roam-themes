// A made-up theme with what real ones do that is hard to show: a strong border meant for a few edges, a focus mark hidden
// in the background, and faded colours.
export const ABYSS = {
	name: "Abyss Walk",
	colors: {
		"editor.background": "#000000",
		"editor.foreground": "#8890a0",
		foreground: "#ffffff90",
		focusBorder: "#000000",
		"panel.border": "#1c5040",
		"sideBar.border": "#1c5040",
		"editorGroup.border": "#00ff8844",
		"input.border": "#ffffff10",
		"sideBar.background": "#000000",
		"editorWidget.background": "#101418",
		"menu.background": "#101418",
		"input.background": "#000000",
		"list.inactiveSelectionBackground": "#101418",
		"list.activeSelectionForeground": "#ffffff",
		"textLink.foreground": "#70c8b0",
		"button.background": "#6a78b050",
		"terminal.ansiRed": "#ff5a66",
		"terminal.ansiGreen": "#b8e080",
	},
	tokenColors: [
		{ scope: ["comment"], settings: { foreground: "#505050" } },
		{ scope: "string", settings: { foreground: "#f050e0" } },
		{ scope: "keyword, storage.type", settings: { foreground: "#2080f0" } },
		{ scope: "constant.numeric", settings: { foreground: "#f0f020" } },
		{ scope: "entity.name.function", settings: { foreground: "#70f020" } },
		{ scope: "entity.name.type", settings: { foreground: "#f08020" } },
	],
};

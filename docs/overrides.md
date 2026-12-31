# Your own colors

Change single colors of a theme, in the form of VS Code's settings. Under **Settings → Preferences → Themes → Edit
current theme**, write for example:

```jsonc
{
	"workbench.colorCustomizations": {
		// In every theme.
		"editor.background": "#101010",
		// In one theme, by its name.
		"[Dracula Theme]": {
			"terminal.ansiRed": "#ff6e6e",
		},
	},
	"editor.tokenColorCustomizations": {
		"comments": "#7f848e",
	},
}
```

![Changing a theme's colors as JSON beside a session, with color names suggested](images/colors.png)

**Load Current Theme JSON** writes all the colors of the theme in use, for that theme alone, to change from there. What you
wrote stays. Nothing looks different until you change one and press **Save**. A color that would change something just by
being written is a comment: remove its slashes to use it.

- The editor offers names, your themes and colors as you type, or with Control+Space, and says what each is for. The square
  before a color opens a color picker. Tab indents: to leave with Tab, press Control+M first.
- They need a theme in use: Pi Roam's own colors can't be changed this way.
- A color for one theme wins over the same one for all. The name is the theme's, as the page of its mode lists it; capitals don't
  matter. `[Nord][Dracula Theme]` is for two.
- Colors are `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`. They are used as you write them, also where that is hard to read.
  A see-through one is mixed with what lies behind it.
- The theme itself isn't changed. Take a color away, and the theme's own is back.
- What is worked out from a color follows it, such as a button under the pointer. Parts that have the page's background or
  text color follow those two.
- Names and values that can't be used are underlined, and listed under the text. The rest still works.

## Colors of the page

In `workbench.colorCustomizations`. The names are VS Code's, but for the three marked with a star, which it has no single
one for. Those marked Styles show only in plugins that draw them, such as
[Pi Roam Styles](https://github.com/w3cj/pi-roam-styles).

| Name                                                                                                                                                                                                                          | What it colors                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `editor.background`                                                                                                                                                                                                           | The page                                        |
| `foreground`                                                                                                                                                                                                                  | Text                                            |
| `editor.foreground`                                                                                                                                                                                                           | Plain code                                      |
| `descriptionForeground`                                                                                                                                                                                                       | Quiet text                                      |
| `textLink.foreground`                                                                                                                                                                                                         | Links, and what is switched on                  |
| `textButton.foreground` ★                                                                                                                                                                                                     | Buttons that are only text                      |
| `button.background`                                                                                                                                                                                                           | Buttons                                         |
| `button.foreground`                                                                                                                                                                                                           | Text on buttons                                 |
| `fill.secondary` ★                                                                                                                                                                                                            | Code blocks, labels, quiet buttons and messages |
| `menu.background`                                                                                                                                                                                                             | Menus, popups and the band behind tabs          |
| `menu.selectionBackground`                                                                                                                                                                                                    | A menu's selected row (Styles)                  |
| `panel.border`                                                                                                                                                                                                                | Lines                                           |
| `focusBorder`                                                                                                                                                                                                                 | The outline of what has the keyboard's focus    |
| `errorForeground`                                                                                                                                                                                                             | Errors                                          |
| `editorWarning.foreground`                                                                                                                                                                                                    | Warnings                                        |
| `editorInfo.foreground`                                                                                                                                                                                                       | Information                                     |
| `successForeground` ★                                                                                                                                                                                                         | Success, and added lines                        |
| `list.activeSelectionBackground`                                                                                                                                                                                              | The selected row                                |
| `list.activeSelectionForeground`                                                                                                                                                                                              | Titles, and the selected row's text (Styles)    |
| `list.hoverBackground`                                                                                                                                                                                                        | The row under the pointer                       |
| `sideBar.background`                                                                                                                                                                                                          | Behind a sidebar's list (Styles)                |
| `sideBar.foreground`                                                                                                                                                                                                          | A sidebar's text (Styles)                       |
| `sideBarTitle.foreground`                                                                                                                                                                                                     | A sidebar's title (Styles)                      |
| `sideBarSectionHeader.foreground`                                                                                                                                                                                             | The headings in a sidebar (Styles)              |
| `editorGroupHeader.tabsBackground`                                                                                                                                                                                            | Behind the tabs (Styles)                        |
| `input.background`                                                                                                                                                                                                            | Text fields (Styles)                            |
| `input.border`                                                                                                                                                                                                                | The border of text fields (Styles)              |
| `chat.requestBubbleBackground`                                                                                                                                                                                                | Your messages (Styles)                          |
| `textPreformat.background`                                                                                                                                                                                                    | Behind inline code (Styles)                     |
| `textPreformat.foreground`                                                                                                                                                                                                    | Inline code (Styles)                            |
| `terminal.background`                                                                                                                                                                                                         | Terminals                                       |
| `terminal.foreground`                                                                                                                                                                                                         | Text in terminals                               |
| `terminalCursor.foreground`                                                                                                                                                                                                   | The cursor in terminals                         |
| `terminal.selectionBackground`                                                                                                                                                                                                | What is selected in terminals                   |
| `terminal.ansiBlack`, `terminal.ansiRed`, `terminal.ansiGreen`, `terminal.ansiYellow`, `terminal.ansiBlue`, `terminal.ansiMagenta`, `terminal.ansiCyan`, `terminal.ansiWhite`                                                 | Black, red and so on in terminals               |
| `terminal.ansiBrightBlack`, `terminal.ansiBrightRed`, `terminal.ansiBrightGreen`, `terminal.ansiBrightYellow`, `terminal.ansiBrightBlue`, `terminal.ansiBrightMagenta`, `terminal.ansiBrightCyan`, `terminal.ansiBrightWhite` | The same, bright                                |

## Colors of code

In `editor.tokenColorCustomizations`.

| Name        | What it colors                               |
| ----------- | -------------------------------------------- |
| `comments`  | Comments                                     |
| `strings`   | Text in quotes                               |
| `keywords`  | Words of the language, such as if and return |
| `numbers`   | Numbers                                      |
| `types`     | Names of types                               |
| `functions` | Names of functions                           |
| `variables` | Names of variables                           |

VS Code's finer rules (`textMateRules`) aren't used, as Pi Roam has one color for each.

# Edit current theme

Change single colors of a theme, in the form of VS Code's settings: **Settings → Themes → Edit current theme**. All the colors of the theme in use are there. Change one and press **Save**.

![Changing a theme's colors as JSON beside a session, with color names suggested](images/colors.png)

- Only what you change is saved, marked by a line before it. Put the old color back or delete the line, and the theme's own
  is back. **Reset** takes all your changes away.
- A color that would change others too is a comment: remove its slashes to use it.
- You can also write colors for every theme, or for another by its name:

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

- The editor offers names, your themes and colors as you type, or with Control+Space, and says what each is for. The square
  before a color opens a color picker. Tab indents: to leave with Tab, press Control+M first.
- They need a theme in use. To change Pi Roam's own colors, [create a theme](#your-own-themes) from them.
- A color for one theme wins over the same one for all. The name is the theme's, as the page of its mode lists it; capitals don't
  matter. `[Nord][Dracula Theme]` is for two.
- Colors are `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa`. They are used as you write them, also where that is hard to read.
  A see-through one is mixed with what lies behind it.
- What is worked out from a color follows it, such as a button under the pointer. Parts that have the page's background or
  text color follow those two.
- Names and values that can't be used are underlined, and listed under the text. The rest still works.

## Your own themes

**Create theme** makes one from any theme you have, with your changes to it, or from Pi Roam's own dark or light colors. It is in
use at once, for the mode of what it started from, and **Edit current theme** opens with all its colors.

- A theme of yours is changed itself: **Save** puts the new colors into it. That also goes for themes an agent made for you,
  and for those installed from a file, JSON or a link to one, which are in no catalog.
- Colors you wrote for every theme still win over it, and stay where they are.
- Removing a theme of yours asks first, as it can't be installed again.

Under **Or ask an agent**, say what it should be like. **Write to agent** puts that into the message box of your session, or of a
new one. Nothing is sent until you send it. With [Styles](https://github.com/w3cj/pi-roam-styles) on, it can ask for a matching
preset too.

## Share theme

Once you have changed the theme in use, or if it is your own, **Share theme** is under **Edit current theme**, and on that page. It has the whole
theme with your changes as JSON, to copy or download. Send that to someone, or put it in a
[GitHub gist](https://gist.github.com) and send the link.

They install it with [**Install theme from link, file or JSON**](installing-themes.md#install-from-a-link-file-or-json), and see the
same colors as you.

- Colors for every theme are in it. Your changes to other themes aren't.
- The last part of the JSON, `piRoamThemes.otherColors`, has the few colors without a name in the tables below. It is only
  for installing a theme, and does nothing in **Edit current theme**.
- The text of **Edit current theme** can be installed the same way. Each `[theme]` in it becomes a theme. It lacks those few
  colors, so they come from your theme of that name, or are worked out from the others. So are any you leave out.

## Colors of the page

In `workbench.colorCustomizations`. The names are VS Code's, but for the three marked with a star, which it has no single
one for. Those marked Styles show only in plugins that draw them, such as
[Styles](https://github.com/w3cj/pi-roam-styles).

| Name                                                                                                                                                                                                                          | What it colors                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `editor.background`                                                                                                                                                                                                           | The page                                                              |
| `foreground`                                                                                                                                                                                                                  | Text                                                                  |
| `editor.foreground`                                                                                                                                                                                                           | Plain code                                                            |
| `descriptionForeground`                                                                                                                                                                                                       | Quiet text                                                            |
| `textLink.foreground`                                                                                                                                                                                                         | Links, and what is switched on                                        |
| `textButton.foreground` ★                                                                                                                                                                                                     | Buttons that are only text                                            |
| `button.background`                                                                                                                                                                                                           | Buttons                                                               |
| `button.foreground`                                                                                                                                                                                                           | Text on buttons                                                       |
| `fill.secondary` ★                                                                                                                                                                                                            | Code blocks, labels, quiet buttons and messages                       |
| `menu.background`                                                                                                                                                                                                             | Menus and popups. Behind the tabs too, where Styles doesn't draw them |
| `menu.selectionBackground`                                                                                                                                                                                                    | A menu's selected row (Styles)                                        |
| `panel.border`                                                                                                                                                                                                                | Lines                                                                 |
| `focusBorder`                                                                                                                                                                                                                 | The outline of what has the keyboard's focus                          |
| `errorForeground`                                                                                                                                                                                                             | Errors                                                                |
| `editorWarning.foreground`                                                                                                                                                                                                    | Warnings                                                              |
| `editorInfo.foreground`                                                                                                                                                                                                       | Information                                                           |
| `successForeground` ★                                                                                                                                                                                                         | Success, and added lines                                              |
| `list.activeSelectionBackground`                                                                                                                                                                                              | The selected row                                                      |
| `list.activeSelectionForeground`                                                                                                                                                                                              | Titles, and the selected row's text (Styles)                          |
| `list.hoverBackground`                                                                                                                                                                                                        | The row under the pointer                                             |
| `sideBar.background`                                                                                                                                                                                                          | Behind a sidebar's list (Styles)                                      |
| `sideBar.foreground`                                                                                                                                                                                                          | A sidebar's text (Styles)                                             |
| `sideBarTitle.foreground`                                                                                                                                                                                                     | A sidebar's title (Styles)                                            |
| `sideBarSectionHeader.foreground`                                                                                                                                                                                             | The headings in a sidebar (Styles)                                    |
| `editorGroupHeader.tabsBackground`                                                                                                                                                                                            | The band behind the tabs (Styles)                                     |
| `input.background`                                                                                                                                                                                                            | Text fields (Styles)                                                  |
| `input.border`                                                                                                                                                                                                                | The border of text fields (Styles)                                    |
| `chat.requestBubbleBackground`                                                                                                                                                                                                | Your messages (Styles)                                                |
| `textPreformat.background`                                                                                                                                                                                                    | Behind inline code (Styles)                                           |
| `textPreformat.foreground`                                                                                                                                                                                                    | Inline code (Styles)                                                  |
| `terminal.background`                                                                                                                                                                                                         | Terminals                                                             |
| `terminal.foreground`                                                                                                                                                                                                         | Text in terminals                                                     |
| `terminalCursor.foreground`                                                                                                                                                                                                   | The cursor in terminals                                               |
| `terminal.selectionBackground`                                                                                                                                                                                                | What is selected in terminals                                         |
| `terminal.ansiBlack`, `terminal.ansiRed`, `terminal.ansiGreen`, `terminal.ansiYellow`, `terminal.ansiBlue`, `terminal.ansiMagenta`, `terminal.ansiCyan`, `terminal.ansiWhite`                                                 | Black, red and so on in terminals                                     |
| `terminal.ansiBrightBlack`, `terminal.ansiBrightRed`, `terminal.ansiBrightGreen`, `terminal.ansiBrightYellow`, `terminal.ansiBrightBlue`, `terminal.ansiBrightMagenta`, `terminal.ansiBrightCyan`, `terminal.ansiBrightWhite` | The same, bright                                                      |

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

# Development

How the plugin works, and how to run it from a folder.

## Run it

Needs Node 26.15.1 or later and pnpm.

```sh
pnpm install --ignore-scripts
pnpm check       # TypeScript, oxlint, oxfmt, pi-roam plugin check
pnpm test        # unit tests, with every theme Shiki bundles
pnpm test:page   # in a real browser; needs Chrome or Chromium
```

To use your copy, add its folder on Pi's Plugins page. After an edit, press **Apply** there.

## How it works

| Where                                                               | What                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/convert/`                                                      | Reads a VS Code theme and makes a palette of 25 colors, and the colors for terminals and for other plugins. Each tries VS Code's keys in order, then is worked out from the others. Text too faint to read is moved toward black or white. |
| `src/install/`                                                      | Reads the themes behind a link, on the server: the page may not reach other sites. It asks only the Marketplace and GitHub, with limits on time and size.                                                                                  |
| `src/browse/`                                                       | Find more themes: the cards and their lists, and the server's side that asks vscodethemes.com and keeps its answers.                                                                                                                       |
| `src/library/`                                                      | The themes a person has and the ones picked, saved as preferences.                                                                                                                                                                         |
| `src/apply/`                                                        | Turns a palette into Pi Roam's color tokens and puts them on every page, before the first paint.                                                                                                                                           |
| `src/terminal/`                                                     | Puts the theme's terminal colors in Pi Roam's terminals (below).                                                                                                                                                                           |
| `src/overrides/`                                                    | The person's own colors over a theme's ([Edit current theme](colors.md)), laid over it each time the page's colors are made.                                                                                                               |
| `src/icons/`                                                        | File icons: reads and stores sets on the server, and draws them on the page (below).                                                                                                                                                       |
| `src/interface-icons/`                                              | Interface icons: another drawing for Pi Roam's own icons (below).                                                                                                                                                                          |
| `src/row-icons/`                                                    | Icons of sessions and projects in the coding app's sidebar: the picker, the suggestions, and the drawing (below).                                                                                                                          |
| `src/json/`                                                         | Reads JSON with comments, keeping where each value is.                                                                                                                                                                                     |
| `src/settings/`                                                     | The settings, as a section and as a tab beside the chat: a page for each kind, by its address (below), and the two pickers in Preferences.                                                                                                 |
| `src/palette.ts`, `src/color.ts`, `src/names.ts`, `src/messages.ts` | What the features share.                                                                                                                                                                                                                   |
| `src/plugin.ts`, `src/server.ts`, `src/web.tsx`                     | The plugin's entry files, which Pi Roam finds by name.                                                                                                                                                                                     |

Themes are saved as JSON in the preferences of each person's account. A theme is saved as its colors, not as CSS, so a
better `src/apply/css.ts` improves themes already installed.

Pi Roam's color tokens (`--semantic-color-*`) aren't a promised API. An update may rename some:
`test/apply/css.test.ts` says which.

## The settings' pages

The section's address is `themes`, which other plugins may open. After it comes the page: `dark`, `light`, `create`,
`colors`, `share`, `file-icons`, `interface-icons`, `add` or `add-icons` (`src/settings/view-route.ts`). The tab beside a chat has the same pages. The first
page only reads what is saved: nothing on it may ask another site.

## Colors for other plugins

Pi Roam has fewer color tokens than a VS Code theme has colors. The others are on the page as custom properties, on the
root element, in the same mode as the theme. Themes itself draws nothing with them, so they change nothing on their own.

They are a promise to other plugins: a name is not taken away, and its meaning stays. Read each with a fallback, as in
`var(--cj-themes-text, var(--semantic-color-text-primary))`: there is none with the plugin off, or in a mode without a theme.

| Property                                              | What it colors                                                              |
| ----------------------------------------------------- | --------------------------------------------------------------------------- |
| `--cj-themes-text`                                    | The interface's text, often quieter than code                               |
| `--cj-themes-text-sidebar`                            | Text in a sidebar                                                           |
| `--cj-themes-text-quiet`                              | Descriptions, times. Not for a menu's selected row                          |
| `--cj-themes-text-strong`                             | Titles, and the selected row or tab                                         |
| `--cj-themes-heading-sidebar`                         | A sidebar's title                                                           |
| `--cj-themes-heading-section`                         | The headings of a sidebar's sections                                        |
| `--cj-themes-row-selected`                            | The fill of a list's selected row                                           |
| `--cj-themes-row-hover`                               | The fill of the row under the pointer                                       |
| `--cj-themes-menu-selected`                           | The fill of a menu's selected row, on `--semantic-color-background-surface` |
| `--cj-themes-input`                                   | The fill of a text field                                                    |
| `--cj-themes-input-border`                            | Its border                                                                  |
| `--cj-themes-bubble`                                  | The fill of a person's message                                              |
| `--cj-themes-code`                                    | Inline code                                                                 |
| `--cj-themes-code-background`                         | Its fill                                                                    |
| `--cj-themes-tab-band`                                | Behind the tabs                                                             |
| `--cj-themes-sidebar`                                 | Behind a sidebar's list                                                     |
| `--cj-themes-line`                                    | Borders and dividers, fainter than Pi Roam's                                |
| `--cj-themes-terminal-background`                     | A terminal's background                                                     |
| `--cj-themes-terminal-foreground`                     | Its text                                                                    |
| `--cj-themes-terminal-cursor`                         | Its cursor                                                                  |
| `--cj-themes-terminal-selection`                      | Behind its selected text                                                    |
| `--cj-themes-terminal-0` to `--cj-themes-terminal-15` | Its 16 ANSI colors, as the theme has them                                   |

All are opaque. The four texts have a contrast of 4.5 or more on the page and on the fills above, but for inline code's, which
is for its own text, and the one named.

## Color overrides, for other plugins

A person's [own colors](colors.md) can be read and changed by other plugins too. This is a promise as well.

- They are the preference `cj.themes.color-overrides`, version 1: a text of at most 100,000 characters, empty at first.
  Read and write it through `MyPreferences` of `@earendil-works/pi-roam/v1/preferences`. Its `current.version` is 0 while
  Themes is off.
- The text is a JSON object, in which comments and trailing commas are allowed, with the names
  `workbench.colorCustomizations` and `editor.tokenColorCustomizations`. Change only the value of the one you mean, and
  leave the rest of the text as it is: the comments are the person's.
- On the page, the registry `cj.themes.override-checker`, version 1, has the following. It has no value while Themes is off.
   - `check(text)`: what in a text isn't used. Each has its `line`, `from` and `to` (its place in the text), and a `text` as
     message data.
   - `useThemeName()`, a hook: the name of the theme in use (`undefined`: there is none).
   - `useShape()`, a hook: what the text can say, for an editor to offer and explain. Its form is `Group` in
     `src/json-editor/shape.ts`: plain data, with each name, what it is for, facts about it, and the values to offer.

`src/overrides/contract.ts` has both.

## Sharing a theme

`src/share/` writes a theme as a text (`shared-text.ts`) and makes a theme of one (`read-shared.ts`). The text has the names
of `src/overrides/keys.ts` that can be set without changing another color, and under `piRoamThemes.otherColors` each color
those don't say. `test/share/share.test.ts` checks that nothing gets lost.

## Words

One word for each idea, the same in Styles and Themes:

| Word            | Means                                             |
| --------------- | ------------------------------------------------- |
| Theme           | Colors                                            |
| Preset          | A named set of styles, built in or one's own      |
| Changes         | What a person changed on top of a preset or theme |
| Install         | Get a theme or icons                              |
| Import          | Get a preset                                      |
| Download        | Get a font, or save a file                        |
| Use, In use     | Turn on, is on                                    |
| Preview         | See it before using it                            |
| Save            | Keep edits                                        |
| Discard         | Drop edits that aren't saved                      |
| Reset           | Drop saved changes                                |
| Remove          | Take out of a list. Never delete or uninstall     |
| Share           | Give to other people                              |
| Show            | Let an agent see                                  |
| Pi Roam Default | As Pi Roam comes                                  |
| Pi Roam, Pi     | The app, and a person's own server                |

- Capitals only at the start and in names. American spelling.
- Labels and short hints have no full stop. Errors, notes and questions' texts do.
- "…" is for menu items and buttons that open something more, not for rows.

## The agents' tools

- `src/worker.ts` gives them, with a switch each (`src/agent/contract.ts`), in one namespace behind code mode. In every
  request there is only its line (`DESCRIPTION` in `src/agent/words.ts`), and what the tools tell is made from the
  settings' own tables and words.
- A person's preferences can't be reached from a session. So a tool that changes something raises a request for the person
  alone (`src/agent-asks/`), and its call sleeps until they answer. The card (`src/agent/ask-form.tsx`) is on their own page:
  a press works out the change from what they have then (`src/agent/changes.ts`), saves it as them, and answers what they have.
- The person is who wrote the newest message that isn't from this session's own agents. If that is no person, the tool
  refuses.
- After three minutes the call goes on without an answer. The card stays for a day.
- `src/agent-asks/` is the same in Styles and Themes: change both. So is `src/ask-agent/`, which puts a request from the
  settings into the message box: a part in every message box (`composerPart`) writes it there, and the person sends it.

## The JSON editor

`src/json-editor/` is CodeMirror with what JSON with comments needs, for **Edit current theme** and Styles. It knows
nothing of either: it gets a text, its mistakes and a shape (`shape.ts`).

- Styles has the same folder. `test/json-editor/same.test.ts` compares the two where both projects lie side by side:
  change both.
- It is drawn in a shadow root, as the page's security rules refuse the style elements CodeMirror adds. Its lists are in a
  popover there, so nothing cuts them off, and they still belong to the dialog around them.
- It reads the text with a few lines of its own (`tokens.ts`), as CodeMirror's JSON has no comments or trailing commas.
- A plugin can't load code later: Pi Roam's build refuses `import()`. So the editor is in the page from the start, with
  about 377 KB (123 KB compressed).
- It is as high as its column leaves it, and scrolls. A page with one is as high as what holds it (`full` in
  `themes-section.module.css`), so its buttons stay in view.
- A long line goes on under its own indent and a little further in (`wrap.ts`). It breaks after spaces only, unless a word
  is longer than the line.
- `use-filled.ts` shows more than is saved: the theme's colors are filled in, and only what the person changes is kept
  (`src/overrides/fill.ts`). Their lines are marked (`own-lines.ts`).
- What each color is for is in `src/messages.ts` and `docs/colors.md`, which a test compares.

## File icons

- **Installing** (`package.ts`, `pack.ts`) downloads the extension's published package, reads the icon theme's manifest,
  and makes one value of it: the maps from names to icons, and every icon in use. Limits: 30 MB for the package, 300 KB
  for an icon, 20 MB and 6,000 icons for a set.
- **Storing** (`store.ts`): two tables. One has the sets of each person, the other the files, compressed, once for each
  hash of their content. The files go with the last person who has them. Only the set picked is a preference.
- **Looking up** (`lookup.ts`, `languages.ts`) is done on the server, in VS Code's order.
- **Drawing** (`drawer.ts`): the page watches for files, asks the server for the icons of the names it hasn't seen, and
  adds rules to one style sheet. A rule gives a row its icon as a custom property, and a few fixed rules (`css.ts`) draw
  it on Pi Roam's own icon, at that icon's size. A new place for icons needs a line there and one in `page-files.ts`.
- The last icons seen, up to 600,000 characters, stay in the browser's `localStorage`, so the next page starts with them.
- Icons come over the page's signed-in link and are put in the CSS as `data:` URLs. There is no HTTP route for them: CSS
  can't send a sign-in, so a route would have to be open to everyone. An SVG in CSS can't run scripts or load anything.
- Icons that are characters of a font are drawn to a picture once (`icon-url.ts`).

The selectors are of Pi Roam's markup, which isn't a promised API. If it changes, files have Pi Roam's icons again.
With 2,000 different names on the screen, far more than usual, styling them all took about 100 ms instead of 35 ms in
Chrome.

## Interface icons

Pi Roam's icons are Material Symbols without a name on the page: each is known by how its path begins.

- **The table** (`matches.ts`) says which of VS Code's icons stands for each. `drawings.ts` has the starts and VS Code's
  drawings, written by `scripts/make-codicons.ts`: its head says how to run it. The unit test compares both with the
  installed Pi Roam. When it redraws an icon or uses a new one, the test fails and names it.
- **Icons Pi Roam draws itself**, not from its icon package: the sidebar's switch and "Invite people". They are known by
  their drawing too, which `matches.ts` has.
- **Sessions** follow the set as well. `session-matches.ts` has their icons that Pi Roam doesn't use: by what VS Code's
  mean, or by how one of them looks, for which a set isn't asked. An icon without a match keeps its own drawing, larger and
  of finer lines, to go with the others (`src/row-icons/line-url.ts`).
- **Drawing** (`css.ts`): one rule for each icon gives the same path another drawing, with CSS's `d`. Size, color, turning
  and fading stay Pi Roam's. File icons and session icons lie over it. Safari takes `d` but draws nothing with it: there
  the rules find the `svg` with `:has()` and make it a mask.
- **Sets** are installed and stored as file icon sets are (`src/icons/`), with `interface:` before their name. Their fonts
  are read on the server (`font-outlines.ts`: TrueType, plain, as WOFF or as WOFF2) and kept as paths, only for the names in
  the two tables. One installed before a name was added has VS Code's own there until it is installed again. Fonts of
  other kinds can't be read: their icons are VS Code's.
- With forced colors the page keeps Pi Roam's icons.

With 4,000 icons on the page, styling them all took about 85 ms instead of 75 ms in Chrome, and 150 ms the way for
Safari. A message being written costs no more than before.

## Session and project icons

- **Saved** in tables of their own (`store.ts`), by person and session or project, at most 1,000 for each person: the
  oldest goes, as Pi Roam tells plugins nothing of a deleted session. An icon from a set is saved as a picture, once for
  each content, so it stays when the set is removed.
- **Built-in icons** are drawings of Google's Material Symbols, the family Pi Roam's own are from. `icon-words.ts` lists
  them with their words, for names and for the picker's search. `scripts/make-line-icons.ts` writes the drawings, and lists
  Google's own words for each, to pick from. A picked one is saved by its `id`: don't change or remove one.
- **Suggestions** (`suggest.ts`) go by whole words, their plurals and their forms in -ing and -ed. What a session is (a bug,
  a release) wins over a technology, that over a topic, and that over what is done; else the first word does. A wrong
  icon is worse than the bubble, so a word with two meanings isn't listed. They are worked out on the page each time and
  never saved. `test/row-icons/suggest.test.ts` has names with what they get.
- **Technologies** (`technologies.ts`) are drawn by the picked file icon set: each has files that sets know, and the set's
  icon counts where it isn't the one of any file (`src/icons/own-icon.ts`). Else it is a built-in icon.
- **Drawing** (`drawer.ts`, `css.ts`): one rule for each row, by its workspace's id. A session's icon stands in the empty
  column left of its name, a project's on its folder. A color is a mask's background, from Pi Roam's colors for people's
  names, which every theme sets.
- **The picker** opens from the page's own hold (`row-icon-hold.tsx`), once the row's menu is gone: a menu that closes
  takes the sheets above it along.

## Terminals

Pi Roam works out a terminal's 16 colors from the page's text and background, and has no setting for others. It draws each
piece of text as an element with its color as an inline style. So `src/terminal/pi-palette.ts` works out the same 16, and
`src/terminal/terminal-css.ts` has a CSS rule for each that finds the elements with that color and gives them the theme's.

- `pi-palette.ts` is a copy of Pi Roam's code, which its plugin API doesn't have. `test/terminal/pi-palette.test.ts`
  compares it with the installed version. Should Pi Roam change its colors or how it draws them, terminals have its own
  colors again until the copy is renewed.
- Text too faint on the terminal's background is drawn stronger, and so is plain text on one of the 16. Text and background
  both set by a program are the theme's as they are.
- A program's exact colors stay, unless one is the same as one of Pi Roam's 16. A cursor color a program sets doesn't.
- The rules look at the inline style of each element. With 6,000 colored pieces on the screen, far more than usual, a
  redraw took 42 ms instead of 28 ms in Chrome. With 1,200, a frame took about 1 ms more. Measure again when changing them.

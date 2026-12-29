# Themes

Use VS Code colour themes in [Pi Roam](https://pi.dev). Browse them, or add one by its link. The plugin comes with none.

## Install

Add this folder as a plugin source on Pi's Plugins page, run `pnpm install --ignore-scripts` in it, then Apply.

## Use

- **Pick a theme:** Your settings → Preferences → Appearance has **Dark theme** and **Light theme**, one for each mode of
  Pi Roam's own Theme setting.
- **Browse themes:** Your settings → **Themes** → **Browse themes** searches
  [vscodethemes.com](https://vscodethemes.com), by name or by a colour such as `#1e1e1e`. A card's circles are its other
  themes. **Install** adds the theme, or opens a list where an extension has several: point at one to see it, and add
  one, some or all. **Use now** puts a theme on. A theme vscodethemes.com has no picture of is shown as a small drawing in
  its own colours.
- **Add a theme by its link:** in the same place, paste a link and press **Preview**. These work:
   - the theme's page on the VS Code Marketplace, such as
     `https://marketplace.visualstudio.com/items?itemName=azemoh.one-monokai`;
   - its page on vscodethemes.com, such as `https://vscodethemes.com/e/PawelBorkar.jellyfish/jellyfish`;
   - its GitHub repo, a folder in one, or a theme's `.json` file on GitHub.

   You see what the link leads to, as in the browser, and add from there. A link that names one of an extension's themes
   starts at that one. You can also paste a theme's JSON, or choose its `.json` file. Adding the same theme again replaces
   it; themes of one name from different extensions are both kept.

Your themes and picks are yours alone, and follow you to every browser you sign in on.

## What it can't do

- Code has nine colours in Pi Roam, so a theme's finer rules, bold and italics are left out.
- Terminals take the theme's background and text; Pi Roam works out their other colours.
- Only the colours change: a theme can't recolour one part, such as the sidebar's headings.
- You can keep 50 themes. One link shows at most 100 to choose from.
- A GitHub link finds only what is in the repo. Some themes are built when they are published, so their repo lacks them:
  use the Marketplace link.
- In a GitHub link, a branch with a `/` in its name isn't understood.
- A repo whose `package.json` isn't where the link points has to be searched, which GitHub allows 60 times an hour.
- A pasted or chosen file that builds on a second one (`include`, or a `.tmTheme` for code) is refused: use a link.
- `.vsix` files and Open VSX links can't be added.

## What it asks other sites

Your Pi's server asks them, never your browser, and only when you do something:

- **Browsing** asks vscodethemes.com for each search and page, for the pictures on your screen, and, when you open the list
  of an extension with more than ten themes, for the names of the rest (16 at a time). Your server keeps the
  answers in memory (searches for an hour, pictures for a day). It is a small independent site with no promised way to
  read it, so browsing may stop working one day; links still will.
- **A pasted link** to the Marketplace or vscodethemes.com, or an install, asks the Marketplace where the extension's
  GitHub repo is and reads the themes there. If the repo lacks any, it downloads the published extension from the
  Marketplace and reads them from that. Nothing in an extension is ever run. vscodethemes.com is asked for its pictures of
  the extension; where it has none, or is away, the themes are drawn in their own colours.

## How it works

| Where                                                               | What                                                                                                                                                                                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/convert/`                                                      | Reads a VS Code theme and makes a palette of 25 colours. Each tries VS Code's keys in order, then is worked out from the others. Colours too faint to read are moved toward black or white. |
| `src/install/`                                                      | Reads the themes behind a link, on the server: the page may not reach other sites. It asks only the Marketplace and GitHub, with limits on time and size.                                   |
| `src/browse/`                                                       | Browse themes: the cards and their lists, and the server's side that asks vscodethemes.com and keeps its answers.                                                                           |
| `src/library/`                                                      | The themes a person has and the ones picked, saved as preferences.                                                                                                                          |
| `src/apply/`                                                        | Turns a palette into Pi Roam's colour tokens and puts them on every page, before the first paint.                                                                                           |
| `src/settings/`                                                     | The Themes section and the two pickers in Your settings.                                                                                                                                    |
| `src/palette.ts`, `src/color.ts`, `src/names.ts`, `src/messages.ts` | What the features share.                                                                                                                                                                    |
| `src/plugin.ts`, `src/server.ts`, `src/web.tsx`                     | The plugin's entry files, which Pi Roam finds by name.                                                                                                                                      |

Palettes are saved, not CSS, so a better `src/apply/css.ts` improves themes already added. Its tokens
(`--semantic-color-*`) aren't a promised API: a Pi Roam update may rename some, and `test/apply/css.test.ts` says which.

## Develop

Needs Node 26.15.1 or later and pnpm.

```sh
pnpm install --ignore-scripts
pnpm check       # TypeScript, oxlint, oxfmt, pi-roam plugin check
pnpm test        # the converter, on every theme Shiki bundles, and links and browsing, on made-up sites
pnpm test:page   # in a real browser; needs Chrome or Chromium
```

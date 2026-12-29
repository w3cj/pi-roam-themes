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

| Where                                                               | What                                                                                                                                                                                      |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/convert/`                                                      | Reads a VS Code theme and makes a palette of 25 colors. Each tries VS Code's keys in order, then is worked out from the others. Colors too faint to read are moved toward black or white. |
| `src/install/`                                                      | Reads the themes behind a link, on the server: the page may not reach other sites. It asks only the Marketplace and GitHub, with limits on time and size.                                 |
| `src/browse/`                                                       | Browse themes: the cards and their lists, and the server's side that asks vscodethemes.com and keeps its answers.                                                                         |
| `src/library/`                                                      | The themes a person has and the ones picked, saved as preferences.                                                                                                                        |
| `src/apply/`                                                        | Turns a palette into Pi Roam's color tokens and puts them on every page, before the first paint.                                                                                          |
| `src/settings/`                                                     | The Themes section and the two pickers in Your settings.                                                                                                                                  |
| `src/palette.ts`, `src/color.ts`, `src/names.ts`, `src/messages.ts` | What the features share.                                                                                                                                                                  |
| `src/plugin.ts`, `src/server.ts`, `src/web.tsx`                     | The plugin's entry files, which Pi Roam finds by name.                                                                                                                                    |

Themes are saved as JSON in the preferences of each person's account. A theme is saved as its 25 colors, not as CSS, so a
better `src/apply/css.ts` improves themes already added.

Pi Roam's color tokens (`--semantic-color-*`) aren't a promised API. An update may rename some:
`test/apply/css.test.ts` says which.

# Privacy

The sites the plugin asks, and when. Your Pi's server asks them, never your browser, and only on the
pages that find or add something, or for your agent when you ask it for a theme. The first page of the Themes settings asks none.

| Site                | Asked for                                                                                 | When                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| vscodethemes.com    | Searches, an extension's list of themes, screenshots                                      | You open Dark theme or Light theme, look at a link, or your agent looks for a theme for you |
| VS Code Marketplace | Where an extension's GitHub repo is; the published extension if the repo lacks its themes | You install an extension, or look at its link                                               |
| VS Code Marketplace | The list of popular icon sets                                                             | You open File icons or Interface icons, or your agent looks for icon sets                   |
| GitHub              | Theme files, and gists                                                                    | You install a theme, or look at its link                                                    |

- Nothing in an extension is ever run. Icons are only drawn as pictures.
- Your Pi's server keeps the icons of the sets you have, and removes them with the set.
- The icons you give sessions and projects are kept on your Pi's server, for you alone. Suggested ones are worked out in
  your browser from a list of words.
- The server keeps vscodethemes.com's answers in memory: searches for an hour, screenshots for a day. It keeps
  the Marketplace's list of popular sets for a day.
- vscodethemes.com is a small independent site without a public API, so browsing may stop working one day. Links will
  still work.

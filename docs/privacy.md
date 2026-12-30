# Privacy

The sites the plugin asks, and when. Your Pi's server asks them, never your browser, and only when you open the
Themes settings, browse or add something.

| Site                | Asked for                                                                                 | When                                |
| ------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------- |
| vscodethemes.com    | Searches, an extension's list of themes, screenshots                                      | You browse, or preview a link       |
| VS Code Marketplace | Where an extension's GitHub repo is; the published extension if the repo lacks its themes | You install or preview an extension |
| VS Code Marketplace | The list of popular file icon sets                                                        | You open the Themes settings        |
| GitHub              | Theme files                                                                               | You install or preview a theme      |

- Nothing in an extension is ever run. Icons are only drawn as pictures.
- Your Pi's server keeps the icons of the sets you have, and removes them with the set.
- The icons you give sessions and projects are kept on your Pi's server, for you alone. Suggested ones are worked out in
  your browser from a list of words.
- The server keeps vscodethemes.com's answers in memory: searches for an hour, screenshots for a day. It keeps
  the Marketplace's list of popular sets for a day.
- vscodethemes.com is a small independent site without a public API, so browsing may stop working one day. Links will
  still work.

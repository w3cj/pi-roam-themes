# Privacy

The sites the plugin asks, and when. Your Pi's server asks them, never your browser, and only when you browse or add a
theme.

| Site                | Asked for                                                                                 | When                                |
| ------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------- |
| vscodethemes.com    | Searches, an extension's list of themes, screenshots                                      | You browse, or preview a link       |
| VS Code Marketplace | Where an extension's GitHub repo is; the published extension if the repo lacks its themes | You install or preview an extension |
| GitHub              | Theme files                                                                               | You install or preview a theme      |

- Nothing in an extension is ever run.
- The server keeps vscodethemes.com's answers in memory: searches for an hour, screenshots for a day.
- vscodethemes.com is a small independent site without a public API, so browsing may stop working one day. Links will
  still work.

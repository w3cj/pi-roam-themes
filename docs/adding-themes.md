# Adding themes

The ways to add a VS Code theme, and what carries over to Pi Roam.

## Browse

**Settings → Preferences → Themes → Browse themes** searches vscodethemes.com by name, or by a color such as `#1e1e1e`. The
circles on a card are the extension's other themes. Where an extension has several, **Install** opens a list: point at a
theme to see it, and add one, some or all.

![Choosing one of an extension's themes](images/choose.png)

## Paste a link

Paste one of these and press **Preview**:

| Link                                               | Example                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| VS Code Marketplace                                | `https://marketplace.visualstudio.com/items?itemName=azemoh.one-monokai` |
| vscodethemes.com                                   | `https://vscodethemes.com/e/PawelBorkar.jellyfish/jellyfish`             |
| GitHub: a repo, a folder or a theme's `.json` file | `https://github.com/azemoh/vscode-one-monokai`                           |

You can also paste a theme's JSON, or choose its `.json` file.

Adding the same theme again replaces it. Themes with the same name from different extensions are both kept. Your themes
are yours alone, and follow you to every browser you sign in on.

## File icons

Paste the Marketplace link of a file icon theme the same way, or pick a popular one under **File icons**. Some extensions
have color themes and file icons: you can add either.

- Files and folders without an icon in the set keep Pi Roam's. So do links to other files.
- A set doesn't update by itself. Install it again from its link to get its newest icons.
- Interface icons ("product icon themes") work the same way. Icons a set lacks are VS Code's own.
- You can keep 40 sets, of both kinds.

## What carries over

- Only colors change, and Pi Roam has nine for code: a theme's finer rules, bold and italics are left out.
- Terminals take the theme's colors too. A theme you added before they did needs adding again.
- Colors too faint to read are made stronger.
- Buttons that are only text take the theme's keyword color if it is blue, otherwise its color for information. Links do
  too, in themes without a link color.
- A theme without a screenshot on vscodethemes.com is shown as a small drawing in its own colors.

## Limits

- You can keep 50 themes, and one link shows at most 100.
- Some themes are built when they are published, so their GitHub repo lacks them. Use the Marketplace link.
- GitHub links to a branch with a `/` in its name don't work.
- If a repo's `package.json` isn't where the link points, the repo has to be searched. GitHub allows 60 searches an hour.
- A pasted or chosen file that needs a second one (`include`, or a `.tmTheme`) is refused. Use a link.
- `.vsix` files and Open VSX links don't work.

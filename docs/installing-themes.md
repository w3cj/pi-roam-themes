# Installing themes

The ways to install a theme, and what carries over to Pi Roam.

## Find more

**Dark theme** and **Light theme** each have your themes of that mode on top, and vscodethemes.com's below. Search by name,
or by a color such as `#1e1e1e`. The circles on a card are the extension's other themes. Where an extension has several,
**Install** opens a list: point at a theme to see it, and install one, some or all.

A theme you install is in use at once, in the mode it is made for. After **Install all**, pick one yourself. In the **⋯** menu
of an installed theme you can remove it, or move it to the other mode.

![Choosing one of an extension's themes](images/choose.png)

## Install from a link, file or JSON

Paste one of these and press **Find**:

| Link                                               | Example                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| VS Code Marketplace                                | `https://marketplace.visualstudio.com/items?itemName=azemoh.one-monokai` |
| vscodethemes.com                                   | `https://vscodethemes.com/e/PawelBorkar.jellyfish/jellyfish`             |
| GitHub: a repo, a folder or a theme's `.json` file | `https://github.com/azemoh/vscode-one-monokai`                           |
| A GitHub gist with a theme in it                   | `https://gist.github.com/ana/0123456789abcdef0123456789abcdef`           |

You can also choose a theme's `.json` file, or paste its text under **Paste JSON**. A [theme someone
shared](colors.md#share-theme) works in each of these ways too: you see it first, and can change its name. It never
replaces a theme you have, nor your own colors.

Links to [icon sets](icons.md) work too, also under **Install icons from link**.

Installing the same theme again replaces it. Themes with the same name from different extensions are both kept. Your themes
are yours alone, and follow you to every browser you sign in on.

## What carries over

- Only colors change, and Pi Roam has nine for code: a theme's finer rules, bold and italics are left out.
- Terminals take the theme's colors too.
- Colors too faint to read are made stronger.
- Buttons that are only text take the theme's keyword color if it is blue, otherwise its color for information. Links do
  too, in themes without a link color.
- A theme without a screenshot on vscodethemes.com is shown as a small drawing in its own colors.

## Limits

- You can keep 50 themes, and one link shows at most 100.
- Some themes are built when they are published, so their GitHub repo lacks them. Use the Marketplace link.
- GitHub links to a branch with a `/` in its name don't work.
- If a repo's `package.json` isn't where the link points, the repo has to be searched. GitHub allows 60 searches an hour.
- A gist can have 20 files with themes, of 1 MB each.
- A pasted or chosen file that needs a second one (`include`, or a `.tmTheme`) is refused. Use a link.
- `.vsix` files and Open VSX links don't work.

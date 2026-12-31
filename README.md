# Themes

Use VS Code color themes and file icons in [Pi Roam](https://pi.dev).

![Installing a VS Code theme in Pi Roam, then changing between 30 of them](docs/images/themes.gif)

## Install

On Pi's Plugins page, choose **Add plugin** and enter:

```text
git:github.com/w3cj/pi-roam-themes
```

Or from a terminal: `pi-roam plugin install git:github.com/w3cj/pi-roam-themes`

## Use

Open **Settings → Preferences → Themes**. The first page shows what you use now. Press a row to change it:

- **Dark theme** and **Light theme**: pick one of yours, or find more from [vscodethemes.com](https://vscodethemes.com).
- **My color changes**: [change single colors](docs/overrides.md) of a theme.
- **File icons**: install a set such as vscode-icons.
- **Interface icons**: pick **Codicons** for VS Code's own icons in the sidebar, tabs, menus and buttons, or install a set
  such as Fluent Icons.
- **Add from a link or file**: anything else, by its link on the VS Code Marketplace, vscodethemes.com or GitHub.

What you install is in use at once. **Default** brings Pi Roam's own back.

To see your chat while you try themes, press **Open beside chat** there, or add **Themes** from a session's **+** menu.

![Browsing themes](docs/images/browse.png)

### Session and project icons

In the coding app's sidebar, choose **Change icon…** in a session's or project's **⋯** menu. Sessions you
haven't picked one for get theirs from their name: "Fix the login bug" gets a bug, and "Docker setup" the whale of your file
icon set. Under **Session icons** you can have a chat bubble for them all instead, or none.

## More

- [Adding themes](docs/adding-themes.md): the links that work, and the limits
- [Your own colors](docs/overrides.md): changing single colors of a theme
- [Privacy](docs/privacy.md): which sites it asks, and when
- [Development](docs/development.md): how it works, and how to run the tests

[MIT](LICENSE). Codicons are by Microsoft, under [CC BY 4.0](licenses/codicons.txt), and the built-in session icons by
Google, under [Apache 2.0](licenses/material-symbols.txt).

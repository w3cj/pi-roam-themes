# Themes

Use VS Code's color themes and icons in [Pi Roam](https://pi.dev).

![Installing a VS Code theme in Pi Roam, then changing between 30 of them](docs/images/themes.gif)

## Install

On Pi's Plugins page, choose **Add plugin** and enter:

```text
git:github.com/w3cj/pi-roam-themes
```

Or from a terminal: `pi-roam plugin install git:github.com/w3cj/pi-roam-themes`

Nothing changes until you pick something.

## Use

1. Open a session and add **Themes** from the **+** menu next to its tabs.
2. Press what you want to change: a color theme, or icons.
3. Press **Install** on one you like. It's on right away.

The same settings are under **Settings → Themes**. **Default** always brings Pi's own look back.

### Color themes

![The dark theme page: installed themes on top, and more to find below](docs/images/browse.png)

Pick one for dark mode and one for light. Search thousands from [vscodethemes.com](https://vscodethemes.com) by name or
color, or [install one from a link, file or JSON](docs/adding-themes.md). You can also [change single colors](docs/overrides.md)
and [share your theme](docs/overrides.md#share-your-theme).

### Ask your agent

Tell it in any session: "Find me a calm dark theme", "Make the sidebar a bit darker", or "Make it look like this" with a
screenshot. It asks you with a card in the chat, and nothing changes until you press its button.
[How it works](docs/agents.md)

### Icons

![A session with file, interface and session icons](docs/images/icons.png)

- **File icons** for your files and folders, such as vscode-icons or Material Icon Theme.
- **Interface icons** for the sidebar, tabs, menus and buttons. VS Code's own, Codicons, are included.
- **Session icons** in the sidebar, picked from the session's name. "Docker setup" gets a whale, "Fix the login bug" a bug.
  To choose your own, open a session's **⋯** menu and press **Change icon…**.

![The same session with four pairs of icon sets](docs/images/icon-sets.png)

[More about icons](docs/icons.md)

## Goes well with

[Pi Roam Styles](https://github.com/w3cj/pi-roam-styles) changes fonts, sizes, spacing and shapes.

## More

- [Adding themes](docs/adding-themes.md): the links that work, and the limits
- [Icons](docs/icons.md): the three kinds, and where they show
- [Your own colors](docs/overrides.md): changing single colors of a theme
- [Agents](docs/agents.md): what they can change, and what they can't
- [Privacy](docs/privacy.md): which sites it asks, and when
- [Development](docs/development.md): how it works, and how to run the tests

[MIT](LICENSE). Codicons are by Microsoft, under [CC BY 4.0](licenses/codicons.txt), and the built-in session icons by
Google, under [Apache 2.0](licenses/material-symbols.txt).

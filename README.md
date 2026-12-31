# Themes

VS Code's color themes and icons for [Pi Roam](https://pi.dev).

![Installing a VS Code theme, then changing between 30 of them](docs/images/themes.gif)

## Install

On Pi's Plugins page, choose **Add plugin** and enter:

```text
git:github.com/w3cj/pi-roam-themes
```

Or from a terminal: `pi-roam plugin install git:github.com/w3cj/pi-roam-themes`

Your colors stay as they are until you pick a theme. Sessions get icons right away; turn them off under **Session icons**.
To go back to how Pi Roam comes, pick **Pi Roam Default**.

## Use

1. Open a session and add **Themes** from the **+** menu next to its tabs.
2. Press what you want to change: a color theme, or icons.
3. Press **Install** on one you like. It's on right away.

The same settings are under **Settings → Themes**.

### Ask your agent

Tell it in any session what you'd like:

- "Make me a warm light theme, like paper."
- "Make it look like this", with a screenshot.

**Create theme** has a field for this too, which puts your words into the message box for you to send.

It asks you with a card in the chat, and nothing changes until you press its button. **Put back** on the same card undoes
it. [More about agents](docs/agents.md)

### Create your own theme

Press **Create theme**, give it a name and pick a theme to start from, or Pi Roam's own colors. It's in use right away, with
all its colors there to change. [More about your own themes](docs/colors.md#your-own-themes)

![Creating a theme from an installed one, or asking an agent for one](docs/images/create.png)

### Color themes

![The dark theme page: installed themes on top, and more to find below](docs/images/browse.png)

Pick one for dark mode and one for light. Search thousands from [vscodethemes.com](https://vscodethemes.com) by name or
color, or [install one from a link, file or JSON](docs/installing-themes.md).

**Edit current theme** changes single colors. [More about colors](docs/colors.md)

### Icons

![A session with file, interface and session icons](docs/images/icons.png)

- **File icons** for your files and folders, such as vscode-icons or Material Icon Theme.
- **Interface icons** for the sidebar, tabs, menus and buttons. VS Code's own, Codicons, are included.
- **Session icons** in the sidebar, picked from the session's name. "Docker setup" gets a whale, "Fix the login bug" a bug.
  To choose your own, open a session's **⋯** menu and press **Change icon…**.

![The same session with four pairs of icon sets](docs/images/icon-sets.png)

[More about icons](docs/icons.md)

## Share

Change a theme, and **Share theme** gives you all of it as JSON. Put it in a [GitHub gist](https://gist.github.com) and send
the link.

![A changed theme as JSON beside a session, ready to copy or download](docs/images/share-theme.png)

**Install theme from link, file or JSON** takes that link, a file or pasted JSON. You see it before you install it.
[More about sharing](docs/colors.md#share-theme)

## Goes well with

[Styles](https://github.com/w3cj/pi-roam-styles): fonts, sizes, spacing, corners, tabs and panels.

## More

- [Installing themes](docs/installing-themes.md): the links that work, and the limits
- [Edit current theme](docs/colors.md): changing single colors, and sharing
- [Icons](docs/icons.md): the three kinds, and where they show
- [Agents](docs/agents.md): what they can change, and what they can't
- [Privacy](docs/privacy.md): which sites it asks, and when
- [Development](docs/development.md): how it works, and how to run the tests

An unofficial plugin, not made by Earendil. VS Code is a name of Microsoft, which has no part in it.

[MIT](LICENSE). Codicons are by Microsoft, under [CC BY 4.0](licenses/codicons.txt), and the built-in session icons by
Google, under [Apache 2.0](licenses/material-symbols.txt).

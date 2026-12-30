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

Open **Settings → Preferences → Themes**, then:

- **Browse themes** to search [vscodethemes.com](https://vscodethemes.com), or
- **paste a link** to a theme on the VS Code Marketplace, vscodethemes.com or GitHub.

Press **Add**, then **Use now**. You can have one theme for dark mode and another for light.

![Browsing themes](docs/images/browse.png)

### File icons

In **File icons**, further down, press **Install** beside a set such as vscode-icons. For any other set, paste its
VS Code Marketplace link in the box above.

### Interface icons

Under **Interface icons**, pick **Codicons** to see VS Code's own icons in Pi Roam's sidebar, tabs, menus and buttons, or
install a set such as Fluent Icons. **Default** brings Pi Roam's back.

### Session and project icons

In the coding app's sidebar, choose **Change icon…** in a session's or project's **⋯** menu. Sessions without an icon get
one from their name: "Fix the login bug" gets a bug. You can turn that off under **Session icons**.

## More

- [Adding themes](docs/adding-themes.md): the links that work, and the limits
- [Your own colors](docs/overrides.md): changing single colors of a theme
- [Privacy](docs/privacy.md): which sites it asks, and when
- [Development](docs/development.md): how it works, and how to run the tests

[MIT](LICENSE). Codicons are by Microsoft, under [CC BY 4.0](licenses/codicons.txt), and the built-in session icons by
Google, under [Apache 2.0](licenses/material-symbols.txt).

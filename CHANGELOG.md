## [Unreleased]

### Added

- Ask your agent to find or make a theme, change colors, the mode, icons or the icons of sessions and projects, or copy a
  screenshot. Nothing changes until you
  press the card it asks with, and you can always put it back. See [Agents](docs/agents.md).
- System, light or dark mode in the settings too.
- With session icons, sessions stand in from their project.
- Session icons follow the picked interface icons, where the set has them.
- An editor for your own colors, with colored text, names, themes and colors as you type, a color picker, and mistakes
  underlined.
- File icons from VS Code icon themes, such as vscode-icons, Material Icon Theme and Seti: beside files and folders in
  Files, on tabs, in changes and on files mentioned in messages.
- Interface icons: VS Code's own icons, included, or a VS Code product icon theme such as Fluent Icons, in place of Pi
  Roam's, for sessions and projects too.
- Icons for sessions and projects in the coding app's sidebar: pick one, with a color, from 248 built-in icons or your file
  icon set. Sessions without one get an icon from their name, with technologies drawn by your file icon set, or a chat
  bubble, or nothing.
- Edit current theme: all the colors of the theme in use, as JSON in the form of VS Code's settings. Only what you change
  is saved, and marked. See [Your own colors](docs/overrides.md).
- Share theme: the theme in use with your changes as JSON, to copy or download. Installed from a GitHub gist, a file or
  pasted, it is a theme like any other.
- The settings can be open beside a chat, to see changes as you make them, however narrow the tab is.
- Terminals take the theme's colors.
- More of a theme's colors for other plugins to use, as documented in [Development](docs/development.md#colors-for-other-plugins).

### Changed

- The settings start with what is in use, and each part has a page of its own, with what is installed and more to find.
- A theme is in use as soon as it is installed.

## [0.1.0]

### Added

- First version: browse vscodethemes.com, or add a VS Code theme by its link, from a file or pasted. Either way you see
  each theme and choose which to add. A theme for each mode.

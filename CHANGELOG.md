## [Unreleased]

### Added

- System, light or dark mode in the settings too.
- With session icons, sessions stand in from their project.
- Session icons follow the picked interface icons, where the set has them.
- An editor for your own colors, with colored text, names, themes and colors as you type, a color picker, and mistakes
  underlined.
- A button that fills in the colors of the theme in use, to change them from there.
- File icons from VS Code icon themes, such as vscode-icons, Material Icon Theme and Seti: beside files and folders in
  Files, on tabs, in changes and on files mentioned in messages.
- Interface icons: VS Code's own icons, included, or a VS Code product icon theme such as Fluent Icons, in place of Pi
  Roam's, for sessions and projects too.
- Icons for sessions and projects in the coding app's sidebar: pick one, with a color, from 248 built-in icons or your file
  icon set. Sessions without one get an icon from their name, with technologies drawn by your file icon set, or a chat
  bubble, or nothing.
- Edit current theme: your own colors over a theme's, for all themes or one, as JSON in the form of VS Code's settings. See
  [Your own colors](docs/overrides.md).
- The settings can be open beside a chat, to see changes as you make them.
- Terminals take the theme's colors.
- More of a theme's colors for other plugins to use, as documented in [Development](docs/development.md#colors-for-other-plugins).

### Changed

- The settings start with what is in use, and each part has a page of its own, with what is installed and more to find.
- A theme is in use as soon as it is installed.

## [0.1.0]

### Added

- First version: browse vscodethemes.com, or add a VS Code theme by its link, from a file or pasted. Either way you see
  each theme and choose which to add. A theme for each mode.

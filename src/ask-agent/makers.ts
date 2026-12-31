// Which of the two plugins are there: each tells the other that an agent can make something with it.

import { plugin } from "@earendil-works/pi-roam/v1";

const maker = (name: string) => plugin(name).registry<true, boolean>("agent-maker", { version: 1 });

/** Styles, whose tools make presets. */
export const PresetMaker = maker("cj.styles");
/** Themes, whose tools make themes. */
export const ThemeMaker = maker("cj.themes");

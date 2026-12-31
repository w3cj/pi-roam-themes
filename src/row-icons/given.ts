// What a session has that the person picked no icon for.

import { setIcons } from "../icons/set-icons.ts";
import type { SessionIconsChoice } from "./contract.ts";
import type { Look } from "./css.ts";
import { suggestionFor } from "./suggest.ts";

const BUBBLE = "chat-bubble";

export function givenLook(choice: SessionIconsChoice, name: string): Look | undefined {
	if (choice === "none") return undefined;
	if (choice === "bubble") return { kind: "line", id: BUBBLE, color: "default" };
	const suggestion = suggestionFor(name);
	if (suggestion === undefined) return { kind: "line", id: BUBBLE, color: "faint" };
	const url = suggestion.files.length === 0 ? undefined : setIcons.iconOf(suggestion.files);
	return url === undefined ? { kind: "line", id: suggestion.icon, color: "default" } : { kind: "picture", url };
}

// Whose look a tool may ask to change: the person whose message the agents are answering. Pi Roam Styles and Themes have
// this same folder.

import type { PersonId } from "@earendil-works/pi-roam/v1";
import { inputAuthor } from "@earendil-works/pi-roam/v1/harness";
import type { ConversationId, EntryId, EntryRecord, Tx } from "@earendil-works/pi-roam/v1/worker";

/** Why there is nobody to ask, for the agent. */
export const NOBODY =
	"Nobody to ask: only a person can have their look changed, and only when they ask for it in their own message. " +
	"What you are answering came from another agent, a plugin or a schedule. Nothing was changed.";

/**
 * The person who sent the newest of `entries` that is somebody's message, the newest first. What this session's agents
 * tell each other carries on what a person asked, so it is passed over; anyone else's message is nobody's wish for a look.
 * `"older"`: none of them is a message.
 */
export function askerIn(entries: readonly Pick<EntryRecord, "kind" | "data">[]): PersonId | undefined | "older" {
	for (const entry of entries) {
		const author = inputAuthor(entry);
		if (author === undefined || author.kind === "subagent" || author.kind === "conversation") continue;
		return author.kind === "person" ? author.person : undefined;
	}
	return "older";
}

const AT_ONCE = 50;

export async function askerOf(tx: Tx, conversationId: ConversationId): Promise<PersonId | undefined> {
	let maxEntryId: EntryId | undefined;
	for (;;) {
		const { items } = await tx.scanEntries(
			{ conversationId, ...(maxEntryId === undefined ? {} : { maxEntryId }) },
			AT_ONCE,
		);
		const asker = askerIn(items);
		if (asker !== "older") return asker;
		const oldest = items.at(-1);
		if (oldest === undefined || oldest.id <= 1) return undefined;
		maxEntryId = (oldest.id - 1) as EntryId;
	}
}

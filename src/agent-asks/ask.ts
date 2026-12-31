// Asking a person from a tool. A person's look is in their preferences, which only they can read or write: a tool puts a
// card in the chat, for them alone, and their own page does it when they press its button. The tool's call waits for that.

import {
	type Context,
	forbidden,
	type JsonValue,
	type RequestId,
	type RequestType,
	SessionRequestWrites,
} from "@earendil-works/pi-roam/v1";
import { chord, RequestSettled, raiseAsAgents, type ToolExecutionApi } from "@earendil-works/pi-roam/v1/worker";
import { askerOf, NOBODY } from "./asker.ts";

/** How long a call waits. After it the card stays, and still does what it says when it is pressed. */
const WAIT_MS = 3 * 60_000;

/** The call's own names for what it keeps. */
const ASKED = "asked";

type Api = Pick<ToolExecutionApi, "conversationId" | "commit" | "memo" | "readSignal" | "now">;

/** How an ask ended, under the card's id. */
export type Ended<A> =
	| { readonly kind: "answered"; readonly card: RequestId; readonly answer: A }
	| { readonly kind: "declined" | "waiting" | "expired"; readonly card: RequestId };

/** Asks with `ask`; what a tool's `execute` returns when it is to wait, else how it ended. */
export async function askPerson<I, A>(
	type: Pick<RequestType<I, A>, "name" | "input" | "answer">,
	{ input, why }: { readonly input: NoInfer<I> & JsonValue; readonly why: string },
	api: Api,
	context: Context,
) {
	const before = await api.memo<RequestId>(ASKED, context);
	if (before !== undefined) {
		const settled = await api.readSignal(RequestSettled, before, context);
		if (settled === undefined) return waitFor(before, api);
		if (settled.kind === "expired") return { kind: "waiting", card: before } as const;
		const { status, result } = settled.value;
		if (status === "resolved") return { kind: "answered", card: before, answer: result as A } as const;
		return { kind: status === "declined" ? "declined" : "expired", card: before } as const;
	}
	const person = await api.commit((tx) => askerOf(tx, api.conversationId), context);
	if (person === undefined) throw forbidden(NOBODY);
	// The same call raises the same request, also when it is cut off before it is kept.
	const { request } = await raiseAsAgents(type, { input, why, to: [person] }, context);
	await api.memo<RequestId>(ASKED, request, context);
	return waitFor(request, api);
}

const waitFor = (card: RequestId, api: Pick<Api, "now">) =>
	({ kind: "sleep", signals: [RequestSettled.key(card)], until: api.now() + WAIT_MS }) as const;

/** Takes the card back when the call is stopped. */
export async function takeBack(api: Pick<Api, "memo">, context: Context): Promise<void> {
	const request = await api.memo<RequestId>(ASKED, context);
	if (request === undefined) return;
	await chord(async (ctx) => {
		const worker = ctx.principal;
		if (worker?.kind !== "worker") return;
		await (await ctx.get(SessionRequestWrites, { session: worker.session })).withdraw({ request }, ctx);
	}, context);
}

/** What an answer says beside the plugin's own, by how the ask ended. */
export const SAID = {
	declined: "The person said no. Nothing was changed: ask what they would like instead.",
	waiting:
		"Not pressed yet. The card stays, and works when they press it. Tell them so and end your turn; don't ask again.",
	expired: "The card is gone without a press. Nothing was changed.",
} as const;

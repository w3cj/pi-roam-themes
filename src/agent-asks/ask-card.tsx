// The buttons of a card that asks to change a person's look, and what became of it.

import { Button, Stack, Text } from "@earendil-works/elanor-react";
import { ErrorLine, type RequestFormProps } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";

type AskCardProps<A> = {
	readonly form: Pick<
		RequestFormProps<unknown, A>,
		"canAnswer" | "refreshing" | "pending" | "failed" | "answer" | "decline"
	>;
	readonly words: { readonly yes: string; readonly no: string; readonly notSent: string };
	/** What it will do. */
	readonly children?: ReactNode;
	/** Whether what the person has is known, so that it can be changed. */
	readonly ready: boolean;
	/** Does it, and says what to answer; a text: why it wasn't saved. */
	readonly act: () => Promise<A | string>;
	/** Shown once it is settled. */
	readonly after?: ReactNode;
};

export function AskCard<A extends object>({ form, words, children, ready, act, after }: AskCardProps<A>) {
	const [busy, setBusy] = useState(false);
	const [why, setWhy] = useState<string>();
	// What it did is not done again when only the answer didn't arrive.
	const [done, setDone] = useState<A>();
	const { canAnswer, refreshing, pending, failed } = form;
	const press = async () => {
		setBusy(true);
		setWhy(undefined);
		const answer = done ?? (await act());
		if (typeof answer === "string") setWhy(answer);
		else {
			setDone(answer);
			await form.answer(answer);
		}
		setBusy(false);
	};
	const waits = canAnswer || refreshing || busy;
	return (
		<Stack align="stretch" gap="small" data-ask-card="">
			{children}
			{waits ? (
				<>
					<ErrorLine text={why ?? (failed ? words.notSent : undefined)} />
					<Stack align="end">
						<Stack align="center" direction="row" gap="small" wrap="wrap">
							<Button disabled={pending || busy} hierarchy="tertiary" onClick={() => void form.decline()}>
								{words.no}
							</Button>
							<Button
								data-ask-yes=""
								disabled={!ready || !canAnswer}
								hierarchy="primary"
								onClick={() => void press()}
								pending={pending || busy}
							>
								{words.yes}
							</Button>
						</Stack>
					</Stack>
				</>
			) : (
				after
			)}
		</Stack>
	);
}

/** A card's lines, each a thing that changes. */
export function AskLines({ lines, more }: { readonly lines: readonly string[]; readonly more?: string | undefined }) {
	return lines.length === 0 ? null : (
		<Stack align="stretch" gap="xSmall">
			{lines.map((line) => (
				<Text key={line}>{line}</Text>
			))}
			{more === undefined ? null : <Text>{more}</Text>}
		</Stack>
	);
}

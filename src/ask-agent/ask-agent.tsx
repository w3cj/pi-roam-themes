// The second way to create something: saying what it is to be like, for an agent to make it.

import { Button, Heading, Stack, Text, TextArea } from "@earendil-works/elanor-react";
import { RowList, SwitchRow, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import type { PresetMaker } from "./makers.ts";
import { writeToAgent } from "./message-box.tsx";

type AskAgentProps = {
	readonly words: { readonly title: string; readonly example: string; readonly hint: string; readonly act: string };
	/** What the agent reads: also for the other plugin's part, where that is wanted. */
	readonly request: (described: string, both: boolean) => string;
	/** The other plugin, and the words that offer its part. */
	readonly other: { readonly maker: typeof PresetMaker; readonly label: string };
};

/** What was written, for when the person comes back to it. */
let left = "";

export function AskAgent({ words, request, other }: AskAgentProps) {
	const [text, setText] = useState(left);
	const change = (next: string) => {
		left = next;
		setText(next);
	};
	const there = useRegistry(other.maker) === true;
	const [wanted, setWanted] = useState(true);
	const empty = text.trim() === "";
	return (
		<section data-ask-agent="">
			<Stack align="stretch" gap="small">
				<Heading level={5} size={6}>
					{words.title}
				</Heading>
				<TextArea
					aria-label={words.title}
					onValueChange={change}
					placeholder={words.example}
					rows={2}
					value={text}
				/>
				{there ? (
					<RowList>
						<SwitchRow checked={wanted} data={{ "data-ask-both": "" }} label={other.label} onChange={setWanted} />
					</RowList>
				) : null}
				<Text>{words.hint}</Text>
				<Stack align="start">
					<Button
						disabled={empty}
						focusableWhenDisabled
						hierarchy="secondary"
						onClick={() => {
							if (empty) return;
							writeToAgent(request(text.trim(), there && wanted));
							change("");
						}}
					>
						{words.act}
					</Button>
				</Stack>
			</Stack>
		</section>
	);
}

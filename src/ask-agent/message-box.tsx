// Putting a request into a message box, for the person to send: the one of the session they see, or a new session's. Styles
// and Themes each have this same folder.

import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { homePath, navigate } from "@earendil-works/pi-roam/v1/web";
import { closeModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef } from "react";

type Write = (text: string) => void;

/** The message boxes on the page, the latest last. */
let boxes: readonly Write[] = [];
/** A request for the next one to come. */
let waiting: string | undefined;

/** Longer than Pi Roam takes to show one. */
const WAIT_MS = 20_000;

/** In every message box, unseen: it knows how to write there. */
export function MessageBox({ insert, focus }: ComposerButtonProps) {
	const latest = useRef({ insert, focus });
	useEffect(() => {
		latest.current = { insert, focus };
	});
	useEffect(() => {
		const write = (text: string) => {
			latest.current.insert(text);
			latest.current.focus();
		};
		boxes = [...boxes, write];
		const text = waiting;
		waiting = undefined;
		// The box puts back what was in it first.
		const later = text === undefined ? undefined : setTimeout(() => write(text), 0);
		return () => {
			clearTimeout(later);
			boxes = boxes.filter((other) => other !== write);
		};
	}, []);
	return null;
}

/** Writes `text` into a message box, over which nothing is left open. It isn't sent. */
export function writeToAgent(text: string): void {
	closeModalRoute();
	if (boxes.length === 0) {
		waiting = text;
		setTimeout(() => {
			if (waiting === text) waiting = undefined;
		}, WAIT_MS);
		// The coding app's first page has the box of a new session.
		navigate(homePath([], CodingApp));
		return;
	}
	// A dialog that closes takes the focus back first.
	setTimeout(() => boxes.at(-1)?.(text), 100);
}

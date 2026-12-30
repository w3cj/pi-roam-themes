// The files and folders the page shows now: the Files tree and its rows on a phone, the pickers, changed files, the tabs
// of open files and the files mentioned in messages.

import { CHIP, type Shown } from "./css.ts";

const ENTRY = "data-files-entry";
const CHANGED = "data-vcs-tree-file";
const TAB = "data-pane-tab";
/** The File pane's tabs, as the coding app names them: the pane, the machine, then the path's parts. */
const FILE_TAB = "side:pi.files.file/";
const MENTION = `[data-mention-type="pi.files.file"]`;

const SHOWN = `[${ENTRY}],[${CHANGED}],[${TAB}^="${FILE_TAB}"],${MENTION}`;

/** Every file and folder on the page. Chips get the mark their rules look for. */
export function shownFiles(): Shown[] {
	return [...document.querySelectorAll<HTMLElement>(SHOWN)].flatMap((element) => {
		const { filesEntry, filesEntryKind, folder, vcsTreeFile, paneTab } = element.dataset;
		if (filesEntry !== undefined) {
			if (filesEntryKind === "symlink") return [];
			return [
				{ name: filesEntry, folder: folder !== undefined || filesEntryKind === "directory", at: { kind: "row" } },
			];
		}
		if (vcsTreeFile !== undefined) return pathAt(CHANGED, vcsTreeFile, vcsTreeFile);
		if (paneTab !== undefined) {
			const path = tabPath(paneTab);
			return path === undefined ? [] : pathAt(TAB, paneTab, path);
		}
		// An uploaded file keeps the icon that says so.
		const label = element.querySelector(`[data-file-chip="place"]`)
			? undefined
			: element.querySelector(`[data-file-chip="name"]`)?.textContent;
		if (label === undefined || label === null || label === "") return [];
		if (element.getAttribute(CHIP) !== label) element.setAttribute(CHIP, label);
		return pathAt(CHIP, label, label);
	});
}

function pathAt(attribute: string, value: string, path: string): Shown[] {
	const folder = /[\\/]$/.test(path);
	const own = path.replace(/[\\/]+$/, "");
	const name = own.slice(Math.max(own.lastIndexOf("/"), own.lastIndexOf("\\")) + 1);
	return name === "" ? [] : [{ name, folder, at: { kind: "path", attribute, value, path: own } }];
}

/** The path a file's tab is of; `undefined`: written another way than the plugin knows. */
export function tabPath(tab: string): string | undefined {
	const [, ...parts] = tab.slice(FILE_TAB.length).split("/");
	try {
		return parts.length === 0 ? undefined : parts.map(decodeURIComponent).join("/");
	} catch {
		return undefined;
	}
}

/** Calls `changed` when files may have come onto the page, before that is painted; the answer ends it. */
export function watchFiles(changed: () => void): () => void {
	const observer = new MutationObserver((records) => {
		// A message being written changes the page many times a second: only new elements are looked into.
		const came = records.some(
			({ type, addedNodes }) =>
				type === "attributes" ||
				[...addedNodes].some(
					(node) => node instanceof Element && (node.matches(SHOWN) || node.querySelector(SHOWN) !== null),
				),
		);
		if (came) changed();
	});
	observer.observe(document.documentElement, {
		subtree: true,
		childList: true,
		attributes: true,
		attributeFilter: [ENTRY, CHANGED, TAB],
	});
	return () => observer.disconnect();
}

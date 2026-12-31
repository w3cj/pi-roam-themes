// The JSON editor as a page test sees it: its text, and typing in it as a person does. Both plugins have this same file.
import type { Browser } from "@earendil-works/pi-roam/v1/testing";

/** What is in the editor, in the element `within` finds. */
export const editorIn = (within: string) => {
	const root = `document.querySelector('${within} [data-json-editor]')?.shadowRoot`;
	return {
		root,
		content: `${root}?.querySelector(".cm-content")`,
		/** Of a text short enough to be drawn in full. */
		text: `[...(${root}?.querySelectorAll(".cm-line") ?? [])].map((line) => line.textContent).join("\\n")`,
		/** What the open list offers. */
		offers: `[...(${root}?.querySelectorAll(".cm-completionLabel") ?? [])].map((label) => label.textContent)`,
	};
};

export async function pressKey(browser: Browser, name: string, code: number, more: object = {}) {
	const press = { key: name, code: name, windowsVirtualKeyCode: code, ...more };
	await browser.call("Input.dispatchKeyEvent", { type: "rawKeyDown", ...press });
	await browser.call("Input.dispatchKeyEvent", { type: "keyUp", ...press });
}

/** Types `text` key by key, as closing quotes and the list of names wait for that. */
export async function typeKeys(browser: Browser, text: string) {
	for (const char of text) await browser.call("Input.dispatchKeyEvent", { type: "char", text: char, key: char });
}

/** Takes what the open list has selected. The list takes no key at once, so what is typed isn't lost to it. */
export async function takeOffer(browser: Browser) {
	await new Promise((done) => setTimeout(done, 150));
	await browser.enter();
}

/** Puts `text` in place of what is in the editor of `within`. */
export async function write(browser: Browser, within: string, text: string) {
	const { content } = editorIn(within);
	await browser.wait(`${content}?.isContentEditable === true`);
	await browser.evaluate(`${content}.focus()`);
	await pressKey(browser, "a", 65, { modifiers: process.platform === "darwin" ? 4 : 2, commands: ["selectAll"] });
	await browser.call("Input.insertText", { text });
}

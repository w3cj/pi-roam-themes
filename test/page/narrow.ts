// Whether a page of the settings has room for all it shows, however narrow it is: nothing wider than what holds it, no text
// cut or broken inside a word, and nothing to scroll sideways. Styles and Themes each have this same file.

/** What is wrong in the elements `selector` finds, each as a line of words, for the browser to work out. */
export const crowded = (selector: string): string => `(() => {
	const wrong = [];
	const nameOf = (e) => e.tagName.toLowerCase() + " " + JSON.stringify((e.textContent || e.getAttribute("aria-label") || e.className.toString()).trim().slice(0, 40));
	/** Whether something it is in ends before it does. */
	const cut = (e, box, root) => {
		for (let holder = e.parentElement; holder !== null && root.contains(holder); holder = holder.parentElement) {
			if (getComputedStyle(holder).overflowX === "visible") continue;
			const { left, right } = holder.getBoundingClientRect();
			if (box.left < left - 1 || box.right > right + 1) return true;
		}
		return false;
	};
	/** A word of its text that goes on in another line, though it is short; code is broken anywhere. */
	const brokenWord = (e) => {
		if (e.closest("pre, code, [data-json-editor]")) return undefined;
		for (const node of e.childNodes) {
			if (node.nodeType !== Node.TEXT_NODE) continue;
			for (const { 0: word, index } of node.data.matchAll(/[\\p{L}\\p{N}]{2,14}/gu)) {
				const range = document.createRange();
				range.setStart(node, index);
				range.setEnd(node, index + word.length);
				if (new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1) return word;
			}
		}
		return undefined;
	};
	for (const root of document.querySelectorAll(${JSON.stringify(selector)})) {
		const { left, right } = root.getBoundingClientRect();
		for (const e of root.querySelectorAll("*")) {
			const box = e.getBoundingClientRect();
			// Not shown, or for a screen reader alone, or a shape in a picture.
			if (box.width < 2 || box.height < 2 || e.ownerSVGElement || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
			if (box.right > right + 1 || box.left < left - 1) wrong.push(nameOf(e) + ": " + Math.round(Math.max(box.right - right, left - box.left)) + " px outside");
			else if (cut(e, box, root)) wrong.push(nameOf(e) + ": cut");
			else if (brokenWord(e) !== undefined) wrong.push(nameOf(e) + ": " + brokenWord(e) + " is broken");
			// A field scrolls what is typed in it.
			else if (e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1 && !e.matches("input, textarea")) wrong.push(nameOf(e) + ": " + (e.scrollWidth - e.clientWidth) + " px too wide");
		}
	}
	return [...new Set(wrong)];
})()`;

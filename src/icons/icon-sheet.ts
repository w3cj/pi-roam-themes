// The page's style sheet of icons: a constructed one, as the page's CSP refuses `<style>`. It has one rule for each icon
// and what shows it, or one for each thing that shows an icon.

import { iconRule, type Slot } from "./css.ts";

export class IconSheet {
	readonly #sheet = new CSSStyleSheet();
	readonly #rules = new Map<string, CSSStyleRule>();

	constructor() {
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.#sheet];
	}

	/** Starts over with `rules`. */
	reset(rules: readonly string[]): void {
		this.#rules.clear();
		this.#sheet.replaceSync(rules.join("\n"));
	}

	/**
	 * Gives the elements `selectors` find the icon at `url` for `slot`. A rule already there takes more selectors: made
	 * again, the browser would load its icon again.
	 */
	add(slot: Slot, url: string, selectors: readonly string[]): void {
		const key = `${slot} ${url}`;
		const known = this.#rules.get(key);
		if (known !== undefined) {
			known.selectorText = [known.selectorText, ...selectors].join(",");
			return;
		}
		const at = this.#sheet.insertRule(selectors.join(",") + iconRule(slot, url), this.#sheet.cssRules.length);
		this.#rules.set(key, this.#sheet.cssRules[at] as CSSStyleRule);
	}

	/** Gives the rule called `key` the text `rule`, and leaves the others as they are; `undefined` takes it away. */
	put(key: string, rule: string | undefined): void {
		const known = this.#rules.get(key);
		if (known !== undefined) {
			this.#sheet.deleteRule([...this.#sheet.cssRules].indexOf(known));
			this.#rules.delete(key);
		}
		if (rule === undefined) return;
		const at = this.#sheet.insertRule(rule, this.#sheet.cssRules.length);
		this.#rules.set(key, this.#sheet.cssRules[at] as CSSStyleRule);
	}

	remove(): void {
		document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== this.#sheet);
	}
}

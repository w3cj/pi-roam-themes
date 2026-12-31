// How the editor looks: one of Pi Roam's text fields, with its colors for code, and lists like its menus. It is drawn in a
// shadow root, as the page's security rules refuse the style elements CodeMirror adds to a page.

const CSS = `
:host {
	/* As high as the column it stands in leaves it, whatever is in it. */
	flex: 1 1 0;
	contain: size;
	min-block-size: 10rem;
	display: block;
	box-sizing: border-box;
	inline-size: 100%;
	overflow: hidden;
	color: var(--semantic-color-text-primary);
	background: var(--semantic-color-background-fill-secondary);
	border: 1px solid var(--semantic-color-border-edge);
	border-radius: var(--semantic-dimension-radius-small);
}
:host(:focus-within) {
	border-color: var(--semantic-color-focus-ring);
	outline: var(--semantic-dimension-border-width-focus-halo) solid var(--semantic-color-focus-halo);
}
:host([data-invalid]) { border-color: var(--semantic-color-focus-ring-negative); }
:host([data-invalid]:focus-within) { outline-color: var(--semantic-color-focus-halo-negative); }
:host([data-disabled]) { opacity: var(--semantic-number-opacity-disabled); }

:host .cm-editor { block-size: 100%; background: transparent; outline: none; }
:host .cm-editor .cm-scroller { overflow: auto; overscroll-behavior: contain; }
:host .cm-editor .cm-scroller, :host .cm-editor .cm-content, :host .cm-editor .cm-line, .layer .cm-completionLabel {
	font: var(--semantic-typography-code-primary);
}
:host .cm-editor .cm-content {
	min-block-size: 100%;
	box-sizing: border-box;
	padding-block: 0.5rem;
	caret-color: var(--semantic-color-text-primary);
}
/* A line goes on further in (wrap.ts). It breaks after spaces, and inside a word only where that is longer than the line;
 * never before or after its square, which is no text. */
:host .cm-editor .cm-line {
	padding-inline: calc(0.25rem + var(--hang, 0ch)) 0.5rem;
	text-indent: calc(-1 * var(--hang, 0ch));
	word-break: normal;
	overflow-wrap: anywhere;
	white-space: pre;
}
.cm-line :is(.cm-gap, .cm-name, .cm-string, .cm-number, .cm-keyword, .cm-comment) { white-space: break-spaces; }
/* A place to break that is still inside. */
.cm-gap::after { content: "\\200b\\2060"; }
.cm-joined::after { content: "\\2060"; }
/* The person's own lines, among those filled in. */
:host .cm-editor .cm-own { box-shadow: inset 2px 0 var(--semantic-color-text-link); }
:host .cm-editor .cm-gutters {
	color: var(--semantic-color-text-secondary);
	background: transparent;
	border: 0;
}
:host .cm-editor .cm-lineNumbers .cm-gutterElement { min-inline-size: 1.75rem; padding-inline: 0.375rem 0; }
:host .cm-editor .cm-foldGutter .cm-gutterElement { inline-size: 1rem; padding: 0; text-align: center; cursor: pointer; }
:host .cm-editor .cm-foldPlaceholder {
	margin-inline: 0.25rem;
	padding-inline: 0.25rem;
	color: var(--semantic-color-text-secondary);
	background: var(--semantic-color-background-fill-secondary-hover);
	border: 0;
}
:host .cm-editor .cm-matchingBracket {
	background: transparent;
	outline: 1px solid var(--semantic-color-text-secondary);
	outline-offset: -1px;
}
:host .cm-editor .cm-nonmatchingBracket { background: transparent; }

.cm-content .cm-name { color: var(--semantic-color-text-code-variable); }
.cm-content .cm-string { color: var(--semantic-color-text-code-string); }
.cm-content .cm-number { color: var(--semantic-color-text-code-number); }
.cm-content .cm-keyword { color: var(--semantic-color-text-code-keyword); }
.cm-content .cm-comment { color: var(--semantic-color-text-code-comment); }
.cm-content .cm-punctuation { color: var(--semantic-color-text-code-punctuation); }

:host .cm-editor .cm-lintRange {
	padding: 0;
	background: none;
	text-decoration: underline wavy 1px var(--semantic-color-text-negative);
	text-underline-offset: 0.2em;
	text-decoration-skip-ink: none;
}
:host .cm-editor .cm-lintPoint::after { border-bottom-color: var(--semantic-color-text-negative); }

.cm-swatch {
	position: relative;
	display: inline-block;
	box-sizing: border-box;
	inline-size: 0.8em;
	block-size: 0.8em;
	margin-inline-end: 0.35em;
	vertical-align: -0.05em;
	border: 1px solid color-mix(in srgb, var(--semantic-color-text-primary) 45%, transparent);
	border-radius: 2px;
	/* What is see-through shows the pattern behind it. */
	background:
		linear-gradient(var(--color), var(--color)),
		repeating-conic-gradient(#999 0 25%, #fff 0 50%) 0 0 / 0.4em 0.4em;
	forced-color-adjust: none;
}
.cm-swatch input {
	position: absolute;
	inset: -0.25em;
	inline-size: calc(100% + 0.5em);
	block-size: calc(100% + 0.5em);
	margin: 0;
	padding: 0;
	border: 0;
	opacity: 0;
	cursor: pointer;
}

/* Over everything, so no dialog or tab cuts off what pops up in it. */
.layer {
	position: fixed;
	inset: 0;
	inline-size: auto;
	block-size: auto;
	margin: 0;
	padding: 0;
	overflow: visible;
	border: 0;
	background: none;
	color: inherit;
	pointer-events: none;
}
:host .layer .cm-tooltip {
	box-sizing: border-box;
	color: var(--semantic-color-text-primary);
	font: var(--semantic-typography-ui-secondary);
	background: var(--semantic-color-background-surface);
	border: 1px solid var(--semantic-color-border-edge);
	border-radius: var(--semantic-dimension-radius-small);
	box-shadow: var(--semantic-shadow-popup);
	pointer-events: auto;
}
:host .layer .cm-tooltip.cm-tooltip-autocomplete > ul {
	min-inline-size: 12rem;
	max-inline-size: min(26rem, calc(100vw - 2rem));
	max-block-size: 15rem;
	padding: 0.1875rem;
	font: inherit;
	overscroll-behavior: contain;
}
:host .layer .cm-tooltip.cm-tooltip-autocomplete > ul > li {
	display: flex;
	align-items: center;
	padding: 0.125rem 0.375rem;
	line-height: inherit;
	border-radius: var(--semantic-dimension-radius-small);
}
:host .layer .cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected] {
	color: inherit;
	background: var(--semantic-color-background-fill-secondary-hover);
}
.layer .cm-completionLabel { overflow: hidden; text-overflow: ellipsis; }
:host .layer .cm-completionMatchedText { font-weight: bold; text-decoration: none; }
:host .layer .cm-completionDetail {
	margin-inline-start: auto;
	padding-inline-start: 1rem;
	overflow: hidden;
	color: var(--semantic-color-text-secondary);
	font-style: normal;
	text-overflow: ellipsis;
}
:host .layer .cm-tooltip.cm-completionInfo { padding: 0.375rem 0.5rem; white-space: normal; }
:host .layer .cm-tooltip-section:not(:first-child) { border-top: 1px solid var(--semantic-color-border-edge); }
.layer .cm-hover { max-inline-size: min(22rem, calc(100vw - 2rem)); padding: 0.375rem 0.5rem; }
.layer .cm-fact { color: var(--semantic-color-text-secondary); }
.layer .cm-hover, .layer .cm-completionInfo { overflow-wrap: anywhere; }
:host .layer .cm-tooltip-lint { max-inline-size: min(22rem, calc(100vw - 2rem)); }
:host .layer .cm-diagnostic {
	padding: 0.375rem 0.5rem;
	white-space: pre-wrap;
	border-inline-start: 3px solid var(--semantic-color-text-negative);
}

/* A finger's size, and text a phone doesn't zoom in on. */
@media (pointer: coarse) {
	:host .cm-editor .cm-scroller, :host .cm-editor .cm-content, :host .cm-editor .cm-line { font-size: 16px; }
	:host .layer .cm-tooltip.cm-tooltip-autocomplete > ul { max-block-size: 12.5rem; }
	:host .layer .cm-tooltip.cm-tooltip-autocomplete > ul > li { min-block-size: 2.5rem; }
	.cm-swatch input { inset: -0.6em; inline-size: calc(100% + 1.2em); block-size: calc(100% + 1.2em); }
}
@media (forced-colors: active) {
	:host { border-color: ButtonBorder; }
	:host(:focus-within) { outline: 2px solid Highlight; }
	:host .layer .cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected] { outline: 1px solid Highlight; outline-offset: -1px; }
}
`;

/** `host`'s shadow root in this look, empty. */
export function drawnIn(host: HTMLElement): ShadowRoot {
	const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(CSS);
	root.adoptedStyleSheets = [sheet];
	root.replaceChildren();
	return root;
}

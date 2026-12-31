// A name's words, and the plain forms a list has them in.

/** The words of `name`, small. What programmers write with signs is spelled out: `C#` is "csharp". */
export function wordsOf(name: string): readonly string[] {
	const text = name
		.toLowerCase()
		.replace(/\bc\+\+/g, "cpp")
		.replace(/\b([cf])#/g, "$1sharp")
		.replace(/(?<!\w)\.net\b/g, "dotnet")
		.replace(/['’]s\b/g, "");
	return text.match(/[\p{L}\p{N}]+/gu) ?? [];
}

/**
 * `word` itself, then what it may be a form of: "queries" of "query", "mapping" of "map", "caching" of "cache". It is
 * strict with short ones, as "caring" is nothing of a "car".
 */
export function formsOf(word: string): readonly string[] {
	const forms = [word];
	if (/[^s]s$/.test(word) && word.length > 3) forms.push(word.slice(0, -1));
	if (/(?:[sxz]|ch|sh)es$/.test(word)) forms.push(word.slice(0, -2));
	if (word.endsWith("ies")) forms.push(`${word.slice(0, -3)}y`);
	const stem = /^(.{3,})(?:ing|ed)$/.exec(word)?.[1];
	if (stem === undefined) return forms;
	if (stem.length > 3) forms.push(stem);
	if (stem.at(-1) === stem.at(-2)) forms.push(stem.slice(0, -1));
	return [...forms, `${stem}e`];
}

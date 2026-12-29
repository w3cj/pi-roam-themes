// The little of Apple's property lists (XML) that TextMate themes (.tmTheme) use: dictionaries, arrays and strings.

type Open = { readonly array: boolean; readonly items: unknown[]; readonly entries: [string, unknown][]; key: string };

const PART = /<!--[\s\S]*?(?:-->|$)|<(key|string)>([^<]*)<\/\1>|<(\/?)(dict|array)>/g;

const ENTITIES: Readonly<Record<string, string>> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };

/** The outermost dictionary or array of `text`; `undefined`: it has none that closes. Other values are left out. */
export function parsePlist(text: string): unknown {
	const open: Open[] = [];
	for (const [, tag, content = "", slash, kind] of text.matchAll(PART)) {
		const inside = open.at(-1);
		if (kind !== undefined && slash === "") {
			open.push({ array: kind === "array", items: [], entries: [], key: "" });
			continue;
		}
		let value: unknown;
		if (kind !== undefined) {
			const closed = open.pop();
			if (closed === undefined) return undefined;
			value = closed.array ? closed.items : Object.fromEntries(closed.entries);
			if (open.length === 0) return value;
		} else if (tag !== undefined) {
			value = content.replace(/&(lt|gt|quot|apos|amp);/g, (_, name: string) => ENTITIES[name] ?? "");
		} else continue;
		const parent = kind === undefined ? inside : open.at(-1);
		if (parent === undefined) continue;
		if (tag === "key") parent.key = value as string;
		else if (parent.array) parent.items.push(value);
		else parent.entries.push([parent.key, value]);
	}
	return undefined;
}

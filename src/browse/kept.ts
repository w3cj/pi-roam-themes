// Answers kept in memory, so the site is asked once for what several people, or one coming back, look at.

/**
 * Answers for `ms` at most, and at most `most` of them: the oldest goes first. One still on its way is shared, and one
 * that failed is not kept.
 */
export function keptAnswers<T>(most: number, ms: number, now: () => number = Date.now) {
	const kept = new Map<string, { readonly until: number; readonly answer: Promise<T> }>();
	return (key: string, ask: () => Promise<T>): Promise<T> => {
		const known = kept.get(key);
		if (known !== undefined && known.until > now()) return known.answer;
		const entry = { until: now() + ms, answer: ask() };
		kept.delete(key);
		kept.set(key, entry);
		for (const oldest of kept.keys()) {
			if (kept.size <= most) break;
			kept.delete(oldest);
		}
		entry.answer.catch(() => {
			if (kept.get(key) === entry) kept.delete(key);
		});
		return entry.answer;
	};
}

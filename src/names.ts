// Names of one theme written by different sites: they differ in capitals, marks, and where they put dashes.

/** A name's letters and digits alone. */
export function plainName(name: string): string {
	return name
		.normalize("NFKD")
		.toLowerCase()
		.replaceAll("&", "and")
		.replace(/[^a-z0-9]/g, "");
}

// A copy of a plugin for a page test, with the packages it bundles and nothing else of `node_modules`: Pi Roam refuses to
// build a plugin whose folder holds the Pi Roam it runs in.
import { cpSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

export function copyPlugin(root: string, to: string): string {
	mkdirSync(to, { recursive: true });
	for (const name of ["src", "plugin.json", "README.md", "package.json"])
		cpSync(join(root, name), join(to, name), { recursive: true });
	const copied = new Set<string>();
	const copy = (folder: string) => {
		const { dependencies = {} } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as {
			dependencies?: Record<string, string>;
		};
		for (const name of Object.keys(dependencies)) {
			if (copied.has(name)) continue;
			copied.add(name);
			// All lie side by side, as `nodeLinker: hoisted` puts them.
			const from = realpathSync(join(root, "node_modules", name));
			cpSync(from, join(to, "node_modules", name), { recursive: true });
			copy(from);
		}
	};
	copy(root);
	return to;
}

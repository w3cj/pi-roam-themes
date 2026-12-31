// Styles and Themes have the same JSON editor and reader, and ask a person in the same way. Where both projects lie side by side, they are compared.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";

const HERE = new URL("../../", import.meta.url);
const OTHER = ["pi-roam-themes", "pi-roam-styles"]
	.map((name) => new URL(`../${name}/`, HERE))
	.find((url) => url.href !== HERE.href && existsSync(new URL("src/json-editor/", url)));

const HELPERS = ["catalog.ts", "json-field.ts", "narrow.ts", "plugin-copy.ts"];

it("is the same in both plugins", { skip: OTHER === undefined }, () => {
	for (const folder of [
		"src/json-editor/",
		"src/json/",
		"src/agent-asks/",
		"src/ask-agent/",
		"src/narrow/",
		"test/json-editor/",
		"test/page/",
	]) {
		const files = (root: URL) =>
			readdirSync(new URL(folder, root))
				.filter((name) => folder !== "test/page/" || HELPERS.includes(name))
				.toSorted();
		assert.deepEqual(files(OTHER!), files(HERE), folder);
		for (const file of files(HERE)) {
			const text = (root: URL) => readFileSync(new URL(folder + file, root), "utf8");
			assert.ok(text(OTHER!) === text(HERE), `${folder}${file} is another here: change both`);
		}
	}
});

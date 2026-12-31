// A file a set knows, told from one that only has the icon of any file like it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ownIcon } from "../../src/icons/own-icon.ts";

const SET: Record<string, number> = {
	a: 0,
	"a.py": 1,
	"a.ts": 2,
	"vite.config.ts": 2,
	"a.sql": 3,
	dockerfile: 4,
	".npmrc": 5,
	"a.npmrc": 5,
	"a.gz": -1,
};
const of = (...files: string[]) => ownIcon(files, (name) => SET[name] ?? (name === "new.py" ? undefined : 0)).icon;

it("takes the first file with an icon of its own", () => {
	assert.equal(of("a.py"), 1);
	assert.equal(of("dockerfile"), 4);
	assert.equal(of(".npmrc"), 5);
	assert.equal(of("a.pgsql", "a.sql"), 3);
	// Any TypeScript, any file, and none.
	assert.equal(of("vite.config.ts"), undefined);
	assert.equal(of("a.pgsql"), undefined);
	assert.equal(of("a.gz"), undefined);
	assert.equal(of(), undefined);
});

it("asks for what it needs before it takes a later one", () => {
	assert.deepEqual(
		ownIcon(["new.py", "a.py"], (name) => SET[name]),
		{ unknown: ["new.py"] },
	);
	assert.deepEqual(ownIcon(["vite.config.ts"], () => undefined).unknown, ["vite.config.ts", "a", "a.ts"]);
});

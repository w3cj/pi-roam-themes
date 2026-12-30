// An extension's icon sets, from its published package on the Marketplace: hundreds of small files, which a repo
// would have to be asked for one by one.

import { createHash } from "node:crypto";
import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { type Fetch, packageReader } from "../install/download.ts";
import { aboutOf, iconSetsOf } from "../install/install.ts";
import { EXTENSION } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";
import { readInterfacePack } from "../interface-icons/pack.ts";
import { type IconKind, type IconSet, setOf } from "./contract.ts";
import { readPack } from "./pack.ts";
import { packed } from "./packed.ts";

export type FoundSet = IconSet & { readonly data: string };

/** The sets of `kind` of the extension `id`, or its one with the id `theme`. */
export async function iconSetsFrom(
	fetch: Fetch,
	kind: IconKind,
	id: string,
	theme: string | undefined,
	signal: AbortSignal,
): Promise<FoundSet[]> {
	if (!EXTENSION.test(id)) throw new ProblemError("noExtension");
	const files = await packageReader(fetch, id, signal);
	const json = parseJson((await files.file("package.json")) ?? "");
	if (!isRecord(json)) throw new ProblemError("badPackage");
	const from = aboutOf(json)?.id ?? id;
	const listed = (await iconSetsOf(files, { folder: "", json }, kind)).filter(
		(set) => theme === undefined || set.theme === theme,
	);
	if (listed.length === 0) throw new ProblemError(kind === "file" ? "noIcons" : "noInterfaceIcons");
	return Promise.all(
		listed.map(async ({ theme: own, name, path }) => {
			const text = JSON.stringify((kind === "file" ? readPack : readInterfacePack)(files.bytes, path));
			const rev = createHash("sha256").update(text).digest("base64url");
			return { set: setOf(kind, id, own), name, from, rev, data: await packed(text) };
		}),
	);
}

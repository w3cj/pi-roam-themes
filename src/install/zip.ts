// The little of the zip format an extension's package needs: its directory, and a file inflated when it is asked for.
// The package is untrusted: whatever its numbers say, a read stays in its bytes and grows only so far.

import { inflateRawSync } from "node:zlib";
import { ProblemError } from "./problem.ts";

type Entry = {
	readonly encrypted: boolean;
	readonly method: number;
	readonly size: number;
	readonly offset: number;
};

/** The most files in a package. */
const MOST_ENTRIES = 20_000;
/** The most a package's files take in all, inflated: many small ones can point at the same bytes. */
const MOST_INFLATED = 60_000_000;

const END = 0x06054b50;
const END_SIZE = 22;
const DIRECTORY = 0x02014b50;
const LOCAL = 0x04034b50;

/** The files of the zip in `bytes` that are in `folder` (its name with the "/"), each of at most `most` bytes. */
export function zipReader(
	bytes: Buffer,
	folder: string,
	most: number,
): {
	readonly file: (path: string) => string | undefined;
	/** A file as it is, of at most `size` bytes. */
	readonly bytes: (path: string, size: number) => Buffer | undefined;
	readonly list: readonly string[];
} {
	const entries = checked(() => directoryOf(bytes, folder));
	let left = MOST_INFLATED;
	const read = (path: string, size: number) => {
		const entry = entries.get(path);
		if (entry === undefined) return undefined;
		const data = checked(() => inflated(bytes, entry, Math.min(size, left)));
		left -= data.length;
		return data;
	};
	return { list: [...entries.keys()], file: (path) => read(path, most)?.toString(), bytes: read };
}

/** What `read` answers; a read outside the bytes, or of data that isn't deflated, throws: the package is damaged. */
function checked<T>(read: () => T): T {
	try {
		return read();
	} catch (error) {
		if (error instanceof ProblemError) throw error;
		const { code } = error as { code?: unknown };
		throw new ProblemError(code === "ERR_BUFFER_TOO_LARGE" ? "tooBig" : "badPackage");
	}
}

function directoryOf(bytes: Buffer, folder: string): ReadonlyMap<string, Entry> {
	// The end record is last, but for a comment of up to 65,535 bytes.
	let end = bytes.length - END_SIZE;
	const first = Math.max(0, end - 0xffff);
	while (end >= first && bytes.readUInt32LE(end) !== END) end -= 1;
	if (end < first) throw new ProblemError("badPackage");
	const count = bytes.readUInt16LE(end + 10);
	let at = bytes.readUInt32LE(end + 16);
	// These values say the real ones are elsewhere (zip64), which no package this small needs.
	if (count === 0xffff || at === 0xffffffff) throw new ProblemError("badPackage");
	if (count > MOST_ENTRIES) throw new ProblemError("tooBig");
	const entries = new Map<string, Entry>();
	for (let index = 0; index < count; index += 1) {
		if (bytes.readUInt32LE(at) !== DIRECTORY) throw new ProblemError("badPackage");
		const nameEnd = at + 46 + bytes.readUInt16LE(at + 28);
		const name = bytes.toString("utf8", at + 46, nameEnd);
		if (name.startsWith(folder))
			entries.set(name.slice(folder.length), {
				encrypted: (bytes.readUInt16LE(at + 8) & 1) !== 0,
				method: bytes.readUInt16LE(at + 10),
				size: bytes.readUInt32LE(at + 20),
				offset: bytes.readUInt32LE(at + 42),
			});
		at = nameEnd + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
	}
	return entries;
}

function inflated(bytes: Buffer, { encrypted, method, size, offset }: Entry, most: number): Buffer {
	if (encrypted || bytes.readUInt32LE(offset) !== LOCAL) throw new ProblemError("badPackage");
	const start = offset + 30 + bytes.readUInt16LE(offset + 26) + bytes.readUInt16LE(offset + 28);
	if (start + size > bytes.length) throw new ProblemError("badPackage");
	const data = bytes.subarray(start, start + size);
	if (method === 8 && most > 0) return inflateRawSync(data, { maxOutputLength: most });
	if (method !== 0 && method !== 8) throw new ProblemError("badPackage");
	if (method === 8 || size > most) throw new ProblemError("tooBig");
	return data;
}

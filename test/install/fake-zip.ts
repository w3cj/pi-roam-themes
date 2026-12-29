// Makes zip files, as sound or as broken as a test wants them.
import { deflateRawSync } from "node:zlib";

type Fault = {
	/** The entry's flags: 1 is encrypted. */
	readonly flags?: number;
	readonly method?: number;
	/** What the directory says of each entry's packed size and place, for what is so. */
	readonly size?: number;
	readonly offset?: number;
	/** What the end record says of the number of entries and the directory's place. */
	readonly count?: number;
	readonly directory?: number;
	readonly comment?: string;
};

export function fakeZip(files: Readonly<Record<string, string | Buffer | object>>, fault: Fault = {}): Buffer {
	const parts: Buffer[] = [];
	const directory: Buffer[] = [];
	let at = 0;
	for (const [path, file] of Object.entries(files)) {
		const name = Buffer.from(path);
		const text = typeof file === "string" || Buffer.isBuffer(file) ? file : JSON.stringify(file);
		const data = fault.method === 0 ? Buffer.from(text) : deflateRawSync(text);
		const local = Buffer.alloc(30);
		local.writeUInt32LE(0x04034b50, 0);
		local.writeUInt16LE(name.length, 26);
		const entry = Buffer.alloc(46);
		entry.writeUInt32LE(0x02014b50, 0);
		entry.writeUInt16LE(fault.flags ?? 0, 8);
		entry.writeUInt16LE(fault.method ?? 8, 10);
		entry.writeUInt32LE(fault.size ?? data.length, 20);
		entry.writeUInt16LE(name.length, 28);
		entry.writeUInt32LE(fault.offset ?? at, 42);
		directory.push(entry, name);
		parts.push(local, name, data);
		at += local.length + name.length + data.length;
	}
	const end = Buffer.alloc(22);
	end.writeUInt32LE(0x06054b50, 0);
	end.writeUInt16LE(fault.count ?? Object.keys(files).length, 10);
	end.writeUInt32LE(fault.directory ?? at, 16);
	const comment = Buffer.from(fault.comment ?? "");
	end.writeUInt16LE(comment.length, 20);
	return Buffer.concat([...parts, ...directory, end, comment]);
}

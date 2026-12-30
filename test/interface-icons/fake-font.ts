// Makes TrueType fonts with the few tables the reader needs, 100 units to a square.
import { brotliCompressSync, deflateSync } from "node:zlib";

export type Point = readonly [x: number, y: number, on?: boolean];

export const square = (x: number, y: number, side: number): Point[] => [
	[x, y],
	[x, y + side],
	[x + side, y + side],
	[x + side, y],
];

const words = (...values: number[]) => {
	const bytes = Buffer.alloc(values.length * 2);
	for (const [index, value] of values.entries()) bytes.writeUInt16BE(value & 0xffff, index * 2);
	return bytes;
};
const even = (bytes: Buffer) => (bytes.length % 2 === 0 ? bytes : Buffer.concat([bytes, Buffer.alloc(1)]));

function glyph(contours: readonly (readonly Point[])[]): Buffer {
	const points = contours.flat();
	let at = -1;
	const ends = contours.map(({ length }) => (at += length));
	const steps = (axis: 0 | 1) => points.map((point, index) => point[axis] - (points[index - 1]?.[axis] ?? 0));
	const flags = Buffer.from(points.map(([, , on = true]) => (on ? 1 : 0)));
	return even(
		Buffer.concat([words(contours.length, 0, 0, 0, 0, ...ends, 0), flags, words(...steps(0)), words(...steps(1))]),
	);
}

/** A glyph of two others: the first as it is, the second at half its size and moved by `move`. */
export const joined = (first: number, second: number, move: readonly [number, number]) =>
	words(-1, 0, 0, 0, 0, 0x23, first, 0, 0, 0x0b, second, ...move, 0x2000);

/** `characters` in the order of their codes; a buffer is a glyph as it is. The first is glyph 1. */
export function fakeFont(
	characters: Readonly<Record<string, Buffer | readonly (readonly Point[])[]>>,
	{
		woff = false,
		woff2 = false,
		tables = {},
	}: { woff?: boolean; woff2?: boolean; tables?: Readonly<Record<string, Buffer>> } = {},
): Buffer {
	const glyphs = [
		Buffer.alloc(0),
		...Object.values(characters).map((each) => (Buffer.isBuffer(each) ? each : glyph(each))),
	];
	const places = glyphs.reduce<number[]>((all, { length }) => [...all, all.at(-1)! + length], [0]);
	const codes = [...Object.keys(characters).map((character) => character.codePointAt(0)!), 0xffff];
	const shifts = codes.map((code, index) => (code === 0xffff ? 1 : index + 1 - code));
	const head = Buffer.alloc(54);
	head.writeUInt16BE(100, 18);
	head.writeUInt16BE(1, 50);
	const hhea = Buffer.alloc(36);
	hhea.writeInt16BE(100, 4);
	hhea.writeUInt16BE(1, 34);
	const loca = Buffer.alloc(places.length * 4);
	for (const [index, place] of places.entries()) loca.writeUInt32BE(place, index * 4);
	const map = words(4, 0, 0, codes.length * 2, 0, 0, 0, ...codes, 0, ...codes, ...shifts, ...codes.map(() => 0));
	const all: Record<string, Buffer> = {
		cmap: Buffer.concat([words(0, 1, 3, 1, 0, 12), map]),
		glyf: Buffer.concat(glyphs),
		head,
		hhea,
		hmtx: words(100, 0),
		loca,
		...tables,
	};
	if (woff2) return asWoff2(all, [[], ...Object.values(characters)]);
	const entries = Object.entries(all);
	const size = woff ? 20 : 16;
	const directory = Buffer.alloc((woff ? 44 : 12) + entries.length * size);
	if (woff) directory.write("wOFF", 0, "latin1");
	else directory.writeUInt32BE(0x00010000, 0);
	directory.writeUInt16BE(entries.length, woff ? 12 : 4);
	const bodies: Buffer[] = [];
	let at = directory.length;
	for (const [index, [name, data]] of entries.entries()) {
		const packed = woff ? deflateSync(data) : data;
		const body = packed.length < data.length ? packed : data;
		const entry = (woff ? 44 : 12) + index * size;
		directory.write(name, entry, "latin1");
		directory.writeUInt32BE(at, entry + (woff ? 4 : 8));
		directory.writeUInt32BE(body.length, entry + (woff ? 8 : 12));
		if (woff) directory.writeUInt32BE(data.length, entry + 12);
		bodies.push(body);
		at += body.length;
	}
	return Buffer.concat([directory, ...bodies]);
}

/** The same font as WOFF2: its glyphs in streams, each step of a point in the longest form, and its widths alone. */
function asWoff2(
	tables: Readonly<Record<string, Buffer>>,
	glyphs: readonly (Buffer | readonly (readonly Point[])[])[],
): Buffer {
	const streams: Buffer[][] = [[], [], [], [], [], [], []];
	const [counts, lengths, flags, steps, parts] = streams as [Buffer[], Buffer[], Buffer[], Buffer[], Buffer[]];
	for (const each of glyphs) {
		if (Buffer.isBuffer(each)) {
			counts.push(words(-1));
			parts.push(each.subarray(10));
			continue;
		}
		counts.push(words(each.length));
		lengths.push(Buffer.from(each.map(({ length }) => length)));
		let [x, y] = [0, 0];
		for (const [right, up, on = true] of each.flat()) {
			const [dx, dy] = [right - x, up - y];
			[x, y] = [right, up];
			flags.push(Buffer.from([(on ? 0 : 0x80) + 124 + (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0)]));
			steps.push(words(Math.abs(dx), Math.abs(dy)));
		}
		if (each.length > 0) steps.push(Buffer.alloc(1));
	}
	const joinedStreams = streams.map((stream) => Buffer.concat(stream));
	const sizes = Buffer.alloc(28);
	for (const [index, { length }] of joinedStreams.entries()) sizes.writeUInt32BE(length, index * 4);
	const glyf = Buffer.concat([words(0, 0, glyphs.length, 1), sizes, ...joinedStreams]);
	/** The lengths are short enough for two bytes of seven bits. */
	const long = (value: number) => [0x80 | (value >> 7), value & 0x7f];
	const named = (name: string) => [63, ...Buffer.from(name)];
	const all = [
		...Object.entries(tables)
			.filter(([name]) => !["glyf", "loca", "hmtx"].includes(name))
			.map(([name, data]) => ({ entry: [...named(name), ...long(data.length)], data })),
		{ entry: [10, ...long(1), ...long(glyf.length)], data: glyf },
		{ entry: [11, ...long(1), ...long(0)], data: Buffer.alloc(0) },
		// 64: changed.
		{ entry: [3 + 64, ...long(4), ...long(3)], data: Buffer.concat([Buffer.alloc(1), words(100)]) },
	];
	const data = brotliCompressSync(Buffer.concat(all.map((table) => table.data)));
	const head = Buffer.alloc(48);
	head.write("wOF2", 0, "latin1");
	head.writeUInt16BE(all.length, 12);
	head.writeUInt32BE(data.length, 20);
	return Buffer.concat([head, Buffer.from(all.flatMap(({ entry }) => entry)), data]);
}

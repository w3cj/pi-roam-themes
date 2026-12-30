// The drawings of a font's characters, as SVG paths: icon fonts are how VS Code's icon sets come, and Pi Roam's icons
// are paths. Reads TrueType outlines, in a plain font file or packed as WOFF or WOFF2, which is what these sets are made as. A
// font from a stranger's package: whatever its numbers say, a read stays in its bytes, and what can't be read has no
// drawing.

import { inflateSync } from "node:zlib";
import { BOX } from "./box.ts";
import { woff2File } from "./woff2.ts";

/** The drawing of a character by its code; `undefined`: the font has none that can be read. */
export type Outlines = (code: number) => string | undefined;

const MOST_TABLE = 5_000_000;
const MOST_POINTS = 20_000;
/** Characters made of others, in turn made of others. */
const MOST_DEEP = 5;

export type Point = { readonly x: number; readonly y: number; readonly on: boolean };

/** One of its own points, or made of others: the records that say which and where. */
export type Glyph = { readonly contours: Point[][] } | { readonly parts: Buffer };

export type FontFile = {
	/** Throws when there is none. */
	readonly table: (name: string) => Buffer;
	/** The glyphs, where the file has them in another way than fonts do. */
	readonly glyphs?: readonly Glyph[];
};

/** `undefined`: a font of another kind, or a damaged one. */
export function outlinesOf(bytes: Buffer): Outlines | undefined {
	try {
		return read(bytes.toString("latin1", 0, 4) === "wOF2" ? woff2File(bytes) : { table: tablesOf(bytes) });
	} catch {
		return undefined;
	}
}

function tablesOf(bytes: Buffer): FontFile["table"] {
	const packed = bytes.toString("latin1", 0, 4) === "wOFF";
	const [start, size] = packed ? [44, 20] : [12, 16];
	const count = bytes.readUInt16BE(packed ? 12 : 4);
	const places = new Map<string, number>();
	for (let index = 0; index < count; index += 1) {
		const at = start + index * size;
		places.set(bytes.toString("latin1", at, at + 4), at);
	}
	return (name) => {
		const at = places.get(name);
		if (at === undefined) throw new Error(`no ${name}`);
		const offset = bytes.readUInt32BE(at + (packed ? 4 : 8));
		const length = bytes.readUInt32BE(at + (packed ? 8 : 12));
		const data = bytes.subarray(offset, offset + length);
		const whole = packed ? bytes.readUInt32BE(at + 12) : length;
		return whole === length ? data : inflateSync(data, { maxOutputLength: Math.min(whole, MOST_TABLE) });
	};
}

function read({ table, glyphs }: FontFile): Outlines {
	const [head, hhea, hmtx] = [table("head"), table("hhea"), table("hmtx")];
	const glyphOf = charactersOf(table("cmap"));
	const em = head.readUInt16BE(18);
	const [ascent, descent] = [hhea.readInt16BE(4), hhea.readInt16BE(6)];
	const widths = hhea.readUInt16BE(34);
	if (em === 0 || widths === 0) throw new Error("no size");

	const glyphAt = glyphs === undefined ? glyphsIn(table) : (index: number) => glyphs[index];
	const contoursOf = (glyph: number, deep: number): Point[][] => {
		const found = glyphAt(glyph);
		if (found === undefined) return [];
		return "contours" in found ? found.contours : joined(found.parts, (index) => contoursOf(index, deep + 1), deep);
	};
	return (code) => {
		try {
			const glyph = glyphOf(code);
			if (glyph === 0) return undefined;
			const contours = contoursOf(glyph, 0);
			// A character stands in the middle of its line and of its own width, as a page shows it in a square.
			const width = hmtx.readUInt16BE(Math.min(glyph, widths - 1) * 4);
			const [right, up] = [(em - width) / 2, (em - (ascent - descent)) / 2 - descent];
			const scale = BOX / em;
			const path = contours.map((contour) => drawn(contour, (x, y) => [(x + right) * scale, -(y + up) * scale]));
			return path.join("") || undefined;
		} catch {
			return undefined;
		}
	};
}

/** The glyphs of a font as they are; `undefined`: an empty one. */
function glyphsIn(table: FontFile["table"]): (index: number) => Glyph | undefined {
	const [loca, glyf] = [table("loca"), table("glyf")];
	const long = table("head").readInt16BE(50) !== 0;
	const place = (index: number) => (long ? loca.readUInt32BE(index * 4) : loca.readUInt16BE(index * 2) * 2);
	return (index) => {
		const [from, to] = [place(index), place(index + 1)];
		if (to <= from) return undefined;
		const data = glyf.subarray(from, to);
		const count = data.readInt16BE(0);
		return count >= 0 ? { contours: simple(data, count) } : { parts: data.subarray(10) };
	};
}

/** Which glyph each character is; 0: none. */
function charactersOf(cmap: Buffer): (code: number) => number {
	const count = cmap.readUInt16BE(2);
	const found = new Map<number, Buffer>();
	for (let index = 0; index < count; index += 1) {
		const table = cmap.subarray(cmap.readUInt32BE(4 + index * 8 + 4));
		found.set(table.readUInt16BE(0), table);
	}
	const [ranges, groups] = [found.get(4), found.get(12)];
	if (ranges === undefined && groups === undefined) throw new Error("no characters");
	return (code) => {
		for (let at = 0; groups !== undefined && at < groups.readUInt32BE(12); at += 1) {
			const [first, last] = [groups.readUInt32BE(16 + at * 12), groups.readUInt32BE(20 + at * 12)];
			if (code >= first && code <= last) return groups.readUInt32BE(24 + at * 12) + code - first;
		}
		if (ranges === undefined) return 0;
		const size = ranges.readUInt16BE(6);
		for (let at = 0; at < size; at += 2) {
			if (code > ranges.readUInt16BE(14 + at)) continue;
			const first = ranges.readUInt16BE(16 + size + at);
			if (code < first) return 0;
			const shift = ranges.readUInt16BE(16 + size * 2 + at);
			const place = 16 + size * 3 + at;
			const offset = ranges.readUInt16BE(place);
			if (offset === 0) return (code + shift) & 0xffff;
			const glyph = ranges.readUInt16BE(place + offset + (code - first) * 2);
			return glyph === 0 ? 0 : (glyph + shift) & 0xffff;
		}
		return 0;
	};
}

/** A glyph of its own points. */
function simple(data: Buffer, count: number): Point[][] {
	if (count === 0) return [];
	const ends = Array.from({ length: count }, (_, index) => data.readUInt16BE(10 + index * 2));
	const total = ends.at(-1)! + 1;
	if (total > MOST_POINTS) throw new Error("too many points");
	let at = 10 + count * 2;
	at += 2 + data.readUInt16BE(at);
	const flags: number[] = [];
	while (flags.length < total) {
		const flag = data.readUInt8(at++);
		flags.push(flag);
		// 8: as many more of the same.
		if ((flag & 8) !== 0) for (let left = data.readUInt8(at++); left > 0; left -= 1) flags.push(flag);
	}
	/** One coordinate of every point, each from the one before: a byte with its sign, a longer one, or none. */
	const line = (short: number, same: number) => {
		let value = 0;
		return flags.slice(0, total).map((flag) => {
			if ((flag & short) !== 0) value += (flag & same) !== 0 ? data.readUInt8(at++) : -data.readUInt8(at++);
			else if ((flag & same) === 0) {
				value += data.readInt16BE(at);
				at += 2;
			}
			return value;
		});
	};
	const xs = line(2, 16);
	const ys = line(4, 32);
	return ends.map((end, index) => {
		const points: Point[] = [];
		for (let point = index === 0 ? 0 : ends[index - 1]! + 1; point <= end; point += 1)
			points.push({ x: xs[point]!, y: ys[point]!, on: (flags[point]! & 1) !== 0 });
		return points;
	});
}

/** A glyph made of others, each moved and scaled. */
function joined(data: Buffer, contoursOf: (glyph: number) => Point[][], deep: number): Point[][] {
	if (deep >= MOST_DEEP) throw new Error("too deep");
	const contours: Point[][] = [];
	let at = 0;
	let flags: number;
	do {
		flags = data.readUInt16BE(at);
		const glyph = data.readUInt16BE(at + 2);
		at += 4;
		const words = (flags & 1) !== 0;
		const [right, up] = words
			? [data.readInt16BE(at), data.readInt16BE(at + 2)]
			: [data.readInt8(at), data.readInt8(at + 1)];
		at += words ? 4 : 2;
		const part = () => {
			at += 2;
			return data.readInt16BE(at - 2) / 0x4000;
		};
		let [a, b, c, d] = [1, 0, 0, 1];
		if ((flags & 8) !== 0) a = d = part();
		else if ((flags & 0x40) !== 0) [a, d] = [part(), part()];
		else if ((flags & 0x80) !== 0) [a, b, c, d] = [part(), part(), part(), part()];
		// 2: moved by so much; else by matching points, which icons don't use.
		const [x0, y0] = (flags & 2) !== 0 ? [right, up] : [0, 0];
		for (const contour of contoursOf(glyph))
			contours.push(contour.map(({ x, y, on }) => ({ x: a * x + c * y + x0, y: b * x + d * y + y0, on })));
		if (contours.reduce((sum, { length }) => sum + length, 0) > MOST_POINTS) throw new Error("too many points");
	} while ((flags & 0x20) !== 0);
	return contours;
}

/** A closed line through `contour`'s points; between two that only bend it, it goes through their middle. */
function drawn(contour: readonly Point[], place: (x: number, y: number) => readonly [number, number]): string {
	const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
	const placed = ({ x, y }: Point) => place(x, y).map(Math.round) as [number, number];
	let from = [0, 0] as readonly [number, number];
	/** `points` from the last one of what is drawn so far: shorter than from the box's corner. */
	const written = (...points: readonly Point[]) => {
		const [right, down] = from;
		const all = points.map(placed);
		from = all.at(-1) ?? from;
		return all
			.map(([x, y]) => `${x - right} ${y - down}`)
			.join(" ")
			.replaceAll(" -", "-");
	};
	const first = contour.findIndex(({ on }) => on);
	const points = first < 0 ? contour : [...contour.slice(first), ...contour.slice(0, first)];
	const [head, last] = [points[0], points.at(-1)];
	if (head === undefined || last === undefined || points.length < 2) return "";
	const start = first < 0 ? middle(last, head) : head;
	const [x0, y0] = placed(start);
	from = [x0, y0];
	let path = `M${x0 + 0} ${y0 + 0}`;
	let bend: Point | undefined;
	for (const point of [...(first < 0 ? points : points.slice(1)), start]) {
		if (point.on) {
			path += bend === undefined ? `l${written(point)}` : `q${written(bend, point)}`;
			bend = undefined;
			continue;
		}
		if (bend !== undefined) path += `q${written(bend, middle(bend, point))}`;
		bend = point;
	}
	return `${path}Z`;
}

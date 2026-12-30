// A font packed as WOFF2: all its tables compressed as one, and the glyphs' points sorted into streams of their own, by
// kind. https://www.w3.org/TR/WOFF2/ has the format. Throws for what is damaged.

import { brotliDecompressSync } from "node:zlib";
import type { FontFile, Glyph, Point } from "./font-outlines.ts";

const MOST_BYTES = 10_000_000;
const MOST_POINTS = 500_000;

/** The tables a number stands for in the directory; the others there are of no use here. */
const KNOWN = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca"];
/** The number that says a table's own name follows. */
const NAMED = 63;

export function woff2File(bytes: Buffer): FontFile {
	const directory = reader(bytes, 48);
	const places = new Map<string, { readonly from: number; readonly to: number; readonly changed: boolean }>();
	let end = 0;
	for (let left = bytes.readUInt16BE(12); left > 0; left -= 1) {
		const flags = directory.byte();
		const kind = flags & 0x3f;
		const name = kind === NAMED ? directory.bytes(4).toString("latin1") : (KNOWN[kind] ?? `table ${kind}`);
		const version = flags >> 6;
		const outlines = name === "glyf" || name === "loca";
		const changed = outlines ? version !== 3 : version !== 0;
		const whole = directory.long();
		const length = changed ? directory.long() : whole;
		places.set(name, { from: end, to: end + length, changed });
		end += length;
	}
	const data = brotliDecompressSync(directory.bytes(bytes.readUInt32BE(20)), {
		maxOutputLength: Math.min(end, MOST_BYTES) + 1,
	});
	const table = (name: string) => {
		const place = places.get(name);
		if (place === undefined) throw new Error(`no ${name}`);
		return data.subarray(place.from, place.to);
	};
	return {
		table: (name) => (name === "hmtx" && places.get(name)?.changed ? widthsOf(table) : table(name)),
		...(places.get("glyf")?.changed ? { glyphs: glyphsOf(table("glyf")) } : {}),
	};
}

/** `hmtx` as fonts have it, as far as it is read: here it is the widths alone, after a byte. */
function widthsOf(table: (name: string) => Buffer): Buffer {
	const count = table("hhea").readUInt16BE(34);
	const widths = Buffer.alloc(count * 4);
	for (let index = 0; index < count; index += 1)
		widths.writeUInt16BE(table("hmtx").readUInt16BE(1 + index * 2), index * 4);
	return widths;
}

/** Every glyph in order: the streams say where one ends only as it is read. */
function glyphsOf(glyf: Buffer): readonly Glyph[] {
	let at = 36;
	const [contours, points, flags, coordinates, parts] = [8, 12, 16, 20, 24].map((size) => {
		const length = glyf.readUInt32BE(size);
		at += length;
		return reader(glyf.subarray(0, at), at - length);
	}) as [Reader, Reader, Reader, Reader, Reader];
	let total = 0;
	return Array.from({ length: glyf.readUInt16BE(4) }, (): Glyph => {
		const count = contours.signed();
		if (count < 0) {
			const from = parts.place();
			let more: number;
			let hints = false;
			do {
				more = parts.short();
				hints ||= (more & 0x100) !== 0;
				parts.bytes(
					2 +
						((more & 1) !== 0 ? 4 : 2) +
						((more & 8) !== 0 ? 2 : (more & 0x40) !== 0 ? 4 : (more & 0x80) !== 0 ? 8 : 0),
				);
			} while ((more & 0x20) !== 0);
			if (hints) coordinates.number();
			return { parts: glyf.subarray(from, parts.place()) };
		}
		const lengths = Array.from({ length: count }, () => points.number());
		let [x, y] = [0, 0];
		const drawn = lengths.map((length) =>
			Array.from({ length }, (): Point => {
				total += 1;
				if (total > MOST_POINTS) throw new Error("too many points");
				const flag = flags.byte();
				const [right, up] = step(flag & 0x7f, coordinates);
				x += right;
				y += up;
				return { x, y, on: flag < 0x80 };
			}),
		);
		if (count > 0) coordinates.number();
		return { contours: drawn };
	});
}

/** How far a point is from the one before: `flag` says how many bytes that takes, their share of it, and the signs. */
function step(flag: number, from: Reader): readonly [right: number, up: number] {
	const signed = (sign: number, value: number) => ((sign & 1) !== 0 ? value : -value);
	const first = from.byte();
	if (flag < 10) return [0, signed(flag, ((flag & 14) << 7) + first)];
	if (flag < 20) return [signed(flag, (((flag - 10) & 14) << 7) + first), 0];
	if (flag < 84) {
		const high = flag - 20;
		return [
			signed(flag, 1 + (high & 0x30) + (first >> 4)),
			signed(flag >> 1, 1 + ((high & 0x0c) << 2) + (first & 0x0f)),
		];
	}
	const second = from.byte();
	if (flag < 120) {
		const high = flag - 84;
		return [
			signed(flag, 1 + (Math.floor(high / 12) << 8) + first),
			signed(flag >> 1, 1 + (((high % 12) >> 2) << 8) + second),
		];
	}
	const third = from.byte();
	if (flag < 124)
		return [signed(flag, (first << 4) + (second >> 4)), signed(flag >> 1, ((second & 0x0f) << 8) + third)];
	return [signed(flag, (first << 8) + second), signed(flag >> 1, (third << 8) + from.byte())];
}

type Reader = ReturnType<typeof reader>;

/** Reads on through `data` from `at`. */
function reader(data: Buffer, at: number) {
	const byte = () => data.readUInt8(at++);
	const short = () => (byte() << 8) + byte();
	return {
		byte,
		short,
		place: () => at,
		signed: () => (short() << 16) >> 16,
		bytes: (length: number) => {
			if (at + length > data.length) throw new Error("cut off");
			at += length;
			return data.subarray(at - length, at);
		},
		/** A number of one byte, or of two or three when it is large. */
		number: () => {
			const first = byte();
			if (first === 253) return short();
			return first === 255 ? byte() + 253 : first === 254 ? byte() + 506 : first;
		},
		/** One of up to five bytes, seven bits in each. */
		long: () => {
			let value = 0;
			for (let left = 5; left > 0; left -= 1) {
				const next = byte();
				value = value * 128 + (next & 0x7f);
				if (next < 0x80) return value;
			}
			throw new Error("no number");
		},
	};
}

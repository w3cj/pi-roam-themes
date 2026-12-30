// A file icon set as the server keeps it: VS Code's file icon theme with every icon it uses, in one value. Read from
// strangers' packages: names are compared and never run, paths can't leave the package, and counts and sizes end.

import { isRecord, parseJson } from "../convert/vscode-theme.ts";
import { folderOf, pathIn } from "../install/link.ts";
import { ProblemError } from "../install/problem.ts";

export const IMAGE_TYPES = ["image/svg+xml", "image/png", "image/jpeg", "image/gif", "image/webp"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
export const FONT_TYPES = ["font/woff2", "font/woff", "font/ttf", "font/otf"] as const;
export type FontType = (typeof FONT_TYPES)[number];

const IMAGES: Readonly<Record<string, ImageType>> = {
	svg: "image/svg+xml",
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	gif: "image/gif",
	webp: "image/webp",
};
const FONTS: Readonly<Record<string, FontType>> = {
	woff2: "font/woff2",
	woff: "font/woff",
	ttf: "font/ttf",
	otf: "font/otf",
};

/** `text` is an SVG's own; other files are in base64. */
export type Icon = {
	/** What people can know it by: its file's name without the ending, or what its set calls it. */
	readonly name: string;
} & Drawing;

type Drawing =
	| { readonly kind: "image"; readonly type: ImageType; readonly text?: string; readonly data?: string }
	| {
			readonly kind: "glyph";
			readonly font: number;
			readonly character: string;
			readonly color?: string;
			readonly size: number;
	  };

export type Font = {
	readonly type: FontType;
	readonly weight: string;
	readonly style: string;
	readonly data: string;
};

/** What a manifest calls its maps from names to icons. Names are lower case. */
const MAPS = ["fileNames", "fileExtensions", "languageIds", "folderNames", "folderNamesExpanded"] as const;
/** The icons of what has none of its own. */
const REST = ["file", "folder", "folderExpanded"] as const;

/** Entries, not objects: a name can be `__proto__`. An icon is its place in `Pack.icons`. */
export type Side = { readonly [K in (typeof MAPS)[number]]: [string, number][] } & {
	readonly [K in (typeof REST)[number]]?: number;
};

export type Pack = {
	readonly icons: readonly Icon[];
	readonly fonts: readonly Font[];
	readonly dark: Side;
	/** Only what differs in light mode. */
	readonly light: Side;
};

const MOST_MANIFEST = 6_000_000;
const MOST_IMAGE = 300_000;
const MOST_FONT = 2_000_000;
const MOST_FONTS = 10;
const MOST_BYTES = 20_000_000;
const MOST_ICONS = 6000;
/** Of one map. The largest known have some 5,000. */
const MOST_NAMES = 20_000;
const LONGEST_NAME = 200;

/** A file by its path from the package's root, of at most `most` bytes; `undefined`: there is none. */
export type ReadBytes = (path: string, most: number) => Buffer | undefined;

/** The icon set whose manifest is at `path`. */
export function readPack(read: ReadBytes, path: string): Pack {
	const bytes = read(path, MOST_MANIFEST);
	if (bytes === undefined) throw new ProblemError("notInExtension");
	const manifest = parseJson(bytes.toString());
	if (!isRecord(manifest) || !isRecord(manifest.iconDefinitions)) throw new ProblemError("badIcons");
	const { iconDefinitions } = manifest;
	const folder = folderOf(path);
	let left = MOST_BYTES;
	const take = (file: unknown, most: number) => {
		const target = typeof file === "string" ? pathIn(folder, file) : undefined;
		const found = target === undefined ? undefined : read(target, most);
		left -= found?.length ?? 0;
		if (left < 0) throw new ProblemError("tooBig");
		return found;
	};
	const { fonts, places } = fontsOf(manifest.fonts, take);

	const icons: Icon[] = [];
	const known = new Map<string, number | undefined>();
	const drawn = (definition: Readonly<Record<string, unknown>>): Drawing | undefined => {
		const { iconPath, fontCharacter, fontColor, fontSize, fontId } = definition;
		if (typeof iconPath === "string") {
			const type = typeIn(IMAGES, iconPath);
			const data = type === undefined ? undefined : take(iconPath, MOST_IMAGE);
			if (type === undefined || data === undefined) return undefined;
			return type === "image/svg+xml"
				? { kind: "image", type, text: data.toString() }
				: { kind: "image", type, data: data.toString("base64") };
		}
		const font = typeof fontId === "string" ? places.get(fontId) : places.values().next().value;
		const character = characterOf(fontCharacter);
		if (font === undefined || character === undefined) return undefined;
		return {
			kind: "glyph",
			font: font.at,
			character,
			...(typeof fontColor === "string" && /^#[0-9a-f]{3,8}$/i.test(fontColor) ? { color: fontColor } : {}),
			size: sizeOf(fontSize) ?? font.size,
		};
	};
	/** The place of the icon the manifest calls `id`. Definitions of the same file share one. */
	const iconOf = (id: unknown): number | undefined => {
		if (typeof id !== "string" || !Object.hasOwn(iconDefinitions, id)) return undefined;
		const definition = iconDefinitions[id];
		if (!isRecord(definition)) return undefined;
		const { iconPath } = definition;
		const key = typeof iconPath === "string" ? `path ${pathIn(folder, iconPath)}` : `id ${id}`;
		if (known.has(key)) return known.get(key);
		const icon = drawn(definition);
		const name = typeof iconPath === "string" ? iconPath.replace(/^.*[\\/]|\.[^.]*$/g, "") : id;
		const place = icon === undefined ? undefined : icons.push({ name: name.slice(0, LONGEST_NAME), ...icon }) - 1;
		if (icons.length > MOST_ICONS) throw new ProblemError("tooBig");
		known.set(key, place);
		return place;
	};

	/** One side of the manifest, without what `under` has the same. */
	const sideOf = (source: Readonly<Record<string, unknown>>, under?: Side): Side => {
		const maps = MAPS.map((name) => {
			const map = isRecord(source[name]) ? Object.entries(source[name]) : [];
			if (map.length > MOST_NAMES) throw new ProblemError("tooBig");
			const before = new Map(under?.[name]);
			const entries = map.flatMap(([key, id]): [string, number][] => {
				const icon = key.length > LONGEST_NAME ? undefined : iconOf(id);
				const lower = key.toLowerCase().replaceAll("\\", "/");
				return icon === undefined || before.get(lower) === icon ? [] : [[lower, icon]];
			});
			return [name, entries] as const;
		});
		const rest = REST.flatMap((name) => {
			const icon = iconOf(source[name]);
			return icon === undefined ? [] : [[name, icon] as const];
		});
		return Object.fromEntries([...maps, ...rest]) as unknown as Side;
	};
	const dark = sideOf(manifest);
	const light = sideOf(isRecord(manifest.light) ? manifest.light : {}, dark);
	if (icons.length === 0) throw new ProblemError("badIcons");
	return { icons, fonts, dark, light };
}

type Take = (file: unknown, most: number) => Buffer | undefined;

/** The set's fonts, and by its names for them where each is and how large its characters are. */
function fontsOf(listed: unknown, take: Take) {
	const fonts: Font[] = [];
	const places = new Map<string, { readonly at: number; readonly size: number }>();
	for (const font of Array.isArray(listed) ? listed.filter(isRecord).slice(0, MOST_FONTS) : []) {
		for (const source of Array.isArray(font.src) ? font.src.filter(isRecord).slice(0, 5) : []) {
			const type = typeof source.path === "string" ? typeIn(FONTS, source.path) : undefined;
			const data = type === undefined ? undefined : take(source.path, MOST_FONT);
			if (type === undefined || data === undefined) continue;
			const { weight, style } = font;
			fonts.push({
				type,
				weight: typeof weight === "string" && /^(normal|bold|\d{1,4})$/.test(weight) ? weight : "normal",
				style: style === "italic" ? style : "normal",
				data: data.toString("base64"),
			});
			places.set(String(font.id), { at: fonts.length - 1, size: sizeOf(font.size) ?? 1 });
			break;
		}
	}
	return { fonts, places };
}

function typeIn<T>(types: Readonly<Record<string, T>>, path: string): T | undefined {
	const ending = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
	return Object.hasOwn(types, ending) ? types[ending] : undefined;
}

/** `\E001`, as in CSS, or the character itself. */
export function characterOf(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const code = /^\\([0-9a-f]{1,6})$/i.exec(value)?.[1];
	if (code === undefined) return value !== "" && value.length <= 8 && !value.startsWith("\\") ? value : undefined;
	const point = Number.parseInt(code, 16);
	return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
		? String.fromCodePoint(point)
		: undefined;
}

/** VS Code gives a size for a row's text of 13 px, beside which an icon's box is 16 px. */
function sizeOf(value: unknown): number | undefined {
	const [, number, unit] = /^(\d{1,4}(?:\.\d+)?)(%|px)$/.exec(typeof value === "string" ? value : "") ?? [];
	if (number === undefined) return undefined;
	const pixels = unit === "%" ? (Number(number) / 100) * 13 : Number(number);
	return pixels > 0 ? Math.min(pixels / 16, 3) : undefined;
}

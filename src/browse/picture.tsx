// How a theme looks: the site's screenshot of it, or where the site has none a sample drawn from its own colours.

import { useEffect, useRef, useState } from "react";
import type { FoundTheme } from "../install/install.ts";
import type { Palette } from "../palette.ts";
import type { SiteTheme } from "./contract.ts";
import { useSite } from "./use-site.ts";
import styles from "./picture.module.css";

/** How long a picture stays on the screen before it is asked for: one scrolled past isn't. */
const REST_MS = 150;

/** The pictures this page has, by their place on the site: shown again, they are there at once. */
const known = new Map<string, string>();
const MOST_KNOWN = 300;

type PictureProps = { readonly variant: SiteTheme | undefined; readonly theme: FoundTheme | undefined };

export function Picture({ variant, theme }: PictureProps) {
	if (variant !== undefined) return <Screenshot key={variant.picture} theme={theme} variant={variant} />;
	return theme === undefined ? null : <Sample palette={theme.palette} />;
}

/** The site's picture. Its background stands there until it comes. */
function Screenshot({ variant, theme }: { readonly variant: SiteTheme; readonly theme: FoundTheme | undefined }) {
	const { site, overlap } = useSite();
	const frame = useRef<HTMLSpanElement>(null);
	const { picture, background } = variant;
	const [source, setSource] = useState(() => known.get(picture));
	const [missing, setMissing] = useState(false);
	const wanted = source === undefined;
	useEffect(() => {
		const element = frame.current;
		if (!wanted || element === null || site === undefined) return;
		let rest: ReturnType<typeof setTimeout> | undefined;
		const ask = async () => {
			seen.disconnect();
			const answer = await overlap((ctx) => site.picture({ picture }, ctx));
			if (answer.kind !== "done" || answer.value === "") return setMissing(true);
			// Only ever an image: a page would run what an SVG holds.
			const image = `data:image/svg+xml,${encodeURIComponent(answer.value)}`;
			const [oldest] = known.keys();
			if (known.size >= MOST_KNOWN && oldest !== undefined) known.delete(oldest);
			known.set(picture, image);
			setSource(image);
		};
		const seen = new IntersectionObserver((entries) => {
			clearTimeout(rest);
			if (entries.at(-1)?.isIntersecting) rest = setTimeout(() => void ask(), REST_MS);
		});
		seen.observe(element);
		return () => {
			clearTimeout(rest);
			seen.disconnect();
		};
	}, [site, overlap, picture, wanted]);
	if (missing && theme !== undefined) return <Sample palette={theme.palette} />;
	return (
		<span className={styles.picture} data-theme-picture={picture} ref={frame} style={{ backgroundColor: background }}>
			{source === undefined ? null : <img alt="" src={source} />}
		</span>
	);
}

/** A few lines of code as the site's pictures have them: where each word starts, how long it is, and its colour. */
const LINES: readonly (readonly (readonly [at: number, length: number, color: keyof Palette])[])[] = [
	[
		[60, 60, "codeKeyword"],
		[132, 40, "codeVariable"],
		[184, 120, "codeFunction"],
		[316, 70, "codeString"],
	],
	[[60, 190, "codeComment"]],
	[
		[60, 90, "codeKeyword"],
		[162, 80, "codeFunction"],
		[254, 20, "codePunctuation"],
	],
	[
		[90, 70, "codeVariable"],
		[172, 150, "codeString"],
	],
	[
		[90, 60, "codeType"],
		[162, 40, "codeNumber"],
	],
];

function Sample({ palette }: { readonly palette: Palette }) {
	return (
		<span className={styles.picture} data-theme-sample="">
			<svg aria-hidden="true" viewBox="0 0 460 331">
				<rect fill={palette.background} height="331" width="460" />
				<rect fill={palette.surface} height="331" width="38" />
				{LINES.map((words, line) =>
					words.map(([at, length, color]) => (
						<rect fill={palette[color]} height="14" key={at} rx="7" width={length} x={at} y={60 + line * 46} />
					)),
				)}
			</svg>
		</span>
	);
}

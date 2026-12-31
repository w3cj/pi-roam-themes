// The frame of a page after the first: the way back and its title, which stay at the top as the page scrolls.

import { Heading, IconButton } from "@earendil-works/elanor-react";
import { ArrowBackIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import { messages } from "../messages.ts";
import type { Go } from "./themes-section.tsx";
import styles from "./themes-section.module.css";

type PageFrameProps = { readonly title: string; readonly go: Go; readonly children: ReactNode };

export function PageFrame({ title, go, children }: PageFrameProps) {
	const { t } = useMessages(messages);
	return (
		<div className={styles.page}>
			<div className={styles.head}>
				<IconButton
					aria-label={t("back")}
					className={styles.back}
					data-themes-back=""
					hierarchy="tertiary"
					onClick={() => go("start")}
				>
					<ArrowBackIcon />
				</IconButton>
				<Heading className={styles.title} data-themes-title="" level={4} size={5} tabIndex={-1}>
					{title}
				</Heading>
			</div>
			{children}
		</div>
	);
}

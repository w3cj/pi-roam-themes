// Themes put in with their JSON, as if they came from a catalog: colors changed over such a one stay apart from it. Both plugins
// have this same file.
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import type { openPage } from "@earendil-works/pi-roam/v1/testing";

export async function asFromCatalog(page: Awaited<ReturnType<typeof openPage>>) {
	await page.server.host.root(
		async (ctx) => {
			const library = await ctx.get(MyPreferences, { key: "cj.themes.library" });
			const { value } = library.current;
			const themes = value.value as readonly object[];
			await library.set(
				{ version: value.version, value: themes.map((theme) => ({ ...theme, from: "a.catalog" })) },
				ctx,
			);
		},
		context,
		{ principal: page.as },
	);
}

// What a JSON text can say, for the editor to offer, explain and find its way in: plain data, so one plugin can give it to
// another. What is wrong with a text is not this file's to say: the plugin's own reader tells.
//
// Pi Roam Styles and Themes each have this same folder. `test/json-editor/same.test.ts` compares them.

/** An object, by the names it can have. */
export type Group = {
	readonly kind: "group";
	readonly names: readonly Name[];
	/** Names of a form, such as `[Nord][Dracula]`, that `names` can't list in full. `pattern`: a regular expression. */
	readonly others?: { readonly pattern: string; readonly shape: Shape };
};

/** Anything else. `options`: what can be written, or some of it. */
export type Value = { readonly kind: "value"; readonly options: readonly Option[] };

export type Shape = Group | Value;

export type Name = {
	readonly name: string;
	/** What it is for, in a few words. */
	readonly about?: string;
	/** What else is worth knowing, each on a line of its own: its default, its limits. */
	readonly facts?: readonly string[];
	readonly shape: Shape;
};

export type Option = { readonly value: string | number | boolean; readonly about?: string };

/** The name `last` of `path`, as the shape knows it. */
export function nameAt(root: Shape, path: readonly string[]): Name | undefined {
	const own = path.at(-1);
	const group = shapeAt(root, path.slice(0, -1));
	return group?.kind === "group" ? group.names.find(({ name }) => name === own) : undefined;
}

/** The shape of what stands at `path`; `undefined`: the shape knows nothing of it. */
export function shapeAt(root: Shape, path: readonly string[]): Shape | undefined {
	return path.reduce<Shape | undefined>((shape, name) => {
		if (shape?.kind !== "group") return undefined;
		const { names, others } = shape;
		const known = names.find((each) => each.name === name)?.shape;
		return known ?? (others !== undefined && new RegExp(others.pattern).test(name) ? others.shape : undefined);
	}, root);
}

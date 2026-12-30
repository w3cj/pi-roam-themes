// The languages of files, for icon sets that give a language an icon and not each of its endings: VS Code's own table from
// its built-in extensions, and a few languages people add.

/** Endings by VS Code's id of the language. */
const ENDINGS: Readonly<Record<string, string>> = {
	asciidoc: "adoc asciidoc",
	astro: "astro",
	bat: "bat cmd",
	bibtex: "bib",
	c: "c i",
	clojure: "clj cljs cljc cljx clojure edn",
	cmake: "cmake",
	coffeescript: "coffee cson iced",
	cpp: "cpp cppm cc ccm cxx cxxm c++ c++m hpp hh hxx h++ h ii ino inl ipp ixx mpp mxx tpp txx hpp.in h.in",
	crystal: "cr",
	csharp: "cs csx",
	css: "css",
	dart: "dart",
	diff: "diff patch rej",
	dockerfile: "dockerfile containerfile",
	dotenv: "env",
	elixir: "ex exs",
	elm: "elm",
	erlang: "erl hrl",
	fsharp: "fs fsi fsx fsscript",
	gleam: "gleam",
	glsl: "glsl vert frag",
	go: "go",
	graphql: "graphql gql",
	groovy: "groovy gvy gradle jenkinsfile nf",
	handlebars: "handlebars hbs hjs",
	haskell: "hs lhs",
	hlsl: "hlsl hlsli fx fxh vsh psh cginc compute",
	html: "html htm shtml xhtml xht mdoc jsp asp aspx jshtm volt ejs rhtml",
	ignore: "gitignore_global gitignore git-blame-ignore-revs npmignore",
	ini: "ini",
	jade: "pug jade",
	java: "java jav",
	javascript: "js es6 mjs cjs pac",
	javascriptreact: "jsx",
	json: "code-profile json bowerrc jscsrc webmanifest js.map css.map ts.map har jslintrc jsonld geojson ipynb vuerc tsbuildinfo",
	json5: "json5",
	jsonc: "code-workspace language-configuration.json icon-theme.json color-theme.json jsonc eslintrc eslintrc.json jsfmtrc jshintrc swcrc hintrc babelrc toolset.jsonc",
	jsonl: "jsonl ndjson",
	julia: "jl",
	kotlin: "kt kts",
	latex: "tex ltx ctx",
	less: "less",
	lua: "lua",
	makefile: "mak mk",
	markdown: "md mkd mkdn mdwn mdown markdown markdn mdtxt mdtext",
	mdx: "mdx",
	nim: "nim",
	nix: "nix",
	"objective-c": "m",
	"objective-cpp": "mm",
	ocaml: "ml mli",
	perl: "pl pm pod t psgi",
	php: "php php4 php5 phtml ctp",
	powershell: "ps1 psm1 psd1 pssc psrc",
	prisma: "prisma",
	properties: "conf properties cfg gitattributes gitconfig gitmodules editorconfig repo npmrc",
	proto3: "proto",
	python: "py rpy pyw cpy gyp gypi pyi ipy pyt",
	r: "r rhistory rprofile rt",
	razor: "cshtml razor",
	restructuredtext: "rst",
	ruby: "rb rbx rjs gemspec rake ru erb podspec rbi",
	rust: "rs",
	sass: "sass",
	scala: "scala sc",
	scss: "scss",
	shellscript:
		"sh bash bashrc bash_aliases bash_profile bash_login ebuild eclass profile bash_logout xprofile xsession xsessionrc zsh zshrc zprofile zlogin zlogout zshenv zsh-theme fish ksh csh cshrc tcshrc yashrc yash_profile",
	solidity: "sol",
	sql: "sql dsql",
	stylus: "styl",
	svelte: "svelte",
	swift: "swift",
	terraform: "tf tfvars",
	tex: "sty cls bbx cbx",
	toml: "toml",
	typescript: "ts cts mts",
	typescriptreact: "tsx",
	vb: "vb brs vbs bas vba",
	vue: "vue",
	wgsl: "wgsl",
	xml: "xml xsd ascx atom axml axaml bpmn cpt csl csproj csproj.user dita ditamap dtd ent mod dtml fsproj fxml iml isml jmx launch menu mxml nuspec opml owl proj props pt publishsettings pubxml pubxml.user rbxlx rbxmx rdf rng rss shproj slnx storyboard svg targets tld tmx vbproj vbproj.user vcxproj vcxproj.filters wixproj wsdl wxi wxl wxs xaml xbl xib xlf xliff xpdl xul xoml",
	xsl: "xsl xslt",
	yaml: "yaml yml eyaml eyml cff yaml-tmlanguage yaml-tmpreferences yaml-tmtheme winget",
	zig: "zig",
};

/** Whole names. */
const NAMES: Readonly<Record<string, string>> = {
	cmake: "cmakelists.txt",
	dockerfile: "dockerfile containerfile",
	dotenv: ".env .flaskenv user-dirs.dirs",
	"git-commit": "commit_editmsg merge_msg",
	groovy: "jenkinsfile",
	ignore: ".vscodeignore",
	javascript: "jakefile",
	json: "composer.lock .watchmanconfig",
	jsonc: "settings.json launch.json tasks.json mcp.json keybindings.json extensions.json argv.json profiles.json devcontainer.json .devcontainer.json babel.config.json bun.lock .babelrc.json .ember-cli typedoc.json tsconfig.json jsconfig.json",
	makefile: "makefile gnumakefile ocamlmakefile",
	properties: "gitconfig",
	python: "sconstruct sconscript",
	ruby: "rakefile gemfile guardfile podfile capfile cheffile hobofile vagrantfile appraisals rantfile berksfile berksfile.lock thorfile puppetfile dangerfile brewfile fastfile appfile deliverfile matchfile scanfile snapfile gymfile",
	shellscript:
		"apkbuild pkgbuild .envrc .hushlogin zshrc zshenv zlogin zprofile zlogout bashrc_apple_terminal zshrc_apple_terminal",
	toml: "cargo.lock poetry.lock",
};

const byWord = (table: Readonly<Record<string, string>>) =>
	new Map(Object.entries(table).flatMap(([id, words]) => words.split(" ").map((word) => [word, id] as const)));

const byEnding = byWord(ENDINGS);
const byName = byWord(NAMES);

/** The language of a file called `name`, in lower case; `undefined`: not in the table. */
export function languageOf(name: string): string | undefined {
	const known = byName.get(name);
	if (known !== undefined) return known;
	for (let dot = name.indexOf("."); dot >= 0; dot = name.indexOf(".", dot + 1)) {
		const language = byEnding.get(name.slice(dot + 1));
		if (language !== undefined) return language;
	}
	return undefined;
}

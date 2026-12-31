// Technologies a session's name may say, for the person's file icon set to draw: "Docker setup" gets its whale.

export type Technology = {
	readonly words: string;
	/**
	 * Files that sets have an icon for, the best first. `a.py`: any file with that ending. Another name counts only where
	 * its icon is its own, and not that of any file with its ending.
	 */
	readonly files: string;
	/** The built-in icon where there is no set, or none in it. */
	readonly icon: string;
};

const technologies = (icon: string, rows: Readonly<Record<string, string>>): readonly Technology[] =>
	Object.entries(rows).map(([words, files]) => ({ words, files, icon }));

export const TECHNOLOGIES: readonly Technology[] = [
	...technologies("web", {
		"react reactjs jsx tsx": "a.jsx",
		"vue vuejs": "a.vue",
		"svelte sveltekit": "a.svelte",
		"angular angularjs": "angular.json",
		"astro astrojs": "a.astro astro.config.mjs",
		nextjs: "next.config.js",
		"nuxt nuxtjs": "nuxt.config.ts",
		remixjs: "remix.config.js",
		"html html5": "a.html",
		wordpress: "a.php",
	}),
	...technologies("palette", {
		"css css3": "a.css",
		"tailwind tailwindcss": "tailwind.config.js",
		"sass scss": "a.scss",
		postcss: "postcss.config.js",
		storybook: "a.stories.tsx",
	}),
	...technologies("code", {
		typescript: "a.ts",
		"javascript js ecmascript": "a.js",
		"python py django fastapi numpy pandas": "a.py",
		"java springboot": "a.java",
		kotlin: "a.kt",
		"cpp cplusplus": "a.cpp",
		csharp: "a.cs",
		fsharp: "a.fs",
		"dotnet aspnet": "a.csproj",
		"php symfony": "a.php",
		laravel: "artisan a.php",
		"ruby rubyonrails rails": "a.rb",
		golang: "a.go",
		rustlang: "a.rs",
		"swiftui swiftlang uikit": "a.swift",
		"flutter dartlang": "a.dart",
		elixir: "a.ex",
		erlang: "a.erl",
		haskell: "a.hs",
		lua: "a.lua",
		perl: "a.pm a.pl",
		rlang: "a.r",
		julialang: "a.jl",
		"zig ziglang": "a.zig",
		scala: "a.scala",
		"clojure clojurescript": "a.clj",
		ocaml: "a.ml",
		fortran: "a.f90",
		solidity: "a.sol",
		"wasm webassembly": "a.wasm",
		"nodejs nodemon": ".node-version package.json",
		deno: "deno.json",
		eslint: ".eslintrc eslint.config.js",
		prettier: ".prettierrc",
		biomejs: "biome.json",
		babel: ".babelrc",
		"vscode visualstudiocode": "a.code-workspace",
		"vim neovim nvim": ".vimrc",
		"jupyter ipynb": "a.ipynb",
		latex: "a.tex",
		"nixos nixpkgs": "a.nix",
		electronjs: "",
		tauri: "tauri.conf.json",
	}),
	...technologies("package-2", {
		npm: ".npmrc",
		pnpm: "pnpm-lock.yaml",
		yarnpkg: "yarn.lock",
		bunjs: "bun.lockb",
		webpack: "webpack.config.js",
		"vite vitejs": "vite.config.ts",
		"rollup rollupjs": "rollup.config.js",
		esbuild: "esbuild.js",
		turborepo: "turbo.json",
		gradle: "a.gradle",
		maven: "pom.xml",
		cmake: "cmakelists.txt",
		makefile: "makefile",
		bazel: "build.bazel",
		renovatebot: "renovate.json",
		dependabot: "dependabot.yml",
	}),
	...technologies("science", {
		vitest: "vitest.config.ts",
		jest: "jest.config.js",
		playwright: "playwright.config.ts",
		cypress: "cypress.config.js cypress.json",
		pytest: "a.py",
	}),
	...technologies("database", {
		"sql mysql mariadb": "a.sql",
		"postgres postgresql pgsql": "a.pgsql a.sql",
		"sqlite sqlite3": "a.sqlite a.sql",
		prisma: "a.prisma",
		drizzle: "drizzle.config.ts",
		"redis mongodb mongo mongoose supabase snowflake clickhouse elasticsearch": "",
	}),
	...technologies("deployed-code", {
		"docker dockerfile dockercompose podman": "dockerfile",
		"kubernetes k8s kubectl helm": "chart.yaml",
	}),
	...technologies("cloud", {
		"terraform opentofu": "a.tf",
		firebase: "firebase.json",
		vercel: "vercel.json",
		netlify: "netlify.toml",
		heroku: "procfile",
		cloudflare: "wrangler.toml",
	}),
	...technologies("api", { "graphql apollo": "a.graphql", swagger: "swagger.json openapi.json" }),
	...technologies("dns", { nginx: "nginx.conf", "apache caddy traefik": "" }),
	...technologies("terminal", {
		"bash shellscript bashscript": "a.sh",
		zsh: ".zshrc a.sh",
		tmux: ".tmux.conf",
		powershell: "a.ps1",
	}),
	...technologies("call-split", { git: ".gitignore", gitlab: ".gitlab-ci.yml" }),
	...technologies("account-tree", { jenkins: "jenkinsfile", circleci: "circle.yml" }),
	...technologies("bug-report", { sentry: ".sentryclirc" }),
	...technologies("smart-toy", { "claude claudecode": "claude.md", copilot: "copilot-instructions.md" }),
	...technologies("smartphone", { capacitorjs: "capacitor.config.ts" }),
	...technologies("videogame-asset", {
		"godot gdscript": "a.gd project.godot",
		unity3d: "a.unity",
		unrealengine: "",
	}),
	...technologies("memory", { arduino: "a.ino", raspberrypi: "" }),
	...technologies("data-object", {
		json: "a.json",
		"yaml yml": "a.yaml",
		toml: "a.toml",
		xml: "a.xml",
	}),
	...technologies("description", { markdown: "a.md", mdx: "a.mdx", docx: "a.docx", pdf: "a.pdf" }),
	...technologies("table-chart", { csv: "a.csv", "excel xlsx": "a.xlsx" }),
	...technologies("co-present", { "powerpoint pptx": "a.pptx" }),
	...technologies("image", { svg: "a.svg", "photoshop psd": "a.psd" }),
	...technologies("design-services", { figma: "a.figma" }),
];

/**
 * Names that are plain words too: "Rewrite the parser in Rust", but not "Go to the server" or "Remove rust from a bike".
 * Each is a word of the list above.
 */
export const PLAIN: Readonly<Record<string, string>> = {
	go: "golang",
	rust: "rustlang",
	swift: "swiftlang",
	dart: "dartlang",
	c: "cpp",
	r: "rlang",
	julia: "julialang",
	node: "nodejs",
	bun: "bunjs",
	yarn: "yarnpkg",
	next: "nextjs",
	shell: "bash",
	nix: "nixos",
	unity: "unity3d",
	electron: "electronjs",
	remix: "remixjs",
	biome: "biomejs",
};

/** What after such a name makes it a technology. */
export const AFTER: ReadonlySet<string> = new Set(
	"api app backend binary binding build cli client code codebase compiler concurrency crate dependency error function http install lambda language lib library lockfile macro middleware module monorepo package parser plugin port program project runtime script sdk server service struct tests tutorial version workspace".split(
		" ",
	),
);

/** What before it and "in", "to" or "with" does, anywhere in the name: "Port the parser to Go". */
export const BEFORE: ReadonlySet<string> = new Set(
	"api app backend cli code convert crawler game library migrate parser port program programming rewrite script server translate".split(
		" ",
	),
);

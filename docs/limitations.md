# Limitations

What BloodGraph does **not** do today. Every item is also stated where it applies, in the code docs or the CLI output.

## Analysis
- **No full parser.** JS/TS/JSX/TSX goes through a hand-written tokenizer and declaration scanner ([parser-design.md](parser-design.md)):
  - declarations nested in function bodies are not symbols;
  - a few regex-after-`)` and TSX `<T>(x) =>` forms mis-lex.
- **Calls are name-based.** There is no type checking or scope analysis. A `Calls` edge means "a call to something with this name, defined in this file or imported", not a proven target.
- **Resolver gaps:**
  - no `node_modules` lookup: every bare specifier that is not an alias or workspace package is External;
  - no package.json `exports` subpath maps for workspace subpaths, and no `rootDirs`;
  - only the root `tsconfig.json`/`jsconfig.json` (with relative `extends`) is read, not per-folder tsconfigs or project references.
- **Impact is potential static dependency impact**, i.e. reverse reachability over import/export edges. It is not runtime breakage: dynamic dispatch, DI containers, string-built paths and other languages are invisible to it.
- Only JavaScript/TypeScript. Python and other languages are not supported (the `FileFacts` contract is language-neutral, so another extractor could plug in).
- `cycles` (text and JSON) and the cycle rule show one representative cycle path per strongly connected group, not every member of the group. The desktop inspector and dashboard report group sizes.

## Index and performance
- Incremental refresh is correct but **not faster than a full index** yet (see [bench/README.md](../bench/README.md)). Reading stored facts back from the pure-Blood SQLite dominates.
- The index stores nodes and edges for the whole repository: about 10 MB per 1000 files.
- No file watcher. Every CLI command refreshes on demand (skip it with `--no-refresh`).

## Toolchain and platform
- Blood is pre-alpha (pinned 0.0.26). It was developed and verified only on Linux x86-64 (WSL2 Ubuntu 26.04). macOS and native Windows builds were not attempted.
- A bare workspace-wide `blood check` reports FFI-grant errors inside the third-party `walk` package. Per-package `blood check core|index|cli|desktop` is clean, and CI checks per package.
- The desktop UI needs wgpu-native and Vulkan. Under WSLg it runs on lavapipe (software rendering).
- Linux has no native file picker in Blood's `ui`. The desktop takes the repository path from the command line or a text field.

## VS Code extension
- Only the pure helpers are unit-tested (`node --test`). The CLI round-trip was smoke-tested from Node, but the extension was not run inside a VS Code instance during development.

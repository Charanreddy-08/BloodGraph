# BloodGraph

**See your code. Understand its connections.**

BloodGraph is a local-first tool for exploring JavaScript/TypeScript codebases and analysing their architecture, written in [Blood](https://github.com/anomalyco/blood) (pre-alpha, pinned 0.0.26). It indexes a repository into a typed dependency graph of files, symbols, external packages and unresolved imports. You can explore that graph in a native desktop app, a CLI, an MCP server or VS Code.

Repository code is only **read**, never executed. The index is stored **outside** the repository, and nothing is uploaded.

![Graph view](docs/screenshots/shot.png)

## Features

- **Scanner:**
  - respects `.gitignore`, default excludes, and size and binary guards;
  - incremental (size/mtime, then content hash; renames reuse parsed facts), cancellable, with progress.
- **JS/TS/JSX/TSX extraction:**
  - imports of every form (static, side-effect, dynamic, `require`, re-exports, type-only);
  - exports, symbols and name-based calls.
  - It is a hand-written tokenizer, not a full parser; see [docs/parser-design.md](docs/parser-design.md).
- **Resolver:**
  - relative paths, index files, extension probing, tsconfig `paths`/`baseUrl` (with `extends`), and workspace packages;
  - externals and Node builtins;
  - imports that fail to resolve are kept explicit as **Unresolved** nodes.
- **Graph engine:**
  - typed nodes and edges ([docs/graph-model.md](docs/graph-model.md));
  - BFS/DFS, transitive closure, shortest path, Tarjan SCC/cycles, topological order, fan-in/out, depth, components, directory grouping.
- **SQLite index:** versioned schema, one transaction per run, recovery after an interrupted run, and incremental results identical to a full rebuild (tested).
- **Git impact:** working tree, `--base`/`--head`, or explicit files, using reverse reachability with paths. This is labelled **potential static dependency impact**, not guaranteed runtime breakage.
- **Architecture rules** (`bloodgraph.yaml`): `forbidden` and `allowed` dependency globs, `circular_dependencies`, `max_depth`, `max_fan_in`/`max_fan_out`, optional exclusion of type-only imports, and error/warning/info severities.
- **Exports:** JSON, DOT, Mermaid, Markdown report, impact report, violations report.
- **Front ends:**
  - **Desktop app** (Blood `ui`, native Wayland/X11 + Vulkan). It has:
    - explorer, graph canvas (layered / force / grouped layouts; pan, zoom, drag, focus depth and direction; filters);
    - inspector, search, dashboard with real metrics, git impact and violations;
    - settings.
  - **CLI** with JSON output and CI-friendly exit codes.
  - **MCP server** (`bloodgraph mcp`, stdio, 8 tools).
  - **VS Code extension** ([vscode/](vscode/README.md)).

| Dashboard + git impact | Grouped layout | Focus mode |
|---|---|---|
| ![](docs/screenshots/impact.png) | ![](docs/screenshots/grouped.png) | ![](docs/screenshots/focus.png) |

## Build

Toolchain setup (Blood 0.0.26, Clang, and the UI libraries) is in [docs/development.md](docs/development.md). Then:

```sh
blood test                                                   # all Blood tests
blood build bloodgraph.cli.main --release -o build/bloodgraph
blood build bloodgraph.desktop.main --release -o build/bloodgraph-desktop
(cd vscode && node --test)                                   # extension helpers
```

## Use

```sh
bloodgraph index path/to/repo                 # incremental; --full to re-parse everything
bloodgraph stats path/to/repo                 # metrics (add --json)
bloodgraph -C repo search processOrder
bloodgraph -C repo deps src/a.ts --transitive
bloodgraph -C repo dependents src/shared/money.ts
bloodgraph -C repo path src/main.ts src/db/connection.ts
bloodgraph cycles repo --fail-on-cycles       # exit 1 when cycles exist
bloodgraph validate repo                      # bloodgraph.yaml; exit 1 on error-severity violations
bloodgraph -C repo impact --working-tree      # or --base main [--head HEAD], or --file src/a.ts
bloodgraph -C repo export --format mermaid    # json | dot | mermaid | markdown | impact | violations
bloodgraph -C repo mcp                        # MCP server on stdio
bloodgraph open repo                          # launches bloodgraph-desktop

bloodgraph-desktop repo [--select src/a.ts] [--view graph|dashboard|search|settings] [--layout layered|force|grouped] [--focus]
```

Exit codes: 0 success, 1 check failed, 2 usage error, 3 the repository, index or git could not be read. The index goes to `$BLOODGRAPH_HOME`, else `$XDG_CACHE_HOME/bloodgraph`, else `~/.cache/bloodgraph`.

To try everything end to end on a temporary copy of the demo repository: `scripts/demo.sh build/bloodgraph`. The demo repository, [examples/sample-typescript-app](examples/sample-typescript-app/README.md), contains an intentional cycle, a layer violation, an unresolved import and a dynamic import.

## Performance

Measured on an i9-13900HX (WSL2), release build: a full index of 1,000 / 5,000 / 10,000 synthetic files takes 0.67 / 3.11 / 6.36 s. Incremental refresh is currently *slower* than a full index. See [bench/README.md](bench/README.md).

## Documentation

- [Architecture](docs/architecture.md)
- [Graph model](docs/graph-model.md)
- [Parser design](docs/parser-design.md)
- [Limitations](docs/limitations.md)
- [Roadmap](docs/roadmap.md)
- [Development](docs/development.md)
- [Progress checklist](PROGRESS.md)

## License

MIT, see [LICENSE](LICENSE).

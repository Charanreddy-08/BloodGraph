# Architecture

```text
 Local repository (read-only, untrusted)
        |
 bloodgraph.index.scan        walk + .gitignore + default excludes + size/binary guards
        |
 bloodgraph.extract           hand-written JS/TS/JSX/TSX tokenizer -> FileFacts
        |                     (imports, exports, symbols, calls, diagnostics)
 bloodgraph.resolve           relative / index / extensions / tsconfig paths / baseUrl /
        |                     workspace packages / externals; Unresolved is explicit
 bloodgraph.build_graph       typed nodes + typed edges with status and location
        |
 bloodgraph.index.store       SQLite (pure-Blood bsqlite via `sql`), versioned schema,
        |                     one write transaction per index run
        +--------------------+---------------------+
        |                    |                     |
 search (fuzzy)       impact (git CLI +      rules (bloodgraph.yaml)
                      reverse traversal)
        +--------------------+---------------------+
        |                    |                     |
  bloodgraph CLI      bloodgraph-desktop     bloodgraph mcp
```

## Packages

| Package | Directory | Caps | Role |
|---|---|---|---|
| `bloodgraph` | `core/` | none | Pure engine: model, tokenizer/extractor, resolver, graph builder, algorithms, metrics, impact, rules, search, layout, exports. Cannot touch files, processes or the clock. |
| `bloodgraph.index` | `index/` | Fs, Env, Clock, Stdio, Process | Scanner, git CLI integration, project config loading (tsconfig/package.json from disk), SQLite store, incremental indexing job. |
| `bloodgraph.cli` | `cli/` | Fs, Env, Clock, Stdio, Process, Scheduler | `bloodgraph` command and `bloodgraph mcp` (stdio MCP server). |
| `bloodgraph.desktop` | `desktop/` | Fs, Env, Clock, Stdio, Process, Scheduler (+ `ui` with FFI) | Native desktop application on Blood's `ui` package. |
| `feas` | `feas/` | none | Phase 0 UI feasibility prototype (kept as a reference). |

Outside Blood: `bench/` (Python generator + shell timing harness), `vscode/` (plain-JS VS Code
extension over the CLI's `--json` output). End-to-end tests over `examples/sample-typescript-app`
live in `index/job_tests.blood` and `cli/cli_tests.blood`.

The engine is independent of every front end: the CLI, the desktop app and the MCP server all
call the same `bloodgraph.index` job and the same `bloodgraph` functions.

## Data flow of one index run

1. **Scan** the root: sorted list of source files with size and mtime, skipped files with
   reasons, and non-source files the resolver may need (`package.json`, `tsconfig*.json`).
2. **Project config**: root `tsconfig.json`/`jsconfig.json` (following relative `extends`),
   root `package.json` workspaces and each workspace package's name/entry.
3. **Reuse or parse**: a file whose size and mtime match the stored record reuses its stored
   `FileFacts`; otherwise it is read and hashed, and only a changed hash triggers parsing.
   Parsing runs in chunks (`std.tasks.par_map` within a chunk); the chunk boundaries are the
   progress-reporting and cancellation points.
4. **Build** the whole graph from the complete facts set. Resolution depends on the global file
   set, so the graph is always rebuilt rather than patched; this is what makes an incremental run
   produce exactly the graph a full run would.
5. **Store** changed files, removed paths, all nodes and edges, and diagnostics in one SQLite
   write transaction, then mark the run complete. A run that never completes stays `running`;
   the next run sees it and performs a full rebuild.

## Design decisions

- **Hand-written tokenizer instead of Tree-sitter.** `pkg/tree_sitter` is a pure-Blood runtime but
  ships no grammar tables and supports only the JavaScript external scanner, so TypeScript/TSX
  cannot be parsed with it today. See [parser-design.md](parser-design.md).
- **Own graph structure instead of `pkg/graph`.** The model needs typed multi-edges, per-edge
  resolution status and locations, lookup by stable key, and edge-kind masks on every traversal.
  `pkg/graph` has no key lookup and moves ids on removal. The algorithms (iterative Tarjan, BFS,
  Kahn, condensation depth) are small.
- **Git through the CLI.** `pkg/git` reads `.git` directly but has no rename detection; the git
  CLI (`status --porcelain=v1 -z`, `diff --name-status -z -M`) reports renames and staged vs.
  unstaged state. It is invoked with separate argv entries (no shell) and validated refs.
- **Index outside the repository.** Analyzing a repository never writes into it.
- **Deterministic output.** Files are processed in path order, node ids are assigned in that
  order, and every algorithm breaks ties by node id.

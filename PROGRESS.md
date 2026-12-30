# BloodGraph progress

Legend:
- [x] done and verified by a command (test, build, run or screenshot);
- [~] partial (see note);
- [ ] not done.

Last verified 2026-12-30: `blood test` → 268 passed, 0 failed. `blood check`/`blood lint` per package (core, index, cli, desktop) report advice only. `node --test` in vscode/ → 6 passed. `scripts/demo.sh` exit 0. Desktop headless render + real window OK.

## Phase 0 — Feasibility
- [x] Blood 0.0.26 in WSL Ubuntu 26.04 (user-local clang 23 + sysroot; docs/development.md)
- [x] Native window + interactive canvas (`feas/`: headless PNG + real WSLg window)
- [x] Parser approach: hand-written tokenizer (tree_sitter ships no TS grammar; docs/parser-design.md)
- [x] SQLite via `sql` + `sql.sqlite` (pure-Blood bsqlite)
- [x] Git through the CLI (separate argv, no shell)

## Phase 1 — Analysis engine
- [x] Scanner: walk, .gitignore, excludes, size/binary guards, language detection, metadata
- [x] JS/TS/JSX/TSX lexer + extractor: imports (all forms), exports, re-exports, symbols, calls, dynamic import
- [x] Resolver: relative, index, extensions, tsconfig paths/baseUrl/extends, packages, workspaces, explicit Unresolved
- [x] Graph engine + algorithms (BFS/DFS, transitive, shortest path, SCC/cycles, topo, fan-in/out, depth, components, grouping)
- [x] Tests: invariants (`Graph.problems`), property tests (tokenizer termination, resolver containment, glob)

## Phase 2 — Storage and CLI
- [x] SQLite index: versioned schema, transactions, incremental == full (tested), interrupted-run recovery
- [~] Incremental speed: correct but slower than a full index (bench/README.md)
- [x] Fuzzy search
- [x] CLI: index, open, stats, search, deps, dependents, path, cycles, impact, validate, export, mcp; JSON output; exit codes 0/1/2/3 (cli/cli_tests.blood)
- [x] Exports: JSON, DOT, Mermaid, Markdown, impact, violations
- [x] Demo repository (examples/sample-typescript-app) + scripts/demo.sh

## Phase 3 — Native UI (desktop/)
- [x] Window, top bar with path field, cooperative indexing with progress and cancel
- [x] Explorer tree, graph canvas (layered/force/grouped), pan/zoom/drag/select/fit, focus depth + direction, filters
- [x] Inspector, search, dashboard (real metrics), settings; dark charcoal + deep red palette
- [x] Headless screenshots (docs/screenshots/) and `ui.Scene` render test
- [~] Panels have fixed widths (no splitter widget in `ui`). Node positions are not persisted. Scan and graph build briefly block the UI.

## Phase 4 — Git and architecture intelligence
- [x] Git status / diff (renames), potential static impact with paths, CLI + desktop + MCP
- [x] Rules engine (bloodgraph.yaml), violation reports, inspector/dashboard highlights

## Phase 5 — Polish
- [x] Benchmarks with measured numbers (bench/)
- [x] Docs: README, AGENTS.md, architecture, graph model, parser design, limitations, roadmap, development
- [~] CI (.github/workflows/ci.yml) written; it has not run on GitHub yet (no remote)
- [~] Keyboard shortcuts: only text-field input; no global shortcuts

## Phase 6 — Optional
- [x] MCP server (stdio, 8 tools; smoke-tested: initialize, tools/list, tools/call)
- [~] VS Code extension (vscode/): helper tests + CLI round trip from Node; not yet run inside VS Code
- [x] VS Code repository explorer (`BloodGraph: Explore Repository Graph`): checked with the real extension.js under a mocked `vscode` against the real CLI (sample app, NeuroViewUI-sized repo, 5,000-file synthetic repo), with headless Chrome screenshots of the webview

# Benchmarks

`bench/gen_repo.py OUT N` writes a deterministic synthetic TypeScript repository with N files:

- 50 files per directory, each about 60 lines: 9 functions, a class and an interface;
- 3–6 imports of earlier files, using relative paths and a tsconfig alias;
- about 1% of files form a 2-file import cycle with the next file;
- the first file of each directory has one external and one unresolved import.

`bench/run.sh BIN SIZES...` times the CLI on these repositories, with the index in a temp `BLOODGRAPH_HOME`. Run it from the repository root.

## Measured results

Measured on 2026-12-30 with `blood build --release` (Blood 0.0.26) in WSL2 Ubuntu 26.04 on an Intel i9-13900HX (32 threads), with repositories on the Linux filesystem. Each number is wall-clock seconds from a single run, including process start.

| files | full index | no-op refresh | 1 file changed | stats | cycles | impact | index size |
|---|---|---|---|---|---|---|---|
| 1000 | 0.67 | 1.04 | 1.01 | 0.20 | 0.20 | 0.18 | 9.9 MB |
| 5000 | 3.11 | 5.04 | 4.97 | 0.66 | 0.65 | 0.59 | 51 MB |
| 10000 | 6.36 | 10.12 | 10.12 | 1.22 | 1.20 | 1.23 | 103 MB |

The 1000-file repository has 12,000 symbols, 15,518 dependency edges, 5 cycle groups and 20 unresolved imports.

`stats`, `cycles` and `impact` use `--no-refresh`, so they load the stored graph without re-indexing.

**Known problem:** an incremental refresh is currently *slower* than a full re-index. Parsing is cheap and parallel. The cost is reading every stored record and `FileFacts` back from SQLite (pure-Blood `bsqlite`), and then rewriting the whole node and edge tables. Incremental indexing is correct (tests prove incremental == full), but it is not yet a speed-up. See [../docs/roadmap.md](../docs/roadmap.md).

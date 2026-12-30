# Notes for coding agents

- **Toolchain:** Blood 0.0.26 (pre-alpha), pinned in `workspace.blood`. Do not guess syntax. Copy idioms from existing files or the toolchain's `share/skill/examples`. Setup is in `docs/development.md`.
- **Layout:**
  - `core/` (package `bloodgraph`) is pure, with caps `[]`. Keep it free of I/O.
  - Host work goes in `index/`.
  - Front ends are `cli/`, `desktop/` and `vscode/`.
- **Naming:** names are unique across a whole package, not just a file. Private helpers carry a module prefix (`lx_`, `rs_`, `al_`, `ru_`, `ly_`, `ix_`, `dk_`, `cl_t_` for test helpers). Test names share that namespace.
- **Before claiming done**, run per package: `blood test`, `blood check <pkg>`, `blood lint <pkg>`. A bare `blood check` fails inside the third-party `walk` package. `node --test` in `vscode/`.
- **Safety rules (product requirements):**
  - never write into an analyzed repository;
  - never execute its code;
  - keep indexes local (outside the repo);
  - call git only with separate argv entries;
  - label impact as *potential static dependency impact*;
  - never fabricate metrics or test results.
- Record progress in `PROGRESS.md` and limitations in `docs/limitations.md`.

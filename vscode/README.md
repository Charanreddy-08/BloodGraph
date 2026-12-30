# BloodGraph for VS Code

A thin editor front end for the `bloodgraph` CLI. Every command runs the CLI with `--json` and shows the result. The extension does no analysis of its own and executes nothing from your repository.

| Command | What it does |
|---|---|
| BloodGraph: Index Repository | `bloodgraph index` (incremental) |
| Show Dependencies / Dependents of Current File | Quick pick, opens the chosen file |
| Show Potential Impact of Current File | `impact --file <current>` (or `--working-tree` with no file open). Paths go to the BloodGraph output channel. This is potential static dependency impact, not guaranteed runtime breakage. |
| Find Circular Dependencies | Cycle groups in the output channel |
| Validate Architecture Rules | `bloodgraph.yaml` violations go to the Problems panel |
| Explore Repository Graph | Interactive whole-repository file graph in a tab, works in any workspace the CLI can index. Folders are coloured, cycle members get a red ring. Click a node to see its dependencies (red) and dependents (grey), double-click to open it, search by path, hide externals, pan, zoom and drag. Follows the active editor. |
| Show File Neighbourhood Graph | Webview: dependents, the current file and its dependencies. Click a file to open it. |

![Explorer](../docs/screenshots/vscode-explorer.png)

The graph layout runs in the webview. Everything it draws comes from `bloodgraph export --format json` and `bloodgraph cycles`. Measured on a generated 5,000-file repository (5,101 nodes, 22,779 links): about 25 ms per layout step in Node, and it settles in roughly 250 steps.

## Setup

1. Build the CLI (see `docs/development.md`) and put `bloodgraph` on `PATH`, or point `bloodgraph.command` at it.
2. Install the extension: `code --install-extension` on a packaged `.vsix`, or copy this folder to `~/.vscode/extensions/bloodgraph`.

When the CLI runs inside WSL while VS Code runs on Windows:

```json
"bloodgraph.command": ["wsl", "-d", "Ubuntu", "--exec", "/home/you/bin/bloodgraph"],
"bloodgraph.wslPaths": true
```

## Tests

`node --test` runs the pure helpers in `lib.js` (path translation, argv construction, JSON → diagnostics). It needs no VS Code and no npm install.

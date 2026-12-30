# Graph model

Defined in `core/model.blood`. Node ids are dense `u64` indices assigned in path order, so output is deterministic. Every node also has a stable string **key**, which is what the store and the exports use.

## Nodes

| Kind | Key | Notes |
|---|---|---|
| Repository | `repo:<name>` | Root of the `Contains` tree |
| Directory | `dir:<path>` | |
| File | `file:<path>` | JS, TS, JSX or TSX source |
| Function, Class, Interface, TypeAlias, Enum, Constant, Method | `sym:<path>#<name>` (methods `Class.method`) | From the extractor; `loc` is the declaration |
| Module | `sym:<path>#<name>` | A TypeScript `namespace` / `module` declaration |
| External | `ext:<package or specifier>` (npm packages and Node builtins such as `ext:node:fs`), `ext:builtin:<Name>` | `ext:builtin:` is used for JS globals in `extends`/`implements` (e.g. `Error`). Never followed. |
| Unresolved | `unresolved:<from>\|<spec or name>` | One per failed import or unresolvable `extends`/`implements` name, so nothing is silently dropped |
| Service | | Reserved; not produced by the TS front end |

## Edges

`Edge { from, to, kind, status, loc, detail, type_only, dynamic }`. `status` is a `Resolution` (Resolved, External, Unresolved, Ambiguous). `detail` is the import specifier or exported name.

| Kind | Meaning |
|---|---|
| Contains | repository → directory → file → symbol |
| Imports | file → file / external / unresolved (static, dynamic, require) |
| Exports | file → own exported symbol, or file → file for re-exports |
| Calls | symbol/file → symbol by name, or → the imported file when the name is not found through its exports (best effort, see parser-design.md) |
| Extends, Implements | class/interface → class/interface, `ext:*`, `ext:builtin:*` or an Unresolved node |
| References, DependsOn | reserved; `DependsOn` counts as a dependency edge |

**Dependency edges** (`DEP_EDGES`) are Imports, Exports and DependsOn. Cycles, impact, depth, paths and rules all traverse this mask. Type-only imports are dependency edges and are flagged `type_only`.

Edges are deduplicated by (from, to, kind, detail). `Graph.problems()` checks the invariants (ids match positions, every key indexed, edges reference existing nodes, adjacency lists consistent with the edge list), and the model, build, store and index-job tests assert it is empty for the graphs they build.

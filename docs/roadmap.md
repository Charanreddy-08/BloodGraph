# Roadmap

Ordered by value.

1. **Make incremental indexing fast.** Load only the facts of unchanged files whose dependencies changed, or cache the resolved graph and patch the edges of changed files plus files that import them. Write only changed rows instead of rewriting the node and edge tables.
2. **Real TypeScript parsing.** Use Tree-sitter grammars once `pkg/tree_sitter` ships TypeScript/TSX tables and scanners. The `extract -> FileFacts` contract stays the same.
3. Resolver: `node_modules` package entry lookup (types only, no code execution), workspace `exports` maps, tsconfig project references.
4. File watcher (`pkg/watch`) for the desktop app.
5. More languages behind `FileFacts` (Python first).
6. VS Code extension: package a `.vsix`, add a test inside the VS Code extension host, decorate files on impact.
7. macOS and native Windows builds once the Blood toolchain supports them for `ui`.

# Parser design

## Why not Tree-sitter

The Blood package registry has `pkg/tree_sitter`, a pure-Blood Tree-sitter runtime. On toolchain 0.0.26 it ships **no grammar tables**, and the only external scanner it implements is JavaScript's. TypeScript and TSX need their own scanner (`<` generics vs. JSX, automatic semicolons, template strings), so they cannot be parsed with it today. Binding the C Tree-sitter library over FFI would mean vendoring and auditing C grammars, plus a native build on every platform. That was rejected for a first version.

## What is implemented instead

`core/lexer.blood` and `core/extract.blood` sit behind a language-independent contract: `extract(path, lang, src) -> FileFacts` (`core/facts.blood`). Nothing downstream (resolver, graph, index, UI) sees tokens, so a real parser can replace them file-for-file.

- **Tokenizer** (`tokenize`): one linear pass. It uses a mode stack for nested template substitutions and JSX, picks regex vs. division from the previous token, and never fails. Problems become `Diagnostic`s.
- **Declaration scanner** (`extract`):
  - Parses top-level statements and class bodies.
  - Inside other braces it only collects calls, `require("m")` and `import("m")`.
  - Produces imports (static, side-effect, dynamic, require, re-export, `export *`, `import x = require()`, type-only), exports, symbols (function, class with extends/implements, interface, type alias, enum, method, constant, variable, namespace) and calls attributed to the enclosing top-level symbol.

This is a **syntactic, best-effort extractor, not a full parser**. The exact limits are documented at the top of each source file and summarised in [limitations.md](limitations.md). The most visible ones:

- Declarations nested in function bodies are not symbols.
- Calls are name-based (`a.b.c(`). There is no type or scope resolution, so `Calls` edges link a caller to a *name*, not to a proven target.
- A few regex-after-`)` and TSX generic-arrow forms mis-lex.

## Tests

`lexer_tests.blood` and `extract_tests.blood` cover every import/export form, JSX/TSX, template nesting, ASI cases, overloads and decorators. They also include property tests asserting the tokenizer always terminates and covers the input.

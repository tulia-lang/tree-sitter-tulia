# tree-sitter-tulia

[Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for the [Tulia](https://github.com/tulia-lang/Tulia) programming language (`.tul`).

## Features

- Full grammar mirroring `docs/Tulia.g4` and `docs/TuliaLexer.g4`
- Hand-written external scanner (`src/scanner.c`) for:
  - Arbitrarily nested `/* ... */` block comments and `/** ... */` doc comments
  - Arbitrary-`#` raw strings (`r"..."`, `r#"..."#`, `r##"..."##`, ...)
  - Delimiter-balanced `f"..."` format strings with `{expr:spec}` interpolation and nested f-strings
- Standard editor queries in `queries/` (`highlights.scm`, `folds.scm`, `indents.scm`, `locals.scm`) compatible with Neovim, Helix, Zed, and GitHub Linguist

## Development

```bash
tree-sitter generate
tree-sitter test
node test/sync-check.mjs --tulia-dir <path-to-tulia>
```

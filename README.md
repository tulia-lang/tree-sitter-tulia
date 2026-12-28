# tree-sitter-tulia

[Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for the [Tulia](https://github.com/tulia-lang/Tulia) programming language (`.tul`).

## Features

- Full grammar mirroring `docs/Tulia.g4` and `docs/TuliaLexer.g4`
- Hand-written external scanner (`src/scanner.c`) for:
  - Arbitrarily nested `/* ... */` block comments and `/** ... */` doc comments
  - Arbitrary-`#` raw strings (`r"..."`, `r#"..."#`, `r##"..."##`, ...)
  - Delimiter-balanced `f"..."` format strings with `{expr:spec}` interpolation and nested f-strings
- Standard editor queries in `queries/` (`highlights.scm`, `folds.scm`, `indents.scm`, `locals.scm`) compatible with Neovim, Helix, Zed, and GitHub Linguist

## Version

The first two numbers of a version are those of the Tulia that it is for. The file `TULIA_VERSION` names the exact state that the checks use.

## Development

```bash
mise install
mise run test   # the tests of the grammar and the colours
mise run ci     # everything that GitHub runs
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains where things are and how to add a test.

# Contributing

Thank you for helping. The [general rules](https://github.com/tulia-lang/.github/blob/main/CONTRIBUTING.md) hold for every repository of Tulia, also about AI tools. This page has what is special here.

## Set up

You need Git, a C compiler, and [mise](https://mise.jdx.dev/getting-started.html), which fetches everything else in the right version:

```bash
git clone https://github.com/tulia-lang/tree-sitter-tulia.git
cd tree-sitter-tulia
mise trust && mise install
mise run ci
```

`mise run ci` takes about three minutes and is what GitHub runs, too. For `mise run fuzz`, its last part, you need both Clang with its sanitizers and GCC; `CLANG=clang-21 GCC=gcc-15 mise run ci` names others than `clang` and `gcc`.

## Make a change

| You want to change | Look in |
| --- | --- |
| How a program is taken apart | `grammar.js`, then `mise run generate` |
| Nested comments, raw strings and `f"..."` | `src/scanner.c`, written by hand |
| Colours, folding, indentation, scopes | `queries/` |
| The version of Tulia that all this is for | `TULIA_VERSION` |

- **Never edit `src/parser.c`, `src/grammar.json` or `src/node-types.json`.** They are generated from `grammar.js`, and are committed because editors need them.
- **Every construct has a test** in `test/corpus`: a piece of Tulia and its tree. `tree-sitter parse file.tul` prints a tree to copy, without the numbers. Read it before you commit it, since a wrong tree is a tree as well.
- **Colours have tests** in `test/highlight`: a comment points at the text above it and names what it should be.
- **In `queries/highlights.scm` the last rule that fits wins**, so exceptions stand below the general rule.

| Task | Checks |
| --- | --- |
| `mise run test` | the tests in `test/corpus` and `test/highlight` |
| `mise run check:grammar` | these, and that `src/` is up to date and every kind of node has a test |
| `mise run check:tulia` | that the words are those of Tulia, and that all its programs parse |
| `mise run check:files` | scripts, workflows and Markdown |
| `mise run fuzz 300` | the scanner, with random text for 300 seconds |

`mise run check:tulia` downloads the version of Tulia in `TULIA_VERSION`. With `TULIA_REPO=../Tulia` it takes your own checkout, and with `TULIA_VERSION=main` the newest state.

## A new version of Tulia

1. Put its tag into `TULIA_VERSION` and run `mise run check:tulia`. It names new words and programs that do not parse yet.
2. Compare `docs/Tulia.g4` and `docs/TuliaLexer.g4` with those of the version before: new syntax may also parse in a wrong way without an error.
3. Raise the version in `package.json` and `tree-sitter.json`. The first two numbers are those of Tulia, and the last one is our own: 0.2.3 is for Tulia 0.2.

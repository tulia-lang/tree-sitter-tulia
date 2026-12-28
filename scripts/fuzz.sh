#!/bin/bash
# Looks for mistakes in src/scanner.c, which is written by hand: strict warnings of two compilers,
# random edits of the corpus, and arbitrary text with AddressSanitizer and UBSan.
#
# Usage: scripts/fuzz.sh [seconds]     how long to try arbitrary text; 60 without it
#   TULIA_REPO   the checkout of Tulia, whose programs are where the fuzzer begins
#   CLANG, GCC   the compilers; clang and gcc without them
# A text that fails is kept in build/fuzz/found/, and `build/fuzz/<target> <file>` tries it again.
set -euo pipefail
cd "$(dirname "$0")/.."
seconds="${1:-60}"
clang="${CLANG:-clang}"
gcc="${GCC:-gcc}"
: "${TULIA_REPO:?run this with \`mise run fuzz\`, which fetches Tulia}"

work=build/fuzz
mkdir -p "$work/found"

echo "== warnings"
for compiler in "$gcc" "$clang"; do
  "$compiler" -std=c11 -Wall -Wextra -Werror -Isrc -c src/scanner.c -o "$work/scanner.o"
done

echo "== random edits of the corpus"
tree-sitter fuzz --iterations 10 --edits 5 > "$work/edits.log" 2>&1 || {
  cat "$work/edits.log"
  exit 1
}

echo "== arbitrary text, for $seconds seconds"
# The library that editors use, in the version of the program that generated the parser
version="v$(tree-sitter --version | cut -d ' ' -f 2)"
library="build/tree-sitter-$version"
if [[ ! -d "$library" ]]; then
  rm -rf "$library.partial"
  git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$version" \
    https://github.com/tree-sitter/tree-sitter.git "$library.partial" 2> /dev/null
  mv "$library.partial" "$library"
fi
sanitize=(-std=c11 -D_DEFAULT_SOURCE -g -O2 -fno-omit-frame-pointer
  "-fsanitize=fuzzer,address,undefined" -fno-sanitize-recover=all -Isrc)
"$clang" "${sanitize[@]}" test/fuzz/scanner.c src/parser.c src/scanner.c -o "$work/scanner" &
scanner=$!
"$clang" "${sanitize[@]}" -I"$library/lib/include" -I"$library/lib/src" \
  test/fuzz/parser.c src/parser.c src/scanner.c "$library/lib/src/lib.c" -o "$work/parser" &
parser=$!
wait "$scanner"
wait "$parser"

# Small programs of Tulia, one in each file
rm -rf "$work/seeds"
mkdir -p "$work/seeds"
find "$TULIA_REPO/tests/lang/lexical" "$TULIA_REPO/tests/lang/syntax" -name '*.tul' \
  -exec cp -t "$work/seeds" {} +
# What the scanner reads begins with a token of its own
printf '/* a /* b */ c */' > "$work/seeds/comment"
printf 'r##"a "# b"##' > "$work/seeds/raw"
printf 'a {{b}} \\" {c:>8}"' > "$work/seeds/format"

# try <target> <longest text>: half of the time for each target
try() {
  mkdir -p "$work/corpus-$1"
  if ! "$work/$1" -max_total_time=$((seconds / 2)) -timeout=10 -rss_limit_mb=1024 -max_len="$2" \
    -dict=test/fuzz/tokens.dict -artifact_prefix="$work/found/$1-" \
    "$work/corpus-$1" "$work/seeds" 2> "$work/$1.log"; then
    tail -n 60 "$work/$1.log"
    return 1
  fi
  echo "$1: $(grep '^Done' "$work/$1.log")"
}
try scanner 200
try parser 400

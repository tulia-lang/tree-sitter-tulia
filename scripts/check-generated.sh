#!/bin/bash
# Fails when src/ is not what `tree-sitter generate` makes from grammar.js.
set -euo pipefail
cd "$(dirname "$0")/.."

new=build/generated
rm -rf "$new"
mkdir -p "$new"
tree-sitter generate --output "$new"
for file in parser.c grammar.json node-types.json; do
  if ! cmp "src/$file" "$new/$file"; then
    echo "src/$file does not fit grammar.js; run \`mise run generate\` and commit src/" >&2
    exit 1
  fi
done
echo "ok: src/ is up to date"

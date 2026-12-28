#!/usr/bin/env node
// Every kind of node that the grammar can make appears in a tree of test/corpus.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const kinds = JSON.parse(readFileSync(join(root, "src", "node-types.json"), "utf8"))
  .filter((kind) => kind.named)
  .map((kind) => kind.type);

const seen = new Set();
const corpus = join(root, "test", "corpus");
for (const name of readdirSync(corpus)) {
  // The tree of a test stands between its `---` and the `===` of the next one
  for (const part of readFileSync(join(corpus, name), "utf8").split(/^---$/m).slice(1)) {
    for (const node of part.split(/^===/m)[0].matchAll(/\((\w+)/g)) seen.add(node[1]);
  }
}

const missing = kinds.filter((kind) => !seen.has(kind));
assert.deepEqual(missing, [], `no test in test/corpus has these nodes: ${missing.join(", ")}`);
console.log(`ok: the corpus has all ${kinds.length} kinds of nodes`);

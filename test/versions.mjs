#!/usr/bin/env node
// The version of this repository is the same everywhere, and belongs to the version of Tulia.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (name) => readFileSync(join(import.meta.dirname, "..", name), "utf8");
const version = JSON.parse(read("package.json")).version;
assert.equal(JSON.parse(read("tree-sitter.json")).metadata.version, version, "package.json and tree-sitter.json have different versions");

const tulia = read("TULIA_VERSION").trim();
const tag = /^v(\d+\.\d+)\.\d+$/.exec(tulia);
if (tag) {
  // Version 0.2.x of the grammar is for Tulia 0.2, and the last number is its own
  assert.equal(version.split(".").slice(0, 2).join("."), tag[1], `version ${version} does not belong to Tulia ${tulia}`);
} else {
  // Git fetches a commit only by its full name, and a branch would change without us
  assert.match(tulia, /^[0-9a-f]{40}$/, "TULIA_VERSION is a tag such as v0.1.0, or a commit with all its 40 digits");
}
console.log(`ok: version ${version}, for Tulia ${tulia}`);

#!/usr/bin/env node
// Every program that Tulia accepts parses without an error, and each query runs over std.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tuliaFolder, validFiles } from "./lib/tulia.mjs";

const root = join(import.meta.dirname, "..");
const files = validFiles(tuliaFolder());
const temporary = mkdtempSync(join(tmpdir(), "tulia-"));

function treeSitter(...args) {
  const run = spawnSync("tree-sitter", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 30 });
  if (run.error) throw run.error;
  return run;
}

try {
  const list = join(temporary, "files");
  writeFileSync(list, files.join("\n") + "\n");
  // Only files with an error are printed, one on each line
  const parse = treeSitter("parse", "--quiet", "--paths", list);
  assert.equal(parse.status, 0, `Tulia accepts these files, and the grammar does not:\n${parse.stdout}${parse.stderr}`);
  console.log(`ok: ${files.length} files of Tulia have no error`);

  const std = files.filter((file) => /[\\/]std[\\/]/.test(file));
  writeFileSync(list, std.join("\n") + "\n");
  for (const name of readdirSync(join(root, "queries"))) {
    const query = treeSitter("query", "--captures", "--paths", list, join("queries", name));
    assert.equal(query.status, 0, `queries/${name}:\n${query.stderr}`);
    assert.match(query.stdout, /capture/, `queries/${name} finds nothing in std`);
  }
  console.log(`ok: all queries run over the ${std.length} files of std`);
} finally {
  rmSync(temporary, { recursive: true });
}

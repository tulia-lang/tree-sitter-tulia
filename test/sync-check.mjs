#!/usr/bin/env node
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");

const argIdx = process.argv.indexOf("--tulia-dir");
const tuliaRepo =
  argIdx !== -1 ? process.argv[argIdx + 1] : process.env.TULIA_REPO;

if (!tuliaRepo) {
  console.log("SKIP: set TULIA_REPO=<path> or pass --tulia-dir <path> to verify sync with TuliaLexer.g4");
  process.exit(0);
}

const lexerPath = join(tuliaRepo, "docs", "TuliaLexer.g4");
assert.ok(existsSync(lexerPath), `TuliaLexer.g4 not found at ${lexerPath}`);

const lexerText = readFileSync(lexerPath, "utf8");
const grammarText = readFileSync(resolve(repoRoot, "grammar.js"), "utf8");

const extractLiterals = (prefix) => {
  const re = new RegExp(`^${prefix}[A-Z0-9_]+\\s*:\\s*'([^']+)'\\s*;`, "gm");
  const out = [];
  let m;
  while ((m = re.exec(lexerText)) !== null) {
    out.push(m[1]);
  }
  return out;
};

const lexerKeywords = extractLiterals("KW_");
const lexerContextual = extractLiterals("CTX_");
const lexerOps = [
  ...extractLiterals("OP_"),
  ...extractLiterals("ASSIGN"),
  ...extractLiterals("SYM_ARROW"),
  ...extractLiterals("SYM_FAT_ARROW"),
  ...extractLiterals("SYM_GENERIC_L"),
  ...extractLiterals("SYM_DOT_LBRACE")
];

const hasLiteral = (lit) =>
  grammarText.includes(`'${lit}'`) || grammarText.includes(`"${lit}"`);

const missingKw = lexerKeywords.filter((k) => !hasLiteral(k));
const missingCtx = lexerContextual.filter((k) => !hasLiteral(k));
const missingOps = lexerOps.filter((op) => !hasLiteral(op));

assert.deepEqual(missingKw, [], `Reserved keywords missing from grammar.js: ${missingKw.join(", ")}`);
assert.deepEqual(missingCtx, [], `Contextual keywords missing from grammar.js: ${missingCtx.join(", ")}`);
assert.deepEqual(missingOps, [], `Operators missing from grammar.js: ${missingOps.join(", ")}`);

console.log(
  `PASS: tree-sitter grammar.js sync check (${lexerKeywords.length} reserved keywords, ${lexerContextual.length} contextual keywords, ${lexerOps.length} operators)`
);

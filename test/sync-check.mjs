#!/usr/bin/env node
// The grammar and docs/TuliaLexer.g4 of Tulia have the same words and operators.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lexerTexts, tuliaFolder } from "./lib/tulia.mjs";

const lexer = readFileSync(join(tuliaFolder(), "docs", "TuliaLexer.g4"), "utf8");
const grammar = JSON.parse(readFileSync(join(import.meta.dirname, "..", "src", "grammar.json"), "utf8"));

/** Every fixed text in the rules, such as `fun` or `<-`. */
function fixedTexts(rule, into) {
  if (Array.isArray(rule)) rule.forEach((part) => fixedTexts(part, into));
  else if (rule && typeof rule === "object" && rule.type === "STRING") into.add(rule.value);
  // Inside of a token are the parts of a literal, such as the `b"` of a byte string
  else if (rule && typeof rule === "object" && !/^(IMMEDIATE_)?TOKEN$/.test(rule.type)) {
    Object.values(rule).forEach((part) => fixedTexts(part, into));
  }
  return into;
}

const words = lexerTexts(lexer, "KW_", "CTX_");
const symbols = lexerTexts(lexer, "OP_", "ASSIGN", "SYM_", "[LR](?:PAREN|BRACKET|BRACE)", "COLON");
const ours = [...fixedTexts(grammar.rules, new Set())];
const theirs = [...words, ...symbols];

const missing = theirs.filter((text) => !ours.includes(text));
const old = ours.filter((text) => !theirs.includes(text));
assert.deepEqual(missing, [], `Tulia has these, and grammar.js does not: ${missing.join("  ")}`);
assert.deepEqual(old, [], `grammar.js has these, and Tulia does not (any more): ${old.join("  ")}`);
console.log(`ok: ${words.length} words and ${symbols.length} symbols are those of Tulia`);

/// @file
/// @brief External Tree-sitter scanner for Tulia's context-sensitive lexical constructs:
///        nested block comments, arbitrary-`#` raw strings, and `f"..."` interpolation.

#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <wctype.h>

enum TokenType {
  BLOCK_COMMENT,
  DOC_BLOCK_COMMENT,
  RAW_STRING,
  FSTRING_START,
  FSTRING_TEXT,
  FSTRING_EXPR_START,
  FSTRING_FORMAT_SPEC,
  FSTRING_EXPR_END,
  FSTRING_END,
  ERROR_SENTINEL
};

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }
static inline void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

static void skip_whitespace(TSLexer *lexer) {
  while (!lexer->eof(lexer) &&
         (lexer->lookahead == ' ' || lexer->lookahead == '\t' ||
          lexer->lookahead == '\r' || lexer->lookahead == '\n' ||
          lexer->lookahead == '\v' || lexer->lookahead == '\f')) {
    skip(lexer);
  }
}

/// @brief Scans a nested block comment (`/* ... */` or `/** ... */`).
static bool scan_block_comment(TSLexer *lexer, const bool *valid_symbols) {
  if (lexer->lookahead != '/') {
    return false;
  }
  advance(lexer);
  if (lexer->lookahead != '*') {
    return false;
  }
  advance(lexer);

  bool is_doc = false;
  uint32_t depth = 1;

  if (lexer->lookahead == '*') {
    advance(lexer);
    if (lexer->lookahead == '/') {
      // `/**/` is an empty regular block comment.
      advance(lexer);
      lexer->result_symbol =
          valid_symbols[BLOCK_COMMENT] ? BLOCK_COMMENT : DOC_BLOCK_COMMENT;
      lexer->mark_end(lexer);
      return true;
    }
    if (lexer->lookahead != '*') {
      is_doc = true;
    }
  }

  while (!lexer->eof(lexer) && depth > 0) {
    if (lexer->lookahead == '/') {
      advance(lexer);
      if (lexer->lookahead == '*') {
        advance(lexer);
        depth++;
      }
    } else if (lexer->lookahead == '*') {
      advance(lexer);
      if (lexer->lookahead == '/') {
        advance(lexer);
        depth--;
      }
    } else {
      advance(lexer);
    }
  }

  if (depth != 0) {
    return false;
  }

  lexer->mark_end(lexer);
  if (is_doc && valid_symbols[DOC_BLOCK_COMMENT]) {
    lexer->result_symbol = DOC_BLOCK_COMMENT;
  } else if (valid_symbols[BLOCK_COMMENT]) {
    lexer->result_symbol = BLOCK_COMMENT;
  } else {
    return false;
  }
  return true;
}

/// @brief Scans an arbitrary-`#` raw string literal (`r"..."`, `r#"..."#`, ...).
static bool scan_raw_string(TSLexer *lexer) {
  if (lexer->lookahead != 'r') {
    return false;
  }
  advance(lexer);

  uint32_t hashes = 0;
  while (lexer->lookahead == '#') {
    advance(lexer);
    hashes++;
  }
  if (lexer->lookahead != '"') {
    return false;
  }
  advance(lexer);

  while (!lexer->eof(lexer)) {
    if (lexer->lookahead == '"') {
      advance(lexer);
      uint32_t closing = 0;
      while (closing < hashes && lexer->lookahead == '#') {
        advance(lexer);
        closing++;
      }
      if (closing == hashes) {
        lexer->mark_end(lexer);
        lexer->result_symbol = RAW_STRING;
        return true;
      }
    } else {
      advance(lexer);
    }
  }
  return false;
}

/// @brief Scans `f"` starting a format string literal.
static bool scan_fstring_start(TSLexer *lexer) {
  if (lexer->lookahead != 'f') {
    return false;
  }
  advance(lexer);
  if (lexer->lookahead != '"') {
    return false;
  }
  advance(lexer);
  lexer->mark_end(lexer);
  lexer->result_symbol = FSTRING_START;
  return true;
}

/// @brief Scans text, `{`, or closing `"` inside an `f"..."` body.
static bool scan_fstring_body(TSLexer *lexer, const bool *valid_symbols) {
  if (lexer->eof(lexer) || lexer->lookahead == '\n' || lexer->lookahead == '\r') {
    return false;
  }

  if (lexer->lookahead == '"' && valid_symbols[FSTRING_END]) {
    advance(lexer);
    lexer->mark_end(lexer);
    lexer->result_symbol = FSTRING_END;
    return true;
  }

  bool has_content = false;

  while (!lexer->eof(lexer) && lexer->lookahead != '\n' &&
         lexer->lookahead != '\r') {
    if (lexer->lookahead == '"') {
      break;
    }
    if (lexer->lookahead == '{') {
      lexer->mark_end(lexer);
      advance(lexer);
      if (lexer->lookahead == '{') {
        advance(lexer);
        has_content = true;
        continue;
      }
      if (has_content) {
        lexer->result_symbol = FSTRING_TEXT;
        return true;
      }
      if (valid_symbols[FSTRING_EXPR_START]) {
        lexer->mark_end(lexer);
        lexer->result_symbol = FSTRING_EXPR_START;
        return true;
      }
      return false;
    }
    if (lexer->lookahead == '}') {
      advance(lexer);
      if (lexer->lookahead == '}') {
        advance(lexer);
        has_content = true;
        continue;
      }
      return false;
    }
    if (lexer->lookahead == '\\') {
      advance(lexer);
      if (lexer->eof(lexer) || lexer->lookahead == '\n' ||
          lexer->lookahead == '\r') {
        return false;
      }
      advance(lexer);
      has_content = true;
      continue;
    }
    advance(lexer);
    has_content = true;
  }

  if (has_content && valid_symbols[FSTRING_TEXT]) {
    lexer->mark_end(lexer);
    lexer->result_symbol = FSTRING_TEXT;
    return true;
  }
  return false;
}

/// @brief Scans an optional format specifier `:...` immediately followed by `}`.
static bool scan_fstring_format_spec(TSLexer *lexer) {
  if (lexer->lookahead != ':') {
    return false;
  }
  advance(lexer);

  while (!lexer->eof(lexer) && lexer->lookahead != '}' &&
         lexer->lookahead != '"' && lexer->lookahead != '\n' &&
         lexer->lookahead != '\r') {
    advance(lexer);
  }

  if (lexer->lookahead != '}') {
    return false;
  }

  lexer->mark_end(lexer);
  lexer->result_symbol = FSTRING_FORMAT_SPEC;
  return true;
}

void *tree_sitter_tulia_external_scanner_create(void) { return NULL; }
void tree_sitter_tulia_external_scanner_destroy(void *payload) { (void)payload; }
unsigned tree_sitter_tulia_external_scanner_serialize(void *payload,
                                                      char *buffer) {
  (void)payload;
  (void)buffer;
  return 0;
}
void tree_sitter_tulia_external_scanner_deserialize(void *payload,
                                                    const char *buffer,
                                                    unsigned length) {
  (void)payload;
  (void)buffer;
  (void)length;
}

bool tree_sitter_tulia_external_scanner_scan(void *payload, TSLexer *lexer,
                                             const bool *valid_symbols) {
  (void)payload;

  // Never fire during error recovery.
  if (valid_symbols[ERROR_SENTINEL]) {
    return false;
  }

  // Inside an f-string body, whitespace is significant text — do not skip it.
  if (valid_symbols[FSTRING_TEXT] || valid_symbols[FSTRING_END] ||
      valid_symbols[FSTRING_EXPR_START]) {
    return scan_fstring_body(lexer, valid_symbols);
  }

  skip_whitespace(lexer);

  if (valid_symbols[FSTRING_FORMAT_SPEC] && lexer->lookahead == ':') {
    if (scan_fstring_format_spec(lexer)) {
      return true;
    }
    return false;
  }

  if (valid_symbols[FSTRING_EXPR_END] && lexer->lookahead == '}') {
    advance(lexer);
    lexer->mark_end(lexer);
    lexer->result_symbol = FSTRING_EXPR_END;
    return true;
  }

  if ((valid_symbols[BLOCK_COMMENT] || valid_symbols[DOC_BLOCK_COMMENT]) &&
      lexer->lookahead == '/') {
    return scan_block_comment(lexer, valid_symbols);
  }

  if (valid_symbols[RAW_STRING] && lexer->lookahead == 'r') {
    return scan_raw_string(lexer);
  }

  if (valid_symbols[FSTRING_START] && lexer->lookahead == 'f') {
    return scan_fstring_start(lexer);
  }

  return false;
}

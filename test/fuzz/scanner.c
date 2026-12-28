/// @file
/// @brief Gives arbitrary text to src/scanner.c alone, for libFuzzer.
///
/// Without the parser around it, this tries thousands of times as many texts as parser.c does.
/// It asks the scanner only for the sets of tokens that the parser can ask for, and checks what the
/// parser relies on: a token that was asked for, and an end that lies in the text.

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#include "tree_sitter/parser.h"

const TSLanguage *tree_sitter_tulia(void);
bool tree_sitter_tulia_external_scanner_scan(void *payload, TSLexer *lexer,
                                             const bool *valid_symbols);

/// @brief The text in place of the one that Tree-sitter would read from an editor.
typedef struct {
  TSLexer lexer; ///< First, so that a pointer to it is one to the whole.
  const uint8_t *text;
  size_t size;
  size_t position;
  size_t end;           ///< Where the token ends, once it was marked.
  size_t advances_late; ///< How often the scanner went on behind the end.
  bool marked;
} Text;

static void fail(const char *what) {
  fprintf(stderr, "the scanner %s\n", what);
  abort();
}

static void look(Text *text) {
  text->lexer.lookahead = text->position < text->size ? text->text[text->position] : 0;
}

static void text_advance(TSLexer *lexer, bool skip) {
  (void)skip;
  Text *text = (Text *)lexer;
  if (text->position < text->size) {
    text->position++;
  } else if (++text->advances_late > 16) {
    fail("does not stop at the end of the text");
  }
  look(text);
}

static void text_mark_end(TSLexer *lexer) {
  Text *text = (Text *)lexer;
  text->end = text->position;
  text->marked = true;
}

static bool text_eof(const TSLexer *lexer) {
  const Text *text = (const Text *)lexer;
  return text->position >= text->size;
}

static uint32_t text_get_column(TSLexer *lexer) {
  return (uint32_t)((Text *)lexer)->position;
}

static bool text_is_at_included_range_start(const TSLexer *lexer) {
  (void)lexer;
  return false;
}

static void text_log(const TSLexer *lexer, const char *format, ...) {
  (void)lexer;
  (void)format;
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
  const TSLanguage *language = tree_sitter_tulia();
  uint16_t sets = 0;
  for (uint32_t state = 0; state < language->state_count; state++) {
    uint16_t set = language->lex_modes[state].external_lex_state;
    if (set > sets) {
      sets = set;
    }
  }

  // Set 0 asks for nothing, and Tree-sitter does not call the scanner for it
  for (uint16_t set = 1; set <= sets; set++) {
    const bool *valid = language->external_scanner.states + set * language->external_token_count;
    Text text = {
        .lexer =
            {
                .result_symbol = UINT16_MAX,
                .advance = text_advance,
                .mark_end = text_mark_end,
                .get_column = text_get_column,
                .is_at_included_range_start = text_is_at_included_range_start,
                .eof = text_eof,
                .log = text_log,
            },
        .text = data,
        .size = size,
    };
    look(&text);
    if (!tree_sitter_tulia_external_scanner_scan(NULL, &text.lexer, valid)) {
      continue;
    }
    if (text.lexer.result_symbol >= language->external_token_count ||
        !valid[text.lexer.result_symbol]) {
      fail("found a token that nobody asked for");
    }
    // An empty token would be found again and again
    if (text.marked ? text.end == 0 : text.position == 0) {
      fail("found a token without text");
    }
  }
  return 0;
}

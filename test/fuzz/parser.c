/// @file
/// @brief Parses arbitrary bytes, changes them, and parses again, for libFuzzer.
///
/// Tree-sitter checks the tables that it generates, but nobody checks src/scanner.c. The sanitizers
/// report a read or write outside of memory, and libFuzzer reports a parser that does not end.

#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include <tree_sitter/api.h>

const TSLanguage *tree_sitter_tulia(void);

/// @brief The position in lines and columns, as an editor would give it.
static TSPoint point_at(const char *text, uint32_t offset) {
  TSPoint point = {0, 0};
  for (uint32_t i = 0; i < offset; i++) {
    if (text[i] == '\n') {
      point.row++;
      point.column = 0;
    } else {
      point.column++;
    }
  }
  return point;
}

/// @brief Goes through all nodes, and stops when one lies outside of the text.
static void visit(TSTree *tree, uint32_t size) {
  TSTreeCursor cursor = ts_tree_cursor_new(ts_tree_root_node(tree));
  for (;;) {
    TSNode node = ts_tree_cursor_current_node(&cursor);
    if (ts_node_start_byte(node) > ts_node_end_byte(node) || ts_node_end_byte(node) > size) {
      abort();
    }
    if (ts_tree_cursor_goto_first_child(&cursor)) {
      continue;
    }
    while (!ts_tree_cursor_goto_next_sibling(&cursor)) {
      if (!ts_tree_cursor_goto_parent(&cursor)) {
        ts_tree_cursor_delete(&cursor);
        return;
      }
    }
  }
}

int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {
  static TSParser *parser = NULL;
  if (parser == NULL) {
    parser = ts_parser_new();
    if (!ts_parser_set_language(parser, tree_sitter_tulia())) {
      abort();
    }
  }

  // A copy of exactly this size, so that one byte too far is noticed
  const char *text = (const char *)data;
  uint32_t length = (uint32_t)size;
  TSTree *tree = ts_parser_parse_string(parser, NULL, text, length);
  if (tree == NULL) {
    abort();
  }
  visit(tree, length);

  // Editors parse again after each key, beginning in the middle: take out a few bytes
  if (length > 0) {
    uint32_t hash = 2166136261u;
    for (uint32_t i = 0; i < length; i++) {
      hash = (hash ^ data[i]) * 16777619u;
    }
    uint32_t start = hash % length;
    uint32_t removed = 1 + (hash >> 16) % 8;
    if (removed > length - start) {
      removed = length - start;
    }
    uint32_t rest = length - removed;
    char *changed = malloc(rest > 0 ? rest : 1);
    memcpy(changed, text, start);
    memcpy(changed + start, text + start + removed, rest - start);

    TSInputEdit edit = {
        .start_byte = start,
        .old_end_byte = start + removed,
        .new_end_byte = start,
        .start_point = point_at(text, start),
        .old_end_point = point_at(text, start + removed),
        .new_end_point = point_at(text, start),
    };
    ts_tree_edit(tree, &edit);
    TSTree *again = ts_parser_parse_string(parser, tree, changed, rest);
    if (again == NULL) {
      abort();
    }
    visit(again, rest);
    ts_tree_delete(again);
    free(changed);
  }

  ts_tree_delete(tree);
  return 0;
}

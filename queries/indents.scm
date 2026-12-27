[
  (block)
  (struct_declaration)
  (enum_declaration)
  (interface_declaration)
  (fits_declaration)
  (match_expression)
  (select_expression)
  (region_block)
  (array_literal)
  (anon_struct_literal)
  (struct_literal_suffix)
  (parameter_list)
  (argument_list)
] @indent.begin

[
  "}"
  "]"
  ")"
] @indent.end

[
  "}"
  "]"
  ")"
  "else"
  "then"
  "finally"
] @indent.branch

[
  (line_comment)
  (doc_line_comment)
  (block_comment)
  (doc_block_comment)
  (string_literal)
  (raw_string_literal)
] @indent.ignore

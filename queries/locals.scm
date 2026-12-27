; Scopes
[
  (source_file)
  (block)
  (function_declaration)
  (method_declaration)
  (local_function_declaration)
  (closure_expression)
  (for_statement)
  (region_block)
  (match_arm)
  (select_arm)
] @local.scope

; Definitions
(function_declaration
  name: (identifier) @local.definition)
(local_function_declaration
  name: (identifier) @local.definition)
(var_declaration
  name: (identifier) @local.definition)
(const_declaration
  name: (identifier) @local.definition)
(required_parameter
  name: (identifier) @local.definition)
(default_parameter
  name: (identifier) @local.definition)
(variadic_parameter
  name: (identifier) @local.definition)
(for_clause
  binding: (identifier) @local.definition)
(for_clause
  key: (identifier) @local.definition)
(for_clause
  value: (identifier) @local.definition)
(region_block
  name: (identifier) @local.definition)
(generic_parameter
  name: (identifier) @local.definition)

; References
(identifier) @local.reference

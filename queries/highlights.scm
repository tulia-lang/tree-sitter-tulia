; Comments
(line_comment) @comment
(block_comment) @comment
(doc_line_comment) @comment.documentation
(doc_block_comment) @comment.documentation

; Directives & Attributes
(directive
  "@" @punctuation.special
  name: (identifier) @attribute)

(call_options
  "@" @punctuation.special)

(call_option
  name: "region" @keyword)
(call_option
  name: (identifier) @variable.parameter)

; Declarations & Names
(import_declaration
  path: (module_path) @module)
(import_declaration
  alias: (identifier) @module)

(function_declaration
  name: (identifier) @function)
(function_declaration
  name: (method_name) @function.method)
(function_declaration
  receiver_type: (identifier) @type)

(method_declaration
  name: (method_name) @function.method)

(intrinsic_function_declaration
  name: (identifier) @function.builtin)

(extern_function_declaration
  "extern" @keyword
  name: (identifier) @function)

(local_function_declaration
  name: (identifier) @function)

(interface_method
  name: (method_name) @function.method)

(top_operator_declaration
  type: (identifier) @type
  operator: (operator_symbol) @function.method)

(struct_declaration
  name: (identifier) @type)

(enum_declaration
  name: (identifier) @type)

(enum_variant
  name: (identifier) @constant)

(interface_declaration
  name: (identifier) @type)

(fits_declaration
  type: (identifier) @type)

(type_alias
  name: (identifier) @type)

(const_declaration
  name: (identifier) @constant)

(field_declaration
  name: (identifier) @variable.member)

(field_initializer
  name: (identifier) @variable.member)

(required_parameter
  name: (identifier) @variable.parameter)

(default_parameter
  name: (identifier) @variable.parameter)

(variadic_parameter
  name: (identifier) @variable.parameter)

(generic_parameter
  name: (identifier) @type)

(label_prefix
  name: (identifier) @label)

; Calls & Field Access
(call_expression
  function: (identifier) @function.call)

(call_expression
  function: (generic_identifier
    (identifier) @function.call))

(call_expression
  function: (postfix_expression
    (field_expression
      field: (identifier) @function.method.call)))

(field_expression
  field: (identifier) @variable.member)

(field_expression
  field: "wait" @keyword.coroutine)

; Types & Built-ins
(qualified_type
  (identifier) @type)

((identifier) @type.builtin
  (#match? @type.builtin "^(bool|char|str|isize|usize|f32|f64|bigint|bigrat|bigfloat|[iu][1-9][0-9]*|String|Region|Any|RawPtr|Task|Chan|Union|Option|Result|Ordering|FmtBuf|Simd)$"))

((identifier) @constant.builtin
  (#match? @constant.builtin "^(Some|None|Ok|Err)$"))

((call_expression
  function: (identifier) @function.builtin)
  (#match? @function.builtin "^(assert|check|panic|print|println|eprint|eprintln|dbg|size_of|align_of|type_name|forget|active_region|ptr_read|ptr_write|ptr_offset|drop_in_place|relocate_in_place|slice_from_raw)$"))

((identifier) @type
  (#match? @type "^[A-Z][A-Za-z0-9_]*$"))

; Literals
(integer_literal) @number
(float_literal) @number.float
(boolean_literal) @boolean
(char_literal) @character
(string_literal) @string
(raw_string_literal) @string
(byte_string_literal) @string.special

(format_string
  (fstring_start) @string
  (fstring_end) @string)
(fstring_text) @string
(format_interpolation
  (fstring_expr_start) @punctuation.special
  (fstring_expr_end) @punctuation.special)
(fstring_format_spec) @string.special

; Self & Wildcards
"self" @variable.builtin
"Self" @type.builtin
"_" @variable.builtin

; Keywords
[
  "if"
  "else"
  "then"
  "for"
  "match"
  "return"
  "break"
  "continue"
  "yield"
  "finally"
] @keyword.control

[
  "cor"
  "wait"
  "region"
  "move"
] @keyword.coroutine

[
  "fun"
  "struct"
  "enum"
  "interface"
  "type"
  "const"
  "var"
  "op"
  "fits"
  "import"
  "as"
] @keyword

[
  "pub"
  "packed"
  "mut"
] @keyword.modifier

[
  "and"
  "or"
  "not"
] @keyword.operator

(select_expression "select" @keyword.control)
(select_arm "after" @keyword.control)
(region_block option: _ @keyword)
(for_clause "by" @keyword.control)

; Operators & Punctuation
[
  "=" "+=" "-=" "*=" "/=" "%=" "**=" "&=" "|=" "^=" "<<=" ">>="
  "==" "!=" "<" "<=" ">" ">=" "<=>"
  "+" "-" "*" "/" "%" "**"
  "&" "|" "^" "~" "<<" ">>"
  "<-" "->" "=>"
  ".." "..." "?"
] @operator

[
  "(" ")" "[" "]" "{" "}" "![" ".{"
] @punctuation.bracket

[
  "," ";" ":" "."
] @punctuation.delimiter

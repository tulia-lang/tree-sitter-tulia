/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  OR: 1,
  AND: 2,
  CMP: 3,
  BIT_OR: 4,
  BIT_XOR: 5,
  BIT_AND: 6,
  SHIFT: 7,
  ADD: 8,
  MUL: 9,
  POW: 10,
  CAST: 11,
  UNARY: 12,
  POSTFIX: 13,
};

function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)), optional(','));
}

function commaSep(rule) {
  return optional(commaSep1(rule));
}

module.exports = grammar({
  name: 'tulia',

  extras: ($) => [
    /[\s\u000B\f]+/,
    $.doc_line_comment,
    $.line_comment,
    $.doc_block_comment,
    $.block_comment,
  ],

  word: ($) => $._ident_token,

  externals: ($) => [
    $.block_comment,
    $.doc_block_comment,
    $.raw_string_literal,
    $.fstring_start,
    $.fstring_text,
    $.fstring_expr_start,
    $.fstring_format_spec,
    $.fstring_expr_end,
    $.fstring_end,
    $._error_sentinel,
  ],

  conflicts: ($) => [
    [$.select_arm, $.identifier],
    [$.select_expression, $.identifier],
    [$.labeled_statement, $.labeled_expression],
    [$._primary_expression, $.labeled_expression],
    [$.for_clause],
    [$.for_statement, $._primary_expression],
    [$._statement, $._primary_expression],
  ],

  rules: {
    source_file: ($) =>
      repeat(choice($.import_declaration, $.fits_declaration, $._top_item)),

    // =========================================================================
    // Declarations
    // =========================================================================

    import_declaration: ($) =>
      seq(
        'import',
        field('path', $.module_path),
        optional(seq('as', field('alias', $.identifier))),
        ';'
      ),

    module_path: ($) => seq($.identifier, repeat(seq('.', $.identifier))),

    _top_item: ($) =>
      choice(
        $.top_operator_declaration,
        $.intrinsic_function_declaration,
        seq(
          repeat($.directive),
          optional('pub'),
          choice(
            $.function_declaration,
            $.extern_function_declaration,
            $.struct_declaration,
            $.enum_declaration,
            $.interface_declaration,
            $.type_alias,
            $.const_declaration
          )
        )
      ),

    directive: ($) =>
      seq(
        '@',
        '[',
        field('name', $.identifier),
        optional(
          seq(
            '(',
            commaSep1(choice($.string_literal, $.identifier)),
            ')'
          )
        ),
        ']'
      ),

    top_operator_declaration: ($) =>
      seq(
        repeat($.directive),
        'op',
        field('type', $.identifier),
        optional($.generic_parameters),
        '.',
        field('operator', $.operator_symbol),
        '(',
        optional($.method_parameters),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        field('body', $.block)
      ),

    intrinsic_function_declaration: ($) =>
      seq(
        repeat($.directive),
        optional('pub'),
        'fun',
        field('name', $.identifier),
        optional($.generic_parameters),
        '(',
        optional($.parameter_list),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        ';'
      ),

    extern_function_declaration: ($) =>
      seq(
        'extern',
        field('abi', $.string_literal),
        'fun',
        field('name', $.identifier),
        '(',
        optional($.extern_parameter_list),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        ';'
      ),

    extern_parameter_list: ($) =>
      seq(
        $.required_parameter,
        repeat(seq(',', $.required_parameter)),
        optional(seq(',', '...')),
        optional(',')
      ),

    generic_parameters: ($) => seq('![', commaSep1($.generic_parameter), ']'),

    generic_parameter: ($) =>
      seq(
        field('name', $.identifier),
        optional($._bounds)
      ),

    // What a type has to fit: the `: A + B` of a type parameter or an interface
    _bounds: ($) =>
      seq(':', alias($._type_atom, $.type_reference), repeat(seq('+', alias($._type_atom, $.type_reference)))),

    function_declaration: ($) =>
      choice(
        seq(
          'fun',
          field('name', $.identifier),
          optional($.generic_parameters),
          '(',
          optional($.parameter_list),
          ')',
          optional(seq('->', field('return_type', $.type_reference))),
          field('body', $.block)
        ),
        seq(
          'fun',
          field('receiver_type', $.identifier),
          optional($.generic_parameters),
          repeat1(seq('.', field('name', $.method_name), optional($.generic_parameters))),
          '(',
          optional($.method_parameters),
          ')',
          optional(seq('->', field('return_type', $.type_reference))),
          field('body', $.block)
        )
      ),

    method_declaration: ($) =>
      seq(
        'fun',
        field('name', $.method_name),
        optional($.generic_parameters),
        '(',
        optional($.method_parameters),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        field('body', $.block)
      ),

    method_name: ($) => choice($.identifier, 'wait'),

    operator_symbol: ($) =>
      choice(
        'hash',
        'borrow',
        'deref',
        'deref_mut',
        'iter',
        'iter_move',
        seq('[', ']', optional('mut')),
        seq('[', '..', ']', optional('mut')),
        '==',
        '<=>',
        '+',
        '-',
        '*',
        '/',
        '%',
        '&',
        '|',
        '^',
        '<<',
        '>>',
        '~',
        '+=',
        '-=',
        '*=',
        '/=',
        '%=',
        '&=',
        '|=',
        '^=',
        '<<=',
        '>>='
      ),

    method_parameters: ($) =>
      choice(
        seq($.receiver, optional(seq(',', optional($.parameter_list)))),
        $.parameter_list
      ),

    interface_parameters: ($) =>
      choice(
        seq($.receiver, optional(seq(',', optional($.interface_parameter_list)))),
        $.interface_parameter_list
      ),

    receiver: ($) =>
      seq(
        'self',
        ':',
        choice(seq('*', optional('mut'), 'Self'), seq(optional('move'), 'Self'))
      ),

    parameter_list: ($) =>
      choice(
        seq(
          $.required_parameter,
          repeat(seq(',', $.required_parameter)),
          repeat(seq(',', $.default_parameter)),
          optional(seq(',', $.variadic_parameter)),
          optional(',')
        ),
        seq(
          $.default_parameter,
          repeat(seq(',', $.default_parameter)),
          optional(seq(',', $.variadic_parameter)),
          optional(',')
        ),
        seq($.variadic_parameter, optional(','))
      ),

    interface_parameter_list: ($) =>
      choice(
        seq(
          $.required_parameter,
          repeat(seq(',', $.required_parameter)),
          optional(seq(',', $.variadic_parameter)),
          optional(',')
        ),
        seq($.variadic_parameter, optional(','))
      ),

    no_default_parameter_list: ($) => commaSep1($.required_parameter),

    required_parameter: ($) =>
      seq(
        optional('move'),
        field('name', $.identifier),
        ':',
        field('type', $.type_reference)
      ),

    default_parameter: ($) =>
      seq(
        optional('move'),
        field('name', $.identifier),
        ':',
        field('type', $.type_reference),
        '=',
        field('default', $._expression)
      ),

    variadic_parameter: ($) =>
      seq(
        '...',
        optional('move'),
        field('name', $.identifier),
        ':',
        field('type', $.type_reference)
      ),

    struct_declaration: ($) =>
      seq(
        optional('packed'),
        'struct',
        field('name', $.identifier),
        optional($.generic_parameters),
        '{',
        repeat($.struct_member),
        '}'
      ),

    struct_member: ($) => choice($.field_declaration, $.method_member),

    field_declaration: ($) =>
      seq(
        repeat($.directive),
        optional('pub'),
        field('name', $.identifier),
        ':',
        field('type', $.type_reference),
        ';'
      ),

    method_member: ($) =>
      choice(
        seq(repeat($.directive), optional('pub'), $.method_declaration),
        seq(
          repeat($.directive),
          'op',
          field('operator', $.operator_symbol),
          optional($.generic_parameters),
          '(',
          optional($.method_parameters),
          ')',
          optional(seq('->', field('return_type', $.type_reference))),
          field('body', $.block)
        )
      ),

    enum_declaration: ($) =>
      seq(
        'enum',
        field('name', $.identifier),
        optional($.generic_parameters),
        '{',
        optional(commaSep1($.enum_variant)),
        repeat($.method_member),
        '}'
      ),

    enum_variant: ($) =>
      seq(
        field('name', $.identifier),
        optional(seq('(', commaSep($.type_reference), ')'))
      ),

    interface_declaration: ($) =>
      seq(
        'interface',
        field('name', $.identifier),
        optional($.generic_parameters),
        optional($._bounds),
        '{',
        repeat($.interface_method),
        '}'
      ),

    interface_method: ($) =>
      seq(
        'fun',
        field('name', $.method_name),
        optional($.generic_parameters),
        '(',
        optional($.interface_parameters),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        ';'
      ),

    fits_declaration: ($) =>
      seq(
        'fits',
        field('interface', $.type_reference),
        'for',
        field('type', $.identifier),
        optional($.generic_parameters),
        '{',
        repeat(seq(repeat($.directive), $.method_declaration)),
        '}'
      ),

    type_alias: ($) =>
      seq(
        'type',
        field('name', $.identifier),
        optional($.generic_parameters),
        '=',
        field('type', $.type_reference),
        ';'
      ),

    const_declaration: ($) =>
      seq(
        'const',
        field('name', $.identifier),
        optional(seq(':', field('type', $.type_reference))),
        '=',
        field('value', $._expression),
        ';'
      ),

    // =========================================================================
    // Types
    // =========================================================================

    type_reference: ($) => choice($._type_atom, $.combined_type),

    // `A + B`. Where a type is part of a larger one or stands behind `as` and `fits`, the sum needs
    // parentheses. Tulia also wants them around `fun(A) -> B` in front of a `+`; here it parses.
    combined_type: ($) =>
      seq(alias($._type_atom, $.type_reference), repeat1(seq('+', alias($._type_atom, $.type_reference)))),

    _type_atom: ($) =>
      choice(
        $.pointer_type,
        $.slice_type,
        $.array_type,
        $.tuple_type,
        $.function_type,
        $.qualified_type
      ),

    pointer_type: ($) =>
      seq(choice('*', '**'), optional('mut'), alias($._type_atom, $.type_reference)),

    slice_type: ($) => seq('[', ']', optional('mut'), alias($._type_atom, $.type_reference)),

    array_type: ($) =>
      seq('[', field('length', $._expression), ']', field('element', alias($._type_atom, $.type_reference))),

    tuple_type: ($) => seq('(', commaSep($.type_reference), ')'),

    function_type: ($) =>
      seq(
        repeat($.directive),
        'fun',
        '(',
        commaSep($.type_reference),
        ')',
        optional(seq('->', alias($._type_atom, $.type_reference)))
      ),

    qualified_type: ($) =>
      prec.right(
        seq(
          choice($.identifier, 'Self'),
          repeat(seq('.', $.identifier)),
          optional($.generic_arguments)
        )
      ),

    generic_arguments: ($) => seq('![', commaSep1($.generic_argument), ']'),

    generic_argument: ($) => choice($.type_reference, $.integer_literal),

    // =========================================================================
    // Statements & Blocks
    // =========================================================================

    block: ($) => seq('{', repeat($._statement), '}'),

    label_prefix: ($) => seq(':', field('name', $.identifier)),

    labeled_statement: ($) =>
      seq(
        $.label_prefix,
        choice(
          $.for_statement,
          $.block,
          seq(
            choice($.if_expression, $.match_expression, $.region_block),
            optional(';')
          )
        )
      ),

    _statement: ($) =>
      choice(
        $.var_declaration,
        $.local_function_declaration,
        $.labeled_statement,
        $.for_statement,
        $.block,
        $.return_statement,
        $.break_statement,
        $.continue_statement,
        $.yield_statement,
        $.channel_send_statement,
        $.assign_statement,
        seq(
          choice(
            $.if_expression,
            $.match_expression,
            $.select_expression,
            $.region_block
          ),
          optional(';')
        ),
        $.expression_statement
      ),

    expression_statement: ($) => seq($._expression, ';'),

    local_function_declaration: ($) =>
      seq(
        'fun',
        field('name', $.identifier),
        optional(seq('[', optional($.capture_list), ']')),
        '(',
        optional($.no_default_parameter_list),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        field('body', $.block)
      ),

    var_declaration: ($) =>
      choice(
        seq(
          choice('const', 'var'),
          field('name', $.identifier),
          ':',
          field('type', $.type_reference),
          optional(seq('=', field('value', $._expression))),
          ';'
        ),
        seq(
          choice('const', 'var'),
          field('name', $.identifier),
          '=',
          field('value', $._expression),
          ';'
        ),
        seq(
          choice('const', 'var'),
          '(',
          commaSep1($.identifier),
          ')',
          '=',
          field('value', $._expression),
          ';'
        )
      ),

    return_statement: ($) => seq('return', optional($._expression), ';'),

    break_statement: ($) =>
      seq('break', optional($.label_prefix), optional($._expression), ';'),

    continue_statement: ($) => seq('continue', optional($.label_prefix), ';'),

    yield_statement: ($) =>
      choice(
        seq('yield', ';'),
        seq('yield', optional($.label_prefix), $._expression, ';')
      ),

    channel_send_statement: ($) =>
      seq(field('channel', $._expression), '<-', field('value', $._expression), ';'),

    assign_statement: ($) =>
      seq(
        field('left', $._expression),
        field('operator', $.assign_operator),
        field('right', $._expression),
        ';'
      ),

    assign_operator: ($) =>
      choice(
        '=',
        '+=',
        '-=',
        '*=',
        '/=',
        '%=',
        '**=',
        '&=',
        '|=',
        '^=',
        '<<=',
        '>>='
      ),

    for_statement: ($) =>
      seq(
        'for',
        optional($.for_clause),
        field('body', $.block),
        optional(seq('then', field('then', $.block))),
        optional(seq('finally', field('finally', $.block)))
      ),

    for_clause: ($) =>
      choice(
        seq(
          field('binding', $.identifier),
          '<-',
          '(',
          $._expression,
          '..',
          $._expression,
          ')',
          '.',
          'by',
          '(',
          $._expression,
          ')'
        ),
        seq(
          field('binding', $.identifier),
          '<-',
          $._expression,
          optional(seq('..', $._expression))
        ),
        seq(
          field('key', $.identifier),
          ',',
          field('value', $.identifier),
          '<-',
          $._expression
        ),
        seq($.var_declaration, optional($._expression), ';', optional($.loop_step)),
        seq($.loop_step, ';', optional($._expression), ';', optional($.loop_step)),
        $._expression
      ),

    loop_step: ($) =>
      choice(
        seq($._expression, $.assign_operator, $._expression),
        $._expression
      ),

    region_block: ($) =>
      seq(
        'region',
        optional(
          seq(
            field('name', $.identifier),
            optional(
              seq(
                '(',
                field('option', choice('cap', 'from')),
                ':',
                field('option_value', $._expression),
                ')'
              )
            )
          )
        ),
        field('body', $.block)
      ),

    // =========================================================================
    // Expressions
    // =========================================================================

    _expression: ($) =>
      choice(
        $.binary_expression,
        $.fits_expression,
        $.cast_expression,
        $.unary_expression,
        $.postfix_expression,
        $._primary_expression
      ),

    binary_expression: ($) =>
      choice(
        prec.left(PREC.OR, seq($._expression, 'or', $._expression)),
        prec.left(PREC.AND, seq($._expression, 'and', $._expression)),
        prec.left(
          PREC.CMP,
          seq(
            $._expression,
            choice('==', '!=', '<', '<=', '>', '>=', '<=>'),
            $._expression
          )
        ),
        prec.left(PREC.BIT_OR, seq($._expression, '|', $._expression)),
        prec.left(PREC.BIT_XOR, seq($._expression, '^', $._expression)),
        prec.left(PREC.BIT_AND, seq($._expression, '&', $._expression)),
        prec.left(PREC.SHIFT, seq($._expression, choice('<<', '>>'), $._expression)),
        prec.left(PREC.ADD, seq($._expression, choice('+', '-'), $._expression)),
        prec.left(PREC.MUL, seq($._expression, choice('*', '/', '%'), $._expression)),
        prec.right(PREC.POW, seq($._expression, '**', $._expression))
      ),

    fits_expression: ($) =>
      prec.left(PREC.CMP, seq($._expression, 'fits', alias($._type_atom, $.type_reference))),

    cast_expression: ($) =>
      prec.left(PREC.CAST, seq($._expression, 'as', alias($._type_atom, $.type_reference))),

    unary_expression: ($) =>
      prec.right(
        PREC.UNARY,
        seq(
          choice('-', '+', '~', 'not', 'cor', 'wait', 'move', '<-'),
          $._expression
        )
      ),

    postfix_expression: ($) =>
      prec.left(
        PREC.POSTFIX,
        choice(
          $.call_expression,
          $.index_expression,
          $.slice_expression,
          $.deref_expression,
          $.borrow_expression,
          $.field_expression,
          $.struct_literal_expression,
          $.try_expression
        )
      ),

    call_expression: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field('function', $._expression),
          optional($.call_options),
          '(',
          optional($.argument_list),
          ')'
        )
      ),

    call_options: ($) => seq('@', '(', commaSep1($.call_option), ')'),

    call_option: ($) =>
      seq(field('name', choice($.identifier, 'region')), ':', field('value', $._expression)),

    argument_list: ($) => commaSep1($.argument),

    argument: ($) =>
      choice(
        seq('...', $._expression),
        seq(field('name', $.identifier), ':', field('value', $._expression)),
        $._expression
      ),

    index_expression: ($) =>
      prec.left(PREC.POSTFIX, seq($._expression, '[', $._expression, ']')),

    slice_expression: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          $._expression,
          '[',
          optional($._expression),
          '..',
          optional($._expression),
          ']'
        )
      ),

    deref_expression: ($) => prec.left(PREC.POSTFIX, seq($._expression, '.', '*')),

    borrow_expression: ($) =>
      prec.left(PREC.POSTFIX, seq($._expression, '.', '&', optional('mut'))),

    field_expression: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field('value', $._expression),
          '.',
          field(
            'field',
            choice($.identifier, 'wait', $.integer_literal, $.float_literal)
          ),
          optional($.generic_arguments)
        )
      ),

    struct_literal_expression: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(field('type', $._expression), $.struct_literal_suffix)
      ),

    struct_literal_suffix: ($) => seq('.{', commaSep($.field_initializer), '}'),

    anon_struct_literal: ($) => seq('.{', commaSep($.field_initializer), '}'),

    field_initializer: ($) =>
      seq(field('name', $.identifier), ':', field('value', $._expression)),

    try_expression: ($) => prec.left(PREC.POSTFIX, seq($._expression, '?')),

    _primary_expression: ($) =>
      choice(
        $.integer_literal,
        $.float_literal,
        $.char_literal,
        $.string_literal,
        $.raw_string_literal,
        $.byte_string_literal,
        $.format_string,
        $.boolean_literal,
        'Self',
        'self',
        $.closure_expression,
        $.if_expression,
        $.match_expression,
        $.select_expression,
        $.region_block,
        $.labeled_expression,
        $.anon_struct_literal,
        $.array_literal,
        $.generic_identifier,
        $.identifier,
        $.parenthesized_or_tuple_expression,
        $.block
      ),

    generic_identifier: ($) => seq($.identifier, $.generic_arguments),

    labeled_expression: ($) =>
      seq(
        $.label_prefix,
        choice($.if_expression, $.match_expression, $.region_block, $.block)
      ),

    parenthesized_or_tuple_expression: ($) => seq('(', commaSep($._expression), ')'),

    array_literal: ($) =>
      choice(
        seq('[', commaSep($._expression), ']'),
        seq('[', $._expression, ';', $._expression, ']')
      ),

    closure_expression: ($) =>
      seq(
        'fun',
        optional(seq('[', optional($.capture_list), ']')),
        '(',
        optional($.no_default_parameter_list),
        ')',
        optional(seq('->', field('return_type', $.type_reference))),
        field('body', $.block)
      ),

    capture_list: ($) => commaSep1($.capture_item),

    capture_item: ($) =>
      choice(
        seq('move', $.capture_name),
        seq($.capture_name, optional(seq('.', '&', optional('mut'))))
      ),

    capture_name: ($) => choice($.identifier, 'self'),

    if_branch_condition: ($) =>
      choice(
        seq(choice('const', 'var'), $.pattern, '=', $._expression),
        $._expression
      ),

    if_expression: ($) =>
      seq(
        'if',
        field('condition', $.if_branch_condition),
        field('consequence', $.block),
        repeat(
          seq(
            'else',
            'if',
            field('condition', $.if_branch_condition),
            field('consequence', $.block)
          )
        ),
        optional(seq('else', field('alternative', $.block)))
      ),

    match_expression: ($) =>
      seq(
        'match',
        field('value', $._expression),
        '{',
        repeat($.match_arm),
        '}'
      ),

    match_arm: ($) =>
      seq(
        field('pattern', $.pattern),
        '=>',
        field('body', $._expression),
        optional(',')
      ),

    select_expression: ($) =>
      seq('select', '{', repeat($.select_arm), '}'),

    select_arm: ($) =>
      choice(
        seq(
          'const',
          $.identifier,
          optional(seq(',', $.identifier)),
          '<-',
          $._expression,
          $.block,
          optional(',')
        ),
        seq($._expression, '<-', $._expression, $.block, optional(',')),
        seq('after', $._expression, $.block, optional(',')),
        seq('_', $.block, optional(','))
      ),

    pattern: ($) =>
      choice(
        seq(choice($.identifier, '_'), ':', $.type_reference),
        '_',
        seq(optional('-'), $.integer_literal),
        $.char_literal,
        $.string_literal,
        $.raw_string_literal,
        $.boolean_literal,
        seq(
          $.identifier,
          repeat(seq('.', $.identifier)),
          optional(seq('(', commaSep($.pattern), ')'))
        )
      ),

    // =========================================================================
    // Format Strings & Literals
    // =========================================================================

    format_string: ($) =>
      seq(
        $.fstring_start,
        repeat(choice($.fstring_text, $.format_interpolation)),
        $.fstring_end
      ),

    format_interpolation: ($) =>
      seq(
        $.fstring_expr_start,
        $._expression,
        optional($.fstring_format_spec),
        $.fstring_expr_end
      ),

    boolean_literal: ($) => choice('true', 'false'),

    float_literal: ($) =>
      token(
        choice(
          /[0-9](?:_?[0-9])*\.[0-9](?:_?[0-9])*(?:[eE][+-]?[0-9](?:_?[0-9])*)?/,
          /[0-9](?:_?[0-9])*[eE][+-]?[0-9](?:_?[0-9])*/
        )
      ),

    integer_literal: ($) =>
      token(
        choice(
          /0[bB][01](?:_?[01])*/,
          /0[oO][0-7](?:_?[0-7])*/,
          /0[xX][0-9a-fA-F](?:_?[0-9a-fA-F])*/,
          /0[zZ][0-9A-Za-z](?:_?[0-9A-Za-z])*/,
          /[0-9](?:_?[0-9])*/
        )
      ),

    char_literal: ($) =>
      token(
        seq(
          "'",
          choice(
            /\\["'\\ntr0]/,
            /\\x[0-9a-fA-F]{2}/,
            /\\u\{[0-9a-fA-F]+\}/,
            /[^'\\\r\n]/
          ),
          "'"
        )
      ),

    string_literal: ($) =>
      token(
        seq(
          '"',
          repeat(
            choice(
              /\\["'\\ntr0]/,
              /\\x[0-9a-fA-F]{2}/,
              /\\u\{[0-9a-fA-F]+\}/,
              /[^"\\\r\n]/
            )
          ),
          '"'
        )
      ),

    byte_string_literal: ($) =>
      token(
        seq(
          'b"',
          repeat(
            choice(
              /\\["'\\ntr0]/,
              /\\x[0-9a-fA-F]{2}/,
              /\\u\{[0-9a-fA-F]+\}/,
              /[^"\\\r\n]/
            )
          ),
          '"'
        )
      ),

    // Three slashes begin a doc comment, but four or more an ordinary one. No text fits both
    // rules, because a precedence would cut `//// text` after its third slash.
    doc_line_comment: ($) => token(/\/\/\/(?:[^/\r\n][^\r\n]*)?/),

    line_comment: ($) =>
      token(choice(/\/\/(?:[^/\r\n][^\r\n]*)?/, /\/\/\/\/[^\r\n]*/)),

    identifier: ($) =>
      choice(
        $._ident_token,
        'extern',
        'select',
        'after',
        'cap',
        'from',
        'by',
        'hash',
        'borrow',
        'deref',
        'deref_mut',
        'iter',
        'iter_move',
        'intrinsic'
      ),

    _ident_token: ($) => /[\p{XID_Start}_][\p{XID_Continue}]*/,
  },
});

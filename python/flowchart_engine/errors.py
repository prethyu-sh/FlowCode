"""Validation and friendly syntax error conversion (Sections 6.0 and 6.4)."""

from __future__ import annotations

import ast
from typing import Any


def format_syntax_error(err: SyntaxError) -> dict[str, Any]:
    """Convert a SyntaxError or IndentationError to the Section 5.1 error payload."""
    line = err.lineno if err.lineno is not None else 1
    column = err.offset if err.offset is not None else 0
    msg = err.msg or ""

    if "expected ':'" in msg:
        friendly = f"Line {line}: you are missing a colon (:) at the end of this line."
    elif "unterminated string literal" in msg or "unterminated triple-quoted" in msg:
        friendly = f"Line {line}: a quote mark was opened but never closed."
    elif "was never closed" in msg:
        friendly = f"Line {line}: a bracket ( [ {{ was opened but never closed."
    elif "unmatched" in msg:
        friendly = f"Line {line}: there is an extra closing bracket on this line."
    elif "expected an indented block" in msg:
        friendly = (
            f"Line {line}: this line must be indented (moved right) "
            "because the line above ends with a colon."
        )
    elif (
        "unexpected indent" in msg
        or "unindent does not match" in msg
        or isinstance(err, IndentationError)
    ):
        friendly = (
            f"Line {line}: this line is indented incorrectly. "
            "Check the spaces at the start of the line."
        )
    elif "expected 'except' or 'finally' block" in msg:
        friendly = f"Line {line}: a try block must be followed by an except or finally block."
    elif "Maybe you meant '=='" in msg:
        friendly = (
            f"Line {line}: to compare two values use == (two equal signs). "
            "A single = stores a value."
        )
    elif "'break' outside loop" in msg:
        friendly = f"Line {line}: break can only be used inside a for or while loop."
    elif "'continue' not properly in loop" in msg:
        friendly = f"Line {line}: continue can only be used inside a for or while loop."
    elif "'return' outside function" in msg:
        friendly = f"Line {line}: return can only be used inside a function."
    else:
        friendly = f"Line {line}: Python could not understand this line."

    return {
        "line": line,
        "column": column,
        "message": friendly,
    }


def parse_and_validate(source: str) -> ast.Module:
    """Parse Python source into an AST and compile-check semantic syntax rules."""
    tree = ast.parse(source)
    compile(tree, "<student>", "exec")
    return tree

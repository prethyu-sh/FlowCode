"""Plain-English label generation and IO node detection (Sections 6.2 and 6.3)."""

from __future__ import annotations

import ast

MAX_LABEL_LEN = 45

_AUGOP_TEMPLATES: dict[type[ast.operator], str] = {
    ast.Add: "Add {rhs} to {lhs}",
    ast.Sub: "Subtract {rhs} from {lhs}",
    ast.Mult: "Multiply {lhs} by {rhs}",
    ast.Div: "Divide {lhs} by {rhs}",
    ast.FloorDiv: "Divide {lhs} by {rhs} (whole number)",
    ast.Mod: "Set {lhs} to the remainder of {lhs} \u00f7 {rhs}",
    ast.Pow: "Raise {lhs} to the power {rhs}",
}


def truncate_label(full_text: str) -> tuple[str, str]:
    """Return (label, fullText) where label is capped at 45 chars with ellipsis."""
    if len(full_text) > MAX_LABEL_LEN:
        return full_text[: MAX_LABEL_LEN - 1] + "\u2026", full_text
    return full_text, full_text


def _unparse_target(node: ast.AST) -> str:
    """Unparse an assignment/for target, omitting outer parentheses on tuples."""
    if isinstance(node, ast.Tuple):
        return ", ".join(ast.unparse(elt) for elt in node.elts)
    return ast.unparse(node)


def _is_call_to(node: ast.AST, func_name: str) -> bool:
    return (
        isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id == func_name
    )


def _input_kind(value: ast.AST) -> str | None:
    """Return 'str', 'int', or 'float' if value is input(...) or int/float/str(input(...))."""
    if _is_call_to(value, "input"):
        return "str"
    if isinstance(value, ast.Call) and isinstance(value.func, ast.Name):
        if value.func.id in ("int", "float", "str") and value.args:
            if _is_call_to(value.args[0], "input"):
                return value.func.id
    return None


def _source_or_unparse(source: str, node: ast.AST) -> str:
    segment = ast.get_source_segment(source, node)
    if segment is not None:
        return segment.strip()
    return ast.unparse(node)


def label_simple_statement(stmt: ast.stmt, source: str) -> tuple[str, str]:
    """Return (node_type, full_label) for a simple statement."""
    if isinstance(stmt, ast.Assign):
        target_text = ", ".join(_unparse_target(t) for t in stmt.targets)
        kind = _input_kind(stmt.value)
        if kind == "int":
            return "io", f"Read input into {target_text} (whole number)"
        if kind == "float":
            return "io", f"Read input into {target_text} (decimal number)"
        if kind == "str":
            return "io", f"Read input into {target_text}"

        if len(stmt.targets) == 1 and isinstance(stmt.targets[0], ast.Tuple) and isinstance(
            stmt.value, ast.Tuple
        ):
            value_text = ", ".join(ast.unparse(e) for e in stmt.value.elts)
        else:
            value_text = ast.unparse(stmt.value)
        return "process", f"Set {target_text} to {value_text}"

    if isinstance(stmt, ast.AnnAssign):
        target_text = _unparse_target(stmt.target)
        if stmt.value is None:
            return "process", f"Declare {target_text}: {ast.unparse(stmt.annotation)}"
        kind = _input_kind(stmt.value)
        if kind == "int":
            return "io", f"Read input into {target_text} (whole number)"
        if kind == "float":
            return "io", f"Read input into {target_text} (decimal number)"
        if kind == "str":
            return "io", f"Read input into {target_text}"
        return "process", f"Set {target_text} to {ast.unparse(stmt.value)}"

    if isinstance(stmt, ast.AugAssign):
        lhs = _unparse_target(stmt.target)
        rhs = ast.unparse(stmt.value)
        template = _AUGOP_TEMPLATES.get(type(stmt.op))
        if template is not None:
            return "process", template.format(lhs=lhs, rhs=rhs)
        return "process", f"Update {lhs} with {ast.unparse(stmt)}"

    if isinstance(stmt, ast.Pass):
        return "process", "Do nothing"

    if isinstance(stmt, ast.Delete):
        targets = ", ".join(ast.unparse(t) for t in stmt.targets)
        return "process", f"Delete {targets}"

    if isinstance(stmt, ast.Expr):
        val = stmt.value
        if _is_call_to(val, "print"):
            assert isinstance(val, ast.Call)
            parts = [_source_or_unparse(source, arg) for arg in val.args]
            for kw in val.keywords:
                if kw.arg is None:
                    parts.append(f"**{_source_or_unparse(source, kw.value)}")
                else:
                    parts.append(f"{kw.arg}={_source_or_unparse(source, kw.value)}")
            args_text = ", ".join(parts)
            return "io", f"Print {args_text}" if args_text else "Print"
        if _is_call_to(val, "input"):
            return "io", "Read input"
        if isinstance(val, ast.Call):
            return "process", f"Run {ast.unparse(val)}"
        if isinstance(val, ast.Yield):
            if val.value is None:
                return "process", "Yield"
            return "process", f"Yield {ast.unparse(val.value)}"
        if isinstance(val, ast.YieldFrom):
            return "process", f"Yield from {ast.unparse(val.value)}"
        return "process", ast.unparse(val)

    return "process", ast.unparse(stmt)


def label_decision(stmt: ast.If | ast.While | ast.For) -> str:
    """Return the full label for an if/while/for decision node."""
    if isinstance(stmt, (ast.If, ast.While)):
        return f"{ast.unparse(stmt.test)}?"
    target = _unparse_target(stmt.target)
    iterable = ast.unparse(stmt.iter)
    return f"Is there a next {target} in {iterable}?"


def label_unsupported(stmt: ast.stmt, source: str) -> str:
    """Return the first source line for an unsupported statement."""
    lines = source.splitlines()
    idx = stmt.lineno - 1
    if 0 <= idx < len(lines):
        return lines[idx].strip()
    return ast.unparse(stmt).splitlines()[0]

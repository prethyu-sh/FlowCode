"""Tests for Section 6.2 plain-English labels and Section 6.3 IO detection."""

import json

import pytest

from flowchart_engine.api import build_flowchart


def _single_node(source: str) -> dict:
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    nodes = result["graphs"][0]["nodes"]
    assert len(nodes) >= 3  # Start, statement, End
    return nodes[1]


@pytest.mark.parametrize(
    ("source", "expected_type", "expected_label"),
    [
        ("x = 42", "process", "Set x to 42"),
        ("x: int = 42", "process", "Set x to 42"),
        ("a, b = 1, 2", "process", "Set a, b to 1, 2"),
        ("lst[i] = v", "process", "Set lst[i] to v"),
        ("obj.attr = v", "process", "Set obj.attr to v"),
        ("x += 3", "process", "Add 3 to x"),
        ("x -= 3", "process", "Subtract 3 from x"),
        ("x *= 3", "process", "Multiply x by 3"),
        ("x /= 3", "process", "Divide x by 3"),
        ("x //= 3", "process", "Divide x by 3 (whole number)"),
        ("x %= 3", "process", "Set x to the remainder of x \u00f7 3"),
        ("x **= 3", "process", "Raise x to the power 3"),
        ("pass", "process", "Do nothing"),
        ("del a, b", "process", "Delete a, b"),
        ("lst.append(3)", "process", "Run lst.append(3)"),
        ('print("Hi")', "io", 'Print "Hi"'),
        ('print("Sum is", total)', "io", 'Print "Sum is", total'),
        ('x = input("Name: ")', "io", "Read input into x"),
        ('x = int(input("N: "))', "io", "Read input into x (whole number)"),
        ('x = float(input("F: "))', "io", "Read input into x (decimal number)"),
        ('x = str(input("S: "))', "io", "Read input into x"),
        ('input("Press enter")', "io", "Read input"),
        ("if x > 0:\n    pass", "decision", "x > 0?"),
        ("while x > 0:\n    pass", "decision", "x > 0?"),
        ("for i in range(5):\n    pass", "decision", "Is there a next i in range(5)?"),
    ],
)
def test_statement_labels(source: str, expected_type: str, expected_label: str) -> None:
    node = _single_node(source)
    assert node["type"] == expected_type
    assert node["fullText"] == expected_label


def test_label_truncation_at_45_chars() -> None:
    long_expr = "1 + 2 + 3 + 4 + 5 + 6 + 7 + 8 + 9 + 10 + 11 + 12"
    node = _single_node(f"very_long_variable_name = {long_expr}")
    assert len(node["label"]) == 45
    assert node["label"].endswith("\u2026")
    assert len(node["fullText"]) > 45
    assert node["fullText"].startswith("Set very_long_variable_name to ")


def test_yield_labels() -> None:
    from flowchart_engine.labels import label_simple_statement
    import ast

    y1 = ast.parse("yield v").body[0]
    y2 = ast.parse("yield from items").body[0]
    assert label_simple_statement(y1, "yield v") == ("process", "Yield v")
    assert label_simple_statement(y2, "yield from items") == ("process", "Yield from items")

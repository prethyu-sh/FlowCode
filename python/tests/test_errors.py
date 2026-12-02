"""Tests for Section 6.4 friendly syntax errors and Section 6.0 validation."""

import json

import pytest

from flowchart_engine.api import build_flowchart


@pytest.mark.parametrize(
    ("source", "expected_line", "expected_fragment"),
    [
        ("if x > 0\n    pass\n", 1, "missing a colon (:)"),
        ('s = "hello\n', 1, "quote mark was opened but never closed"),
        ('s = """hello\n', 1, "quote mark was opened but never closed"),
        ("x = (1 + 2\n", 1, "bracket ( [ { was opened but never closed"),
        ("x = 1 + 2)\n", 1, "extra closing bracket"),
        ("if x > 0:\npass\n", 2, "must be indented (moved right)"),
        ("  x = 1\n", 1, "indented incorrectly"),
        ("if True:\n    x = 1\n  y = 2\n", 3, "indented incorrectly"),
        ("try:\n    x = 1\n", 2, "followed by an except or finally block"),
        ("if x = 5:\n    pass\n", 1, "use == (two equal signs)"),
        ("break\n", 1, "break can only be used inside a for or while loop"),
        ("continue\n", 1, "continue can only be used inside a for or while loop"),
        ("return 1\n", 1, "return can only be used inside a function"),
        ("x = @@@\n", 1, "Python could not understand this line"),
    ],
)
def test_friendly_syntax_errors(source: str, expected_line: int, expected_fragment: str) -> None:
    result = json.loads(build_flowchart(source))
    assert result["ok"] is False
    err = result["error"]
    assert err["line"] == expected_line
    assert isinstance(err["column"], int)
    assert err["message"].startswith(f"Line {expected_line}: ")
    assert expected_fragment in err["message"]

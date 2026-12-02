"""Tests for Section 6.1 flowchart builder and golden-JSON examples 1-8."""

import json
import pathlib
import time

import pytest

from flowchart_engine.api import build_flowchart

GOLDEN_DIR = pathlib.Path(__file__).parent / "golden"

EXAMPLES: dict[str, str] = {
    "example_1": """number = int(input("Enter a number: "))
if number % 2 == 0:
    print("Even")
else:
    print("Odd")
""",
    "example_2": """n = int(input("Enter N: "))
total = 0
for i in range(1, n + 1):
    total = total + i
print("Sum is", total)
""",
    "example_3": """n = int(input("Enter a number: "))
result = 1
while n > 1:
    result *= n
    n -= 1
print("Factorial is", result)
""",
    "example_4": """n = int(input("Enter a number: "))
is_prime = n > 1
for i in range(2, n):
    if n % i == 0:
        is_prime = False
        break
if is_prime:
    print("Prime")
else:
    print("Not prime")
""",
    "example_5": """a = int(input("First: "))
b = int(input("Second: "))
c = int(input("Third: "))
if a >= b and a >= c:
    largest = a
elif b >= c:
    largest = b
else:
    largest = c
print("Largest is", largest)
""",
    "example_6": """count = 5
while count > 0:
    print(count)
    count -= 1
print("Liftoff!")
""",
    "example_7": """numbers = [5, 2, 9, 1]
n = len(numbers)
for i in range(n - 1):
    for j in range(n - 1 - i):
        if numbers[j] > numbers[j + 1]:
            temp = numbers[j]
            numbers[j] = numbers[j + 1]
            numbers[j + 1] = temp
print("Sorted:", numbers)
""",
    "example_8": """numbers = [1, 3, 5, 7, 9, 11]
target = int(input("Search for: "))
low = 0
high = len(numbers) - 1
found = -1
while low <= high:
    mid = (low + high) // 2
    if numbers[mid] == target:
        found = mid
        break
    elif numbers[mid] < target:
        low = mid + 1
    else:
        high = mid - 1
print("Found at index", found)
""",
}


@pytest.mark.parametrize("name", list(EXAMPLES.keys()))
def test_golden_examples(name: str) -> None:
    expected = json.loads((GOLDEN_DIR / f"{name}.json").read_text(encoding="utf-8"))
    actual = json.loads(build_flowchart(EXAMPLES[name]))
    assert actual == expected


def test_while_else() -> None:
    source = """x = 3
while x > 0:
    x -= 1
else:
    print("done")
"""
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    graph = result["graphs"][0]
    labels = [n["fullText"] for n in graph["nodes"]]
    assert labels == ["Start", "Set x to 3", "x > 0?", "Subtract 1 from x", 'Print "done"', "End"]
    # The 'No' branch from while goes to print("done"), and back-edge returns to while header
    edges = graph["edges"]
    assert any(e["source"] == "n3" and e["target"] == "n5" and e["label"] == "No" for e in edges)
    assert any(e["source"] == "n4" and e["target"] == "n3" and e["kind"] == "back" for e in edges)


def test_for_else() -> None:
    source = """for i in range(3):
    if i == 5:
        break
else:
    print("not found")
"""
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    graph = result["graphs"][0]
    edges = graph["edges"]
    # For-header No branch goes to Print "not found" (n5), while break (n4) goes directly to End (n6)
    assert any(e["source"] == "n2" and e["target"] == "n5" and e["label"] == "No" for e in edges)
    assert any(e["source"] == "n4" and e["target"] == "n6" and e["label"] == "" for e in edges)
    assert any(e["source"] == "n5" and e["target"] == "n6" and e["label"] == "" for e in edges)


def test_nested_if_in_loop_with_continue() -> None:
    source = """for i in range(5):
    if i % 2 == 0:
        continue
    print(i)
"""
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    graph = result["graphs"][0]
    edges = graph["edges"]
    # continue node (n4) has a back edge to loop header (n2)
    assert any(e["source"] == "n4" and e["target"] == "n2" and e["kind"] == "back" for e in edges)
    # print(i) (n5) also loops back to n2
    assert any(e["source"] == "n5" and e["target"] == "n2" and e["kind"] == "back" for e in edges)


def test_unreachable_code_after_break() -> None:
    source = """for i in range(5):
    break
    x = 999
print("after")
"""
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    labels = [n["fullText"] for n in result["graphs"][0]["nodes"]]
    assert "Set x to 999" not in labels
    assert 'Print "after"' in labels


def test_skipped_docstring_import_global_nonlocal() -> None:
    source = '''"""Module docstring."""
import math
from random import randint
global g
x = 1
'''
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    labels = [n["fullText"] for n in result["graphs"][0]["nodes"]]
    assert labels == ["Start", "Set x to 1", "End"]


def test_unsupported_statements() -> None:
    source = """x = 1
with open("notes.txt") as f:
    pass
print(x)
"""
    result = json.loads(build_flowchart(source))
    assert result["ok"] is True
    assert result["hasUnsupported"] is True
    nodes = result["graphs"][0]["nodes"]
    unsupported = [n for n in nodes if n["type"] == "unsupported"]
    assert len(unsupported) == 1
    assert unsupported[0]["fullText"] == 'with open("notes.txt") as f:'


def test_performance_200_lines() -> None:
    lines = ["total = 0"]
    for i in range(1, 200):
        lines.append(f"total += {i}")
    source = "\n".join(lines) + "\n"

    start = time.perf_counter()
    result = json.loads(build_flowchart(source))
    elapsed_ms = (time.perf_counter() - start) * 1000.0

    assert result["ok"] is True
    assert len(result["graphs"][0]["nodes"]) == 202
    assert elapsed_ms < 200.0

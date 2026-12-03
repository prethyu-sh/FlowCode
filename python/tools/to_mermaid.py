"""Convert a Flowchart Maker golden JSON file to Mermaid flowchart text."""

from __future__ import annotations

import argparse
import json
import pathlib
import sys
from typing import Any


def _escape_label(text: str) -> str:
    """Escape characters that break Mermaid quoted node/edge labels."""
    return text.replace('"', "#quot;")


def _format_node(node: dict[str, Any]) -> str:
    node_id = node["id"]
    label = _escape_label(node["label"])
    node_type = node["type"]

    if node_type in ("start", "end"):
        return f'    {node_id}(["{label}"])'
    if node_type == "io":
        return f'    {node_id}[/"{label}"/]'
    if node_type == "decision":
        return f'    {node_id}{{"{label}"}}'
    return f'    {node_id}["{label}"]'


def _format_edge(edge: dict[str, Any]) -> str:
    src = edge["source"]
    dst = edge["target"]
    label = _escape_label(edge.get("label", ""))
    kind = edge.get("kind", "normal")

    if kind == "error":
        if label:
            return f'    {src} -. "{label}" .-> {dst}'
        return f"    {src} -.-> {dst}"

    if label:
        return f'    {src} -->|"{label}"| {dst}'
    return f"    {src} --> {dst}"


def graph_to_mermaid(graph: dict[str, Any]) -> str:
    """Convert a single graph object from Section 5.1 JSON to Mermaid flowchart TD."""
    lines = ["flowchart TD"]
    for node in graph["nodes"]:
        lines.append(_format_node(node))
    for edge in graph["edges"]:
        lines.append(_format_edge(edge))
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Convert a golden JSON file to Mermaid flowchart text."
    )
    parser.add_argument("json_path", type=pathlib.Path, help="Path to the golden JSON file")
    parser.add_argument(
        "--graph",
        dest="graph_id",
        default=None,
        help="Optional graph id to render (defaults to all graphs in the file)",
    )
    args = parser.parse_args(argv)

    data = json.loads(args.json_path.read_text(encoding="utf-8"))
    if not data.get("ok"):
        print(f"Error JSON: {data.get('error', {}).get('message', 'Unknown error')}", file=sys.stderr)
        return 1

    graphs = data["graphs"]
    if args.graph_id is not None:
        graphs = [g for g in graphs if g["id"] == args.graph_id]
        if not graphs:
            print(f"Graph {args.graph_id!r} not found.", file=sys.stderr)
            return 1

    for idx, graph in enumerate(graphs):
        if len(graphs) > 1:
            if idx > 0:
                print()
            print(f"%% {graph['title']} ({graph['id']})")
        print(graph_to_mermaid(graph))

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

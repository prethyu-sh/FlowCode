"""Flowchart graph builder for Python ASTs (Section 6.1)."""

from __future__ import annotations

import ast
from dataclasses import dataclass, field
from typing import Any

from flowchart_engine.errors import format_syntax_error, parse_and_validate
from flowchart_engine.labels import (
    label_decision,
    label_simple_statement,
    label_unsupported,
    truncate_label,
)

PendingExit = tuple[str, str]  # (node_id, edge_label)


@dataclass
class _LoopContext:
    header_id: str
    breaks: list[PendingExit] = field(default_factory=list)


def _is_docstring(stmt: ast.stmt) -> bool:
    return (
        isinstance(stmt, ast.Expr)
        and isinstance(stmt.value, ast.Constant)
        and isinstance(stmt.value.value, str)
    )


def _contains_await(node: ast.AST) -> bool:
    """Return True if node contains an Await expression (without descending into defs)."""
    for child in ast.walk(node):
        if isinstance(child, ast.Await):
            return True
    return False


class _GraphBuilder:
    """Builds a single flowchart graph (nodes + edges) from a statement list."""

    def __init__(self, graph_id: str, kind: str, title: str, source: str) -> None:
        self.graph_id = graph_id
        self.kind = kind
        self.title = title
        self.source = source
        self.nodes: list[dict[str, Any]] = []
        self.edges: list[dict[str, Any]] = []
        self.has_unsupported = False
        self._node_seq = 0
        self._edge_seq = 0
        self._loop_stack: list[_LoopContext] = []

    def add_node(self, node_type: str, full_label: str, line: int | None) -> str:
        self._node_seq += 1
        node_id = f"n{self._node_seq}"
        label, full_text = truncate_label(full_label)
        self.nodes.append(
            {
                "id": node_id,
                "type": node_type,
                "label": label,
                "fullText": full_text,
                "line": line,
            }
        )
        return node_id

    def add_edge(self, source_id: str, target_id: str, label: str = "", kind: str = "normal") -> str:
        self._edge_seq += 1
        edge_id = f"e{self._edge_seq}"
        self.edges.append(
            {
                "id": edge_id,
                "source": source_id,
                "target": target_id,
                "label": label,
                "kind": kind,
            }
        )
        return edge_id

    def connect(self, incoming: list[PendingExit], target_id: str, kind: str = "normal") -> None:
        for src_id, edge_label in incoming:
            self.add_edge(src_id, target_id, label=edge_label, kind=kind)

    def build_block(self, stmts: list[ast.stmt], incoming: list[PendingExit]) -> list[PendingExit]:
        exits = incoming
        for stmt in stmts:
            if not exits:
                # Unreachable code after break/continue/return/raise: stop drawing.
                break
            exits = self._build_statement(stmt, exits)
        return exits

    def _build_statement(self, stmt: ast.stmt, incoming: list[PendingExit]) -> list[PendingExit]:
        if _is_docstring(stmt) or isinstance(
            stmt, (ast.Import, ast.ImportFrom, ast.Global, ast.Nonlocal)
        ):
            return incoming

        if isinstance(stmt, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            return incoming

        if isinstance(stmt, (ast.AsyncFor, ast.AsyncWith)) or _contains_await(stmt):
            self.has_unsupported = True
            node_id = self.add_node("unsupported", label_unsupported(stmt, self.source), stmt.lineno)
            self.connect(incoming, node_id)
            return [(node_id, "")]

        if isinstance(stmt, (ast.Assign, ast.AnnAssign, ast.AugAssign, ast.Pass, ast.Delete, ast.Expr)):
            node_type, full_label = label_simple_statement(stmt, self.source)
            node_id = self.add_node(node_type, full_label, stmt.lineno)
            self.connect(incoming, node_id)
            return [(node_id, "")]

        if isinstance(stmt, ast.If):
            d_id = self.add_node("decision", label_decision(stmt), stmt.lineno)
            self.connect(incoming, d_id)
            then_exits = self.build_block(stmt.body, [(d_id, "Yes")])
            if stmt.orelse:
                else_exits = self.build_block(stmt.orelse, [(d_id, "No")])
            else:
                else_exits = [(d_id, "No")]
            return then_exits + else_exits

        if isinstance(stmt, (ast.While, ast.For)):
            d_id = self.add_node("decision", label_decision(stmt), stmt.lineno)
            self.connect(incoming, d_id)
            ctx = _LoopContext(header_id=d_id)
            self._loop_stack.append(ctx)
            body_exits = self.build_block(stmt.body, [(d_id, "Yes")])
            self.connect(body_exits, d_id, kind="back")
            self._loop_stack.pop()
            if stmt.orelse:
                no_exits = self.build_block(stmt.orelse, [(d_id, "No")])
            else:
                no_exits = [(d_id, "No")]
            return no_exits + ctx.breaks

        if isinstance(stmt, ast.Break):
            b_id = self.add_node("process", "Break out of the loop", stmt.lineno)
            self.connect(incoming, b_id)
            self._loop_stack[-1].breaks.append((b_id, ""))
            return []

        if isinstance(stmt, ast.Continue):
            c_id = self.add_node("process", "Skip to the next round", stmt.lineno)
            self.connect(incoming, c_id)
            self.add_edge(c_id, self._loop_stack[-1].header_id, label="", kind="back")
            return []

        # Fallback for statements not yet supported in the current phase.
        self.has_unsupported = True
        node_id = self.add_node("unsupported", label_unsupported(stmt, self.source), stmt.lineno)
        self.connect(incoming, node_id)
        return [(node_id, "")]

    def build_main(self, body: list[ast.stmt]) -> dict[str, Any]:
        start_id = self.add_node("start", "Start", None)
        exits = self.build_block(body, [(start_id, "")])
        end_id = self.add_node("end", "End", None)
        self.connect(exits, end_id)
        return {
            "id": self.graph_id,
            "kind": self.kind,
            "title": self.title,
            "nodes": self.nodes,
            "edges": self.edges,
        }


def build_flowchart_dict(source: str) -> dict[str, Any]:
    """Build the Section 5.1 flowchart dictionary from Python source."""
    try:
        tree = parse_and_validate(source)
    except SyntaxError as err:
        return {"ok": False, "error": format_syntax_error(err)}

    main_builder = _GraphBuilder("main", "main", "Main program", source)
    main_graph = main_builder.build_main(tree.body)

    return {
        "ok": True,
        "graphs": [main_graph],
        "hasUnsupported": main_builder.has_unsupported,
    }

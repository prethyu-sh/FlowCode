"""Public JSON API for Flowchart Maker (Section 5)."""

from __future__ import annotations

import json

from flowchart_engine.builder import build_flowchart_dict


def build_flowchart(source: str) -> str:
    """Return the Section 5.1 flowchart result as a JSON string."""
    return json.dumps(build_flowchart_dict(source))

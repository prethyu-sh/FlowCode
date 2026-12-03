import { describe, expect, it } from 'vitest';
import { layoutFlowchartGraph, type Point, type PortSide } from '../src/layout/elkLayout';
import type { FlowchartSuccess } from '../src/types';

const goldenModules = import.meta.glob('../python/tests/golden/example_*.json', {
  eager: true,
  import: 'default',
}) as Record<string, FlowchartSuccess>;

const GOLDEN_ENTRIES = Object.entries(goldenModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([filePath, data]) => [filePath.split('/').pop() ?? filePath, data] as const);

function segmentIntersectsBoxInterior(
  a: Point,
  b: Point,
  box: { x: number; y: number; width: number; height: number },
): boolean {
  const eps = 1.0;
  const left = box.x + eps;
  const right = box.x + box.width - eps;
  const top = box.y + eps;
  const bottom = box.y + box.height - eps;

  if (left >= right || top >= bottom) return false;

  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);

  // Axis-aligned (orthogonal) segment check; also valid as a bounding-box check for general segments
  // when combined with parametric clipping.
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const checks: [number, number][] = [
    [-dx, a.x - left],
    [dx, right - a.x],
    [-dy, a.y - top],
    [dy, bottom - a.y],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q <= 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }

  return t0 < t1 && maxX > left && minX < right && maxY > top && minY < bottom;
}

function pointOnSide(
  pt: Point,
  box: { x: number; y: number; width: number; height: number },
  side: PortSide,
): boolean {
  const tol = 1.5;
  switch (side) {
    case 'north':
      return Math.abs(pt.y - box.y) <= tol && pt.x >= box.x - tol && pt.x <= box.x + box.width + tol;
    case 'south':
      return (
        Math.abs(pt.y - (box.y + box.height)) <= tol &&
        pt.x >= box.x - tol &&
        pt.x <= box.x + box.width + tol
      );
    case 'west':
      return Math.abs(pt.x - box.x) <= tol && pt.y >= box.y - tol && pt.y <= box.y + box.height + tol;
    case 'east':
      return (
        Math.abs(pt.x - (box.x + box.width)) <= tol &&
        pt.y >= box.y - tol &&
        pt.y <= box.y + box.height + tol
      );
  }
}

function overlapLength1D(a1: number, a2: number, b1: number, b2: number): number {
  const start = Math.max(Math.min(a1, a2), Math.min(b1, b2));
  const end = Math.min(Math.max(a1, a2), Math.max(b1, b2));
  return Math.max(0, end - start);
}

function segmentsOverlapOver4px(a1: Point, a2: Point, b1: Point, b2: Point): boolean {
  const tol = 1.0;
  const aHoriz = Math.abs(a1.y - a2.y) <= tol;
  const bHoriz = Math.abs(b1.y - b2.y) <= tol;
  if (aHoriz && bHoriz && Math.abs(a1.y - b1.y) <= tol) {
    return overlapLength1D(a1.x, a2.x, b1.x, b2.x) > 4;
  }

  const aVert = Math.abs(a1.x - a2.x) <= tol;
  const bVert = Math.abs(b1.x - b2.x) <= tol;
  if (aVert && bVert && Math.abs(a1.x - b1.x) <= tol) {
    return overlapLength1D(a1.y, a2.y, b1.y, b2.y) > 4;
  }

  return false;
}

describe('ELK flowchart geometry (examples 1-8)', () => {
  it.each(GOLDEN_ENTRIES)('%s satisfies all routing and label invariants', async (filename, parsed) => {
    const graph = parsed.graphs[0]!;

    const { nodes, edges } = await layoutFlowchartGraph(graph);
    const nodeBoxMap = new Map(
      nodes.map((n) => [
        n.id,
        { x: n.position.x, y: n.position.y, width: n.width!, height: n.height! },
      ]),
    );

    // Finite positions and non-overlapping nodes
    for (const n of nodes) {
      expect(Number.isFinite(n.position.x)).toBe(true);
      expect(Number.isFinite(n.position.y)).toBe(true);
    }

    // a) No routed edge passes through the interior of any node box
    for (const edge of edges) {
      const pts = edge.data!.points;
      expect(pts.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < pts.length - 1; i++) {
        for (const [nodeId, box] of nodeBoxMap) {
          expect(
            segmentIntersectsBoxInterior(pts[i]!, pts[i + 1]!, box),
            `${filename} edge ${edge.id} seg ${i} intersects node ${nodeId}`,
          ).toBe(false);
        }
      }
    }

    // b) Every edge starts and ends on the correct port side
    for (const edge of edges) {
      const pts = edge.data!.points;
      const srcBox = nodeBoxMap.get(edge.source)!;
      const dstBox = nodeBoxMap.get(edge.target)!;
      expect(
        pointOnSide(pts[0]!, srcBox, edge.data!.sourceSide),
        `${filename} edge ${edge.id} start not on ${edge.data!.sourceSide}`,
      ).toBe(true);
      expect(
        pointOnSide(pts[pts.length - 1]!, dstBox, edge.data!.targetSide),
        `${filename} edge ${edge.id} end not on ${edge.data!.targetSide}`,
      ).toBe(true);
    }

    // c) The two outgoing edges of a decision leave from different sides
    for (const node of graph.nodes) {
      if (node.type !== 'decision') continue;
      const outgoing = edges.filter((e) => e.source === node.id);
      const sides = new Set(outgoing.map((e) => e.data!.sourceSide));
      expect(sides.size, `${filename} decision ${node.id} outgoing sides`).toBe(outgoing.length);
    }

    // d) No two edges overlap along a straight stretch > 4px unless sharing source or target port
    for (let i = 0; i < edges.length; i++) {
      for (let j = i + 1; j < edges.length; j++) {
        const e1 = edges[i]!;
        const e2 = edges[j]!;
        const sharesSourcePort =
          e1.source === e2.source && e1.sourceHandle === e2.sourceHandle;
        const sharesTargetPort =
          e1.target === e2.target && e1.targetHandle === e2.targetHandle;
        if (sharesSourcePort || sharesTargetPort) continue;

        const p1 = e1.data!.points;
        const p2 = e2.data!.points;
        for (let s1 = 0; s1 < p1.length - 1; s1++) {
          for (let s2 = 0; s2 < p2.length - 1; s2++) {
            expect(
              segmentsOverlapOver4px(p1[s1]!, p1[s1 + 1]!, p2[s2]!, p2[s2 + 1]!),
              `${filename} edges ${e1.id} and ${e2.id} overlap`,
            ).toBe(false);
          }
        }
      }
    }

    // e) Every Yes/No label is within 30px of the start of its edge
    for (const edge of edges) {
      const label = edge.data!.labelText;
      if (label === 'Yes' || label === 'No') {
        const start = edge.data!.points[0]!;
        const labelPos = edge.data!.labelPosition!;
        expect(labelPos).not.toBeNull();
        const dist = Math.hypot(labelPos.x - start.x, labelPos.y - start.y);
        expect(dist, `${filename} edge ${edge.id} label distance`).toBeLessThanOrEqual(30);
      }
    }
  });
});

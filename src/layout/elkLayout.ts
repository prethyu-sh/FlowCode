import ELK, { type ElkExtendedEdge, type ElkNode } from 'elkjs/lib/elk.bundled.js';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { FlowchartEdge, FlowchartGraph, FlowchartNode, NodeType } from '../types';

export const NODE_DIMENSIONS: Record<NodeType, { width: number; height: number }> = {
  start: { width: 120, height: 44 },
  end: { width: 120, height: 44 },
  process: { width: 220, height: 56 },
  io: { width: 220, height: 56 },
  decision: { width: 220, height: 100 },
  try: { width: 110, height: 40 },
  raise: { width: 220, height: 56 },
  unsupported: { width: 220, height: 56 },
};

export type PortSide = 'north' | 'south' | 'east' | 'west';

export interface Point {
  x: number;
  y: number;
}

export interface FlowchartNodeData extends Record<string, unknown> {
  nodeType: NodeType;
  label: string;
  fullText: string;
  line: number | null;
}

export interface ElkEdgeData extends Record<string, unknown> {
  points: Point[];
  labelPosition: Point | null;
  labelText: string;
  kind: FlowchartEdge['kind'];
  sourceSide: PortSide;
  targetSide: PortSide;
}

const elk = new ELK();

export function resolveSourceSide(
  edge: FlowchartEdge,
  sourceNode: FlowchartNode | undefined,
): PortSide {
  if (sourceNode?.type === 'decision' && edge.label === 'No') return 'east';
  if (sourceNode?.type === 'decision' && edge.label === 'Yes') return 'south';
  if (edge.kind === 'back') return 'west';
  if (edge.kind === 'error') return 'east';
  return 'south';
}

export function resolveTargetSide(edge: FlowchartEdge): PortSide {
  if (edge.kind === 'back') return 'west';
  return 'north';
}

function computeLabelPosition(
  points: Point[],
  edgeLabel: string,
  kind: FlowchartEdge['kind'],
): Point | null {
  if (!edgeLabel || points.length < 2) return null;

  if (kind === 'error') {
    let bestLen = -1;
    let bestMid: Point = points[0]!;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > bestLen) {
        bestLen = len;
        bestMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      }
    }
    return bestMid;
  }

  // Yes / No labels: on the first segment, ~16px outside the decision border.
  const p0 = points[0]!;
  const p1 = points[1]!;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x: p0.x, y: p0.y };
  const offset = len >= 20 ? 16 : len * 0.5;
  return {
    x: p0.x + (dx / len) * offset,
    y: p0.y + (dy / len) * offset,
  };
}

export async function layoutFlowchartGraph(graph: FlowchartGraph): Promise<{
  nodes: Node<FlowchartNodeData>[];
  edges: Edge<ElkEdgeData>[];
}> {
  const nodeMap = new Map<string, FlowchartNode>();
  for (const node of graph.nodes) {
    nodeMap.set(node.id, node);
  }

  const elkChildren: ElkNode[] = graph.nodes.map((node) => {
    const dims = NODE_DIMENSIONS[node.type];
    return {
      id: node.id,
      width: dims.width,
      height: dims.height,
      layoutOptions: {
        'elk.portConstraints': 'FIXED_SIDE',
      },
      ports: [
        { id: `${node.id}:north`, layoutOptions: { 'elk.port.side': 'NORTH' } },
        { id: `${node.id}:south`, layoutOptions: { 'elk.port.side': 'SOUTH' } },
        { id: `${node.id}:east`, layoutOptions: { 'elk.port.side': 'EAST' } },
        { id: `${node.id}:west`, layoutOptions: { 'elk.port.side': 'WEST' } },
      ],
    };
  });

  const edgeMeta = new Map<string, { sourceSide: PortSide; targetSide: PortSide }>();
  const elkEdges: ElkExtendedEdge[] = graph.edges.map((edge) => {
    const sourceSide = resolveSourceSide(edge, nodeMap.get(edge.source));
    const targetSide = resolveTargetSide(edge);
    edgeMeta.set(edge.id, { sourceSide, targetSide });
    return {
      id: edge.id,
      sources: [`${edge.source}:${sourceSide}`],
      targets: [`${edge.target}:${targetSide}`],
    };
  });

  const layouted = await elk.layout({
    id: graph.id,
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'DOWN',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.spacing.nodeNode': '50',
      'elk.layered.spacing.nodeNodeBetweenLayers': '60',
      'elk.spacing.edgeEdge': '14',
      'elk.layered.spacing.edgeEdgeBetweenLayers': '14',
      'elk.spacing.edgeNode': '20',
      'elk.layered.spacing.edgeNodeBetweenLayers': '20',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      'elk.padding': '[top=20,left=20,bottom=20,right=20]',
    },
    children: elkChildren,
    edges: elkEdges,
  });

  const rfNodes: Node<FlowchartNodeData>[] = (layouted.children ?? []).map((child) => {
    const orig = nodeMap.get(child.id)!;
    const dims = NODE_DIMENSIONS[orig.type];
    return {
      id: orig.id,
      type: orig.type,
      position: {
        x: child.x ?? 0,
        y: child.y ?? 0,
      },
      width: dims.width,
      height: dims.height,
      draggable: false,
      connectable: false,
      data: {
        nodeType: orig.type,
        label: orig.label,
        fullText: orig.fullText,
        line: orig.line,
      },
    };
  });

  const elkEdgeMap = new Map<string, ElkExtendedEdge>();
  for (const e of layouted.edges ?? []) {
    elkEdgeMap.set(e.id, e);
  }

  const rfEdges: Edge<ElkEdgeData>[] = graph.edges.map((edge) => {
    const meta = edgeMeta.get(edge.id)!;
    const elkEdge = elkEdgeMap.get(edge.id);
    const section = elkEdge?.sections?.[0];
    const points: Point[] = section
      ? [section.startPoint, ...(section.bendPoints ?? []), section.endPoint]
      : [];
    const labelPosition = computeLabelPosition(points, edge.label, edge.kind);
    const isError = edge.kind === 'error';
    const strokeColor = isError ? '#dc2626' : '#475569';

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: meta.sourceSide,
      targetHandle: meta.targetSide,
      type: 'elk',
      zIndex: 0,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: strokeColor,
      },
      data: {
        points,
        labelPosition,
        labelText: edge.label,
        kind: edge.kind,
        sourceSide: meta.sourceSide,
        targetSide: meta.targetSide,
      },
    };
  });

  return { nodes: rfNodes, edges: rfEdges };
}

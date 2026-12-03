import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from '@xyflow/react';
import type { ElkEdgeData, Point } from '../../layout/elkLayout';

const CORNER_RADIUS = 8;

function buildRoundedPolylinePath(points: Point[], radius = CORNER_RADIUS): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  if (points.length === 2) {
    return `M ${points[0]!.x} ${points[0]!.y} L ${points[1]!.x} ${points[1]!.y}`;
  }

  const parts: string[] = [`M ${points[0]!.x} ${points[0]!.y}`];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const next = points[i + 1]!;

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 === 0 || len2 === 0) {
      parts.push(`L ${curr.x} ${curr.y}`);
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const enterX = curr.x - (dx1 / len1) * r;
    const enterY = curr.y - (dy1 / len1) * r;
    const exitX = curr.x + (dx2 / len2) * r;
    const exitY = curr.y + (dy2 / len2) * r;

    parts.push(`L ${enterX} ${enterY} Q ${curr.x} ${curr.y} ${exitX} ${exitY}`);
  }

  const last = points[points.length - 1]!;
  parts.push(`L ${last.x} ${last.y}`);
  return parts.join(' ');
}

export function ElkEdge({ id, data, markerEnd, sourceX, sourceY, targetX, targetY }: EdgeProps<Edge<ElkEdgeData>>) {
  const points =
    data?.points && data.points.length >= 2
      ? data.points
      : [
          { x: sourceX, y: sourceY },
          { x: targetX, y: targetY },
        ];

  const path = buildRoundedPolylinePath(points);
  const isError = data?.kind === 'error';
  const strokeColor = isError ? '#dc2626' : '#475569';
  const labelText = data?.labelText ?? '';
  const labelPos = data?.labelPosition ?? null;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth: 2,
          fill: 'none',
          ...(isError ? { strokeDasharray: '6 4' } : {}),
        }}
      />
      {labelText && labelPos && (
        <EdgeLabelRenderer>
          <div
            className={`elk-edge-label ${isError ? 'elk-edge-label--error' : ''}`}
            style={{
              transform: `translate(-50%, -50%) translate(${labelPos.x}px, ${labelPos.y}px)`,
            }}
          >
            {labelText}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

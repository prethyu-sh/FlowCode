import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { NODE_DIMENSIONS, type FlowchartNodeData } from '../../layout/elkLayout';
import type { NodeType } from '../../types';

interface ShapeStyle {
  fill: string;
  stroke: string;
  dashed?: boolean;
}

const SHAPE_STYLES: Record<NodeType, ShapeStyle> = {
  start: { fill: '#d1fae5', stroke: '#059669' },
  end: { fill: '#fee2e2', stroke: '#dc2626' },
  process: { fill: '#dbeafe', stroke: '#2563eb' },
  io: { fill: '#ede9fe', stroke: '#7c3aed' },
  decision: { fill: '#fef3c7', stroke: '#d97706' },
  try: { fill: '#f3f4f6', stroke: '#6b7280', dashed: true },
  raise: { fill: '#fee2e2', stroke: '#b91c1c' },
  unsupported: { fill: '#e5e7eb', stroke: '#6b7280', dashed: true },
};

function renderShapeSvg(type: NodeType, w: number, h: number) {
  const { fill, stroke, dashed } = SHAPE_STYLES[type];
  const sw = 2;
  const dash = dashed ? '6 4' : undefined;

  if (type === 'start' || type === 'end') {
    const r = (h - sw) / 2;
    return (
      <rect
        x={sw / 2}
        y={sw / 2}
        width={w - sw}
        height={h - sw}
        rx={r}
        ry={r}
        fill={fill}
        stroke={stroke}
        strokeWidth={sw}
      />
    );
  }

  if (type === 'decision') {
    const points = `${w / 2},${sw} ${w - sw},${h / 2} ${w / 2},${h - sw} ${sw},${h / 2}`;
    return <polygon points={points} fill={fill} stroke={stroke} strokeWidth={sw} />;
  }

  if (type === 'io') {
    const skew = 18;
    const points = `${skew},${sw} ${w - sw},${sw} ${w - skew},${h - sw} ${sw},${h - sw}`;
    return <polygon points={points} fill={fill} stroke={stroke} strokeWidth={sw} />;
  }

  const rx = type === 'try' ? 10 : 4;
  return (
    <rect
      x={sw / 2}
      y={sw / 2}
      width={w - sw}
      height={h - sw}
      rx={rx}
      ry={rx}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeDasharray={dash}
    />
  );
}

export function FlowNodeBase({ data }: NodeProps<Node<FlowchartNodeData>>) {
  const { nodeType, label, fullText } = data;
  const { width, height } = NODE_DIMENSIONS[nodeType];

  return (
    <div
      className={`flow-node flow-node--${nodeType}`}
      style={{ width, height }}
      title={fullText}
    >
      <Handle type="target" position={Position.Top} id="north" className="flow-handle" />
      <Handle type="target" position={Position.Left} id="west" className="flow-handle" />
      <Handle type="source" position={Position.Left} id="west" className="flow-handle" />

      <svg
        className="flow-node-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        {renderShapeSvg(nodeType, width, height)}
      </svg>

      <div className="flow-node-label">{label}</div>

      <Handle type="source" position={Position.Bottom} id="south" className="flow-handle" />
      <Handle type="source" position={Position.Right} id="east" className="flow-handle" />
    </div>
  );
}

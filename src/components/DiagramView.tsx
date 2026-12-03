import { useEffect, useState } from 'react';
import { Controls, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  layoutFlowchartGraph,
  type ElkEdgeData,
  type FlowchartNodeData,
} from '../layout/elkLayout';
import { useAppStore } from '../store';
import { edgeTypes } from './edges';
import { nodeTypes } from './nodes';

interface LayoutState {
  nodes: Node<FlowchartNodeData>[];
  edges: Edge<ElkEdgeData>[];
}

function FitViewOnChange({ layout }: { layout: LayoutState }) {
  const { fitView } = useReactFlow();

  useEffect(() => {
    if (layout.nodes.length === 0) return;
    const raf = requestAnimationFrame(() => {
      void fitView({ padding: 0.15 });
    });
    return () => cancelAnimationFrame(raf);
  }, [fitView, layout]);

  return null;
}

export function DiagramView() {
  const source = useAppStore((s) => s.source);
  const flowchartResult = useAppStore((s) => s.flowchartResult);
  const syntaxError = useAppStore((s) => s.syntaxError);
  const activeGraphId = useAppStore((s) => s.activeGraphId);
  const setActiveGraphId = useAppStore((s) => s.setActiveGraphId);

  const graphs = flowchartResult?.graphs ?? [];
  const activeGraph = graphs.find((g) => g.id === activeGraphId) ?? graphs[0] ?? null;

  const [layout, setLayout] = useState<LayoutState>({ nodes: [], edges: [] });

  useEffect(() => {
    if (!activeGraph) return;

    let cancelled = false;
    void layoutFlowchartGraph(activeGraph).then((nextLayout) => {
      if (!cancelled) {
        setLayout(nextLayout);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeGraph]);

  const showEmptyHint = source.trim().length === 0 && !syntaxError;

  return (
    <section className="diagram-area" aria-label="Diagram view">
      {graphs.length > 1 && (
        <div className="diagram-toolbar" role="tablist" aria-label="Function graphs">
          <div className="graph-tabs">
            {graphs.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={g.id === activeGraph?.id}
                className={`graph-tab ${g.id === activeGraph?.id ? 'graph-tab--active' : ''}`}
                onClick={() => setActiveGraphId(g.id)}
              >
                {g.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {showEmptyHint ? (
        <div className="diagram-canvas-placeholder">
          Type or paste some Python code on the left, or pick an Example from the top bar.
        </div>
      ) : activeGraph ? (
        <div className={`diagram-canvas ${syntaxError ? 'diagram-canvas--dimmed' : ''}`}>
          <ReactFlowProvider>
            <ReactFlow
              nodes={layout.nodes}
              edges={layout.edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={true}
              minZoom={0.2}
              maxZoom={2}
              fitView
              proOptions={{ hideAttribution: true }}
            >
              <Controls position="bottom-left" showInteractive={false} />
              <FitViewOnChange layout={layout} />
            </ReactFlow>
          </ReactFlowProvider>
        </div>
      ) : (
        <div className="diagram-canvas-placeholder">Preparing flowchart…</div>
      )}
    </section>
  );
}

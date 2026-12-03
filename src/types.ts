export type NodeType =
  | 'start'
  | 'end'
  | 'process'
  | 'decision'
  | 'io'
  | 'try'
  | 'raise'
  | 'unsupported';

export type EdgeKind = 'normal' | 'back' | 'error';

export type EdgeLabel = '' | 'Yes' | 'No' | 'Error' | 'Uncaught error';

export type GraphKind = 'main' | 'function' | 'method';

export interface FlowchartNode {
  id: string;
  type: NodeType;
  label: string;
  fullText: string;
  line: number | null;
}

export interface FlowchartEdge {
  id: string;
  source: string;
  target: string;
  label: EdgeLabel;
  kind: EdgeKind;
}

export interface FlowchartGraph {
  id: string;
  kind: GraphKind;
  title: string;
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
}

export interface SyntaxErrorInfo {
  line: number;
  column: number;
  message: string;
}

export interface FlowchartSuccess {
  ok: true;
  graphs: FlowchartGraph[];
  hasUnsupported: boolean;
}

export interface FlowchartFailure {
  ok: false;
  error: SyntaxErrorInfo;
}

export type FlowchartResult = FlowchartSuccess | FlowchartFailure;

export type WorkerStatus = 'loading' | 'ready' | 'error';

export type WorkerRequest =
  | { id: number; type: 'init' }
  | { id: number; type: 'analyze'; source: string };

export type WorkerReply =
  | { id: number; type: 'ready' }
  | { id: number; type: 'initError'; message: string }
  | { id: number; type: 'analyzeResult'; result: FlowchartResult };

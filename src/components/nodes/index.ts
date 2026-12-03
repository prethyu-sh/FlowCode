import { FlowNodeBase } from './FlowNodeBase';

export const StartEndNode = FlowNodeBase;
export const ProcessNode = FlowNodeBase;
export const DecisionNode = FlowNodeBase;
export const IoNode = FlowNodeBase;
export const TryNode = FlowNodeBase;
export const RaiseNode = FlowNodeBase;
export const UnsupportedNode = FlowNodeBase;

export const nodeTypes = {
  start: StartEndNode,
  end: StartEndNode,
  process: ProcessNode,
  decision: DecisionNode,
  io: IoNode,
  try: TryNode,
  raise: RaiseNode,
  unsupported: UnsupportedNode,
};

import { create } from 'zustand';
import type { FlowchartResult, FlowchartSuccess, SyntaxErrorInfo, WorkerStatus } from './types';

export const DEFAULT_SOURCE = `number = int(input("Enter a number: "))
if number % 2 == 0:
    print("Even")
else:
    print("Odd")
`;

export interface AppState {
  source: string;
  workerStatus: WorkerStatus;
  workerError: string | null;
  flowchartResult: FlowchartSuccess | null;
  syntaxError: SyntaxErrorInfo | null;
  activeGraphId: string;
  setSource: (source: string) => void;
  setWorkerStatus: (status: WorkerStatus, error?: string | null) => void;
  applyAnalyzeResult: (result: FlowchartResult) => void;
  setActiveGraphId: (id: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  source: DEFAULT_SOURCE,
  workerStatus: 'loading',
  workerError: null,
  flowchartResult: null,
  syntaxError: null,
  activeGraphId: 'main',
  setSource: (source) => set({ source }),
  setWorkerStatus: (workerStatus, workerError = null) => set({ workerStatus, workerError }),
  applyAnalyzeResult: (result) =>
    set((state) => {
      if (result.ok) {
        const hasCurrent = result.graphs.some((g) => g.id === state.activeGraphId);
        return {
          flowchartResult: result,
          syntaxError: null,
          activeGraphId: hasCurrent ? state.activeGraphId : (result.graphs[0]?.id ?? 'main'),
        };
      }
      return {
        syntaxError: result.error,
      };
    }),
  setActiveGraphId: (activeGraphId) => set({ activeGraphId }),
}));

import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SOURCE, useAppStore } from '../src/store';
import type { FlowchartResult } from '../src/types';

describe('useAppStore', () => {
  beforeEach(() => {
    useAppStore.setState({
      source: DEFAULT_SOURCE,
      workerStatus: 'loading',
      workerError: null,
      flowchartResult: null,
      syntaxError: null,
      activeGraphId: 'main',
    });
  });

  it('keeps the last good diagram when a syntax error arrives', () => {
    const goodResult: FlowchartResult = {
      ok: true,
      hasUnsupported: false,
      graphs: [
        {
          id: 'main',
          kind: 'main',
          title: 'Main program',
          nodes: [
            { id: 'n1', type: 'start', label: 'Start', fullText: 'Start', line: null },
            { id: 'n2', type: 'end', label: 'End', fullText: 'End', line: null },
          ],
          edges: [{ id: 'e1', source: 'n1', target: 'n2', label: '', kind: 'normal' }],
        },
      ],
    };

    useAppStore.getState().applyAnalyzeResult(goodResult);
    expect(useAppStore.getState().flowchartResult).toEqual(goodResult);
    expect(useAppStore.getState().syntaxError).toBeNull();

    const errResult: FlowchartResult = {
      ok: false,
      error: {
        line: 2,
        column: 10,
        message: 'Line 2: you are missing a colon (:) at the end of this line.',
      },
    };

    useAppStore.getState().applyAnalyzeResult(errResult);
    expect(useAppStore.getState().flowchartResult).toEqual(goodResult);
    expect(useAppStore.getState().syntaxError).toEqual(errResult.error);

    useAppStore.getState().applyAnalyzeResult(goodResult);
    expect(useAppStore.getState().syntaxError).toBeNull();
  });

  it('updates worker status and error message', () => {
    useAppStore.getState().setWorkerStatus('error', 'Offline');
    expect(useAppStore.getState().workerStatus).toBe('error');
    expect(useAppStore.getState().workerError).toBe('Offline');

    useAppStore.getState().setWorkerStatus('ready');
    expect(useAppStore.getState().workerStatus).toBe('ready');
    expect(useAppStore.getState().workerError).toBeNull();
  });
});

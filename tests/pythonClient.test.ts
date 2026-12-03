import { describe, expect, it, vi } from 'vitest';
import type { FlowchartResult, WorkerReply, WorkerRequest } from '../src/types';
import { PythonClient, type WorkerLike } from '../src/workers/pythonClient';

class FakeWorker implements WorkerLike {
  onmessage: ((event: MessageEvent<WorkerReply>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  sent: WorkerRequest[] = [];
  terminate = vi.fn();

  postMessage(message: WorkerRequest): void {
    this.sent.push(message);
  }

  emit(reply: WorkerReply): void {
    this.onmessage?.({ data: reply } as MessageEvent<WorkerReply>);
  }
}

describe('PythonClient', () => {
  it('resolves init on ready and rejects on initError', async () => {
    const worker = new FakeWorker();
    const client = new PythonClient(() => worker);

    const initPromise = client.init();
    expect(worker.sent[0]).toEqual({ id: 1, type: 'init' });
    worker.emit({ id: 1, type: 'ready' });
    await expect(initPromise).resolves.toBeUndefined();

    const failPromise = client.init();
    expect(worker.sent[1]).toEqual({ id: 2, type: 'init' });
    worker.emit({ id: 2, type: 'initError', message: 'Offline error' });
    await expect(failPromise).rejects.toThrow('Offline error');

    client.dispose();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('supersedes older analyze requests and ignores stale replies', async () => {
    const worker = new FakeWorker();
    const client = new PythonClient(() => worker);

    const first = client.analyze('x = 1');
    const second = client.analyze('x = 2');

    expect(worker.sent).toEqual([
      { id: 1, type: 'analyze', source: 'x = 1' },
      { id: 2, type: 'analyze', source: 'x = 2' },
    ]);

    const staleResult: FlowchartResult = { ok: true, graphs: [], hasUnsupported: false };
    const latestResult: FlowchartResult = {
      ok: true,
      hasUnsupported: false,
      graphs: [{ id: 'main', kind: 'main', title: 'Main program', nodes: [], edges: [] }],
    };

    // Even if the worker sends reply 1 after request 2 was issued, it is ignored.
    worker.emit({ id: 1, type: 'analyzeResult', result: staleResult });
    worker.emit({ id: 2, type: 'analyzeResult', result: latestResult });

    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toEqual(latestResult);
  });
});

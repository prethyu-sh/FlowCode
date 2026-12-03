import type { FlowchartResult, WorkerReply, WorkerRequest } from '../types';

export interface WorkerLike {
  postMessage: (message: WorkerRequest) => void;
  onmessage: ((event: MessageEvent<WorkerReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  terminate: () => void;
}

interface PendingRequest<T> {
  type: WorkerRequest['type'];
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

export class PythonClient {
  private worker: WorkerLike;
  private nextId = 1;
  private pending = new Map<number, PendingRequest<unknown>>();
  private latestByType = new Map<WorkerRequest['type'], number>();

  constructor(workerFactory?: () => WorkerLike) {
    this.worker = workerFactory
      ? workerFactory()
      : new Worker(new URL('./pyodide.worker.ts', import.meta.url), { type: 'module' });

    this.worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      this.handleReply(event.data);
    };

    this.worker.onerror = () => {
      for (const [, req] of this.pending) {
        req.reject(
          new Error(
            'Could not load the Python engine. Please check your internet connection and reload the page.',
          ),
        );
      }
      this.pending.clear();
    };
  }

  private handleReply(reply: WorkerReply): void {
    const entry = this.pending.get(reply.id);
    if (!entry) return;
    this.pending.delete(reply.id);

    const latestId = this.latestByType.get(entry.type);
    if (latestId !== undefined && reply.id !== latestId) {
      // Stale reply superseded by a newer request of the same type.
      entry.resolve(null);
      return;
    }

    if (reply.type === 'ready') {
      entry.resolve(undefined);
    } else if (reply.type === 'initError') {
      entry.reject(new Error(reply.message));
    } else if (reply.type === 'analyzeResult') {
      entry.resolve(reply.result);
    }
  }

  private send<T>(makeRequest: (id: number) => WorkerRequest): Promise<T> {
    const id = this.nextId++;
    const req = makeRequest(id);

    // Supersede any earlier in-flight request of the same type.
    const prevId = this.latestByType.get(req.type);
    if (prevId !== undefined) {
      const prev = this.pending.get(prevId);
      if (prev) {
        this.pending.delete(prevId);
        prev.resolve(null);
      }
    }
    this.latestByType.set(req.type, id);

    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        type: req.type,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      this.worker.postMessage(req);
    });
  }

  init(): Promise<void> {
    return this.send<void>((id) => ({ id, type: 'init' }));
  }

  analyze(source: string): Promise<FlowchartResult | null> {
    return this.send<FlowchartResult | null>((id) => ({ id, type: 'analyze', source }));
  }

  dispose(): void {
    this.pending.clear();
    this.worker.terminate();
  }
}

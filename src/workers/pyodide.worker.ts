import { loadPyodide, type PyodideInterface } from 'pyodide';
import pyodidePkg from 'pyodide/package.json';
import type { FlowchartResult, WorkerReply, WorkerRequest } from '../types';

const PYODIDE_CDN_URL = `https://cdn.jsdelivr.net/npm/pyodide@${pyodidePkg.version}/`;

const pythonFiles = import.meta.glob('../../python/flowchart_engine/*.py', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

let pyodide: PyodideInterface | null = null;
let initPromise: Promise<void> | null = null;

async function initializePyodide(): Promise<void> {
  if (pyodide) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const instance = await loadPyodide({ indexURL: PYODIDE_CDN_URL });
    const pkgDir = '/home/pyodide/flowchart_engine';
    instance.FS.mkdirTree(pkgDir);

    for (const [path, content] of Object.entries(pythonFiles)) {
      const filename = path.split('/').pop();
      if (filename) {
        instance.FS.writeFile(`${pkgDir}/${filename}`, content);
      }
    }

    await instance.runPythonAsync(
      "import sys; sys.path.insert(0, '/home/pyodide'); import flowchart_engine.api as api",
    );
    pyodide = instance;
  })();

  try {
    await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

function postReply(reply: WorkerReply): void {
  self.postMessage(reply);
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;

  if (req.type === 'init') {
    try {
      await initializePyodide();
      postReply({ id: req.id, type: 'ready' });
    } catch {
      postReply({
        id: req.id,
        type: 'initError',
        message:
          'Could not load the Python engine. Please check your internet connection and reload the page.',
      });
    }
    return;
  }

  if (req.type === 'analyze') {
    if (!pyodide) {
      await initializePyodide();
    }
    if (!pyodide) {
      return;
    }
    pyodide.globals.set('_fc_source', req.source);
    const jsonStr = (await pyodide.runPythonAsync('api.build_flowchart(_fc_source)')) as string;
    const result = JSON.parse(jsonStr) as FlowchartResult;
    postReply({ id: req.id, type: 'analyzeResult', result });
  }
};

import { useEffect, useRef } from 'react';
import { Banner } from './components/Banner';
import { CodeEditor } from './components/CodeEditor';
import { DiagramView } from './components/DiagramView';
import { Header } from './components/Header';
import { InputBox } from './components/InputBox';
import { OutputPanel } from './components/OutputPanel';
import { StepControls } from './components/StepControls';
import { VariablesPanel } from './components/VariablesPanel';
import { useAppStore } from './store';
import { PythonClient } from './workers/pythonClient';

const ANALYZE_DEBOUNCE_MS = 400;

export function App() {
  const source = useAppStore((s) => s.source);
  const workerStatus = useAppStore((s) => s.workerStatus);
  const setWorkerStatus = useAppStore((s) => s.setWorkerStatus);
  const applyAnalyzeResult = useAppStore((s) => s.applyAnalyzeResult);
  const clientRef = useRef<PythonClient | null>(null);

  useEffect(() => {
    const client = new PythonClient();
    clientRef.current = client;
    setWorkerStatus('loading');

    client
      .init()
      .then(() => {
        setWorkerStatus('ready');
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error
            ? err.message
            : 'Could not load the Python engine. Please check your internet connection and reload the page.';
        setWorkerStatus('error', message);
      });

    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, [setWorkerStatus]);

  useEffect(() => {
    if (workerStatus !== 'ready' || !clientRef.current) return;

    const timer = window.setTimeout(() => {
      void clientRef.current?.analyze(source).then((result) => {
        if (result) {
          applyAnalyzeResult(result);
        }
      });
    }, ANALYZE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [source, workerStatus, applyAnalyzeResult]);

  return (
    <div className="app-shell">
      <Header />
      {workerStatus === 'loading' && (
        <div className="loading-bar" role="status" aria-live="polite">
          Getting ready… (first load takes a few seconds)
        </div>
      )}
      <main className="workspace-grid">
        <div className="left-pane">
          <CodeEditor />
          <InputBox />
        </div>
        <div className="right-pane">
          <Banner />
          <DiagramView />
          <StepControls />
          <div className="bottom-panels">
            <VariablesPanel />
            <OutputPanel />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;

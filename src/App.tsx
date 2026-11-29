import { Banner } from './components/Banner';
import { CodeEditor } from './components/CodeEditor';
import { DiagramView } from './components/DiagramView';
import { Header } from './components/Header';
import { InputBox } from './components/InputBox';
import { OutputPanel } from './components/OutputPanel';
import { StepControls } from './components/StepControls';
import { VariablesPanel } from './components/VariablesPanel';

export function App() {
  return (
    <div className="app-shell">
      <Header />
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

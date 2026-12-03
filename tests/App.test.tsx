import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { DEFAULT_SOURCE, useAppStore } from '../src/store';

class MockWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
}

describe('App Phase 2 layout and loading state', () => {
  beforeEach(() => {
    vi.stubGlobal('Worker', MockWorker);
    useAppStore.setState({
      source: DEFAULT_SOURCE,
      workerStatus: 'loading',
      workerError: null,
      flowchartResult: null,
      syntaxError: null,
      activeGraphId: 'main',
    });
  });

  it('renders the header, loading bar, and two-pane layout sections', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Flowchart Maker' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Getting ready… (first load takes a few seconds)',
    );
    expect(screen.getByRole('region', { name: 'Code editor' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Program input' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Diagram view' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Step controls' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Variables and call stack' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Output console' })).toBeInTheDocument();
  });
});

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App Phase 0 scaffold', () => {
  it('renders the header and two-pane layout sections', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Flowchart Maker' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Code editor' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Program input' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Diagram view' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Step controls' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Variables and call stack' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Output console' })).toBeInTheDocument();
  });
});

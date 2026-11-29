export function DiagramView() {
  return (
    <section className="diagram-area" aria-label="Diagram view">
      <div className="diagram-toolbar">
        <span>Main program</span>
        <span>View: Flowchart</span>
      </div>
      <div className="diagram-canvas-placeholder">
        Flowchart canvas will appear here.
      </div>
    </section>
  );
}

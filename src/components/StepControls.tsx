export function StepControls() {
  return (
    <section className="step-controls-bar" aria-label="Step controls">
      <div className="step-controls-buttons">
        <button type="button" className="header-button" disabled>
          Run
        </button>
        <button type="button" className="header-button" disabled aria-label="Reset">
          Reset
        </button>
        <button type="button" className="header-button" disabled aria-label="Back">
          Back
        </button>
        <button type="button" className="header-button" disabled aria-label="Next">
          Next
        </button>
        <button type="button" className="header-button" disabled aria-label="Auto-play">
          Play
        </button>
      </div>
      <span>Step 0 of 0</span>
    </section>
  );
}

export function Header() {
  return (
    <header className="app-header">
      <div className="app-header-left">
        <h1 className="app-title">Flowchart Maker</h1>
        <button type="button" className="header-button" disabled>
          Examples
        </button>
      </div>
      <div className="app-header-right">
        <button type="button" className="header-button" disabled>
          Export
        </button>
        <button type="button" className="header-button" aria-label="How to use" disabled>
          ?
        </button>
      </div>
    </header>
  );
}

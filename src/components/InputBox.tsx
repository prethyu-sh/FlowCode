export function InputBox() {
  return (
    <section className="pane-section input-section" aria-label="Program input">
      <label htmlFor="program-input" className="input-label">
        Program input (one value per line, used when your program asks for input)
      </label>
      <textarea
        id="program-input"
        className="input-textarea"
        placeholder="7"
        readOnly
        aria-label="Program input"
      />
    </section>
  );
}

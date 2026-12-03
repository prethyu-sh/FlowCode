import { useEffect, useMemo, useRef } from 'react';
import CodeMirror, { type ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { indentUnit } from '@codemirror/language';
import { StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView } from '@codemirror/view';
import { useAppStore } from '../store';

const setErrorLineEffect = StateEffect.define<number | null>();

const errorLineDecoration = Decoration.line({ class: 'cm-error-line' });

const errorLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setErrorLineEffect)) {
        const lineNum = effect.value;
        if (lineNum === null || lineNum < 1 || lineNum > tr.state.doc.lines) {
          return Decoration.none;
        }
        const line = tr.state.doc.line(lineNum);
        return Decoration.set([errorLineDecoration.range(line.from)]);
      }
    }
    return decorations.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function CodeEditor() {
  const source = useAppStore((s) => s.source);
  const syntaxError = useAppStore((s) => s.syntaxError);
  const setSource = useAppStore((s) => s.setSource);
  const editorRef = useRef<ReactCodeMirrorRef>(null);

  const extensions = useMemo(() => [python(), indentUnit.of('    '), errorLineField], []);

  useEffect(() => {
    const view = editorRef.current?.view;
    if (!view) return;
    view.dispatch({
      effects: setErrorLineEffect.of(syntaxError ? syntaxError.line : null),
    });
  }, [syntaxError]);

  return (
    <section className="pane-section" aria-label="Code editor">
      <h2 className="pane-heading">Python Code</h2>
      <div className="editor-container">
        <CodeMirror
          ref={editorRef}
          value={source}
          height="100%"
          extensions={extensions}
          onChange={setSource}
          basicSetup={{
            lineNumbers: true,
            autocompletion: false,
            highlightActiveLine: true,
            indentOnInput: true,
          }}
        />
      </div>
    </section>
  );
}

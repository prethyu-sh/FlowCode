# Flowchart Maker — Build Specification

A browser-only web app that turns Python code into a standard flowchart, animates the program step by step with live variables, and offers extra views (data flow, class diagram). Built for **B.Tech Computer Science / IT students** (who struggle to understand programs) and **their teachers** (who struggle to explain program flow).

It supports the Python that B.Tech students actually write: functions, recursion, `try/except/finally`, `raise`, `assert`, `with`, `match`, classes, inheritance, generators, and `if __name__ == "__main__":`.

---

## 0. Instructions for the AI coding agent (read first)

1. Build **one phase at a time**, in the order of Section 11. Do not start a phase until the previous phase's acceptance criteria all pass.
2. Do **not** add features, libraries, or pages that this document does not list. If something is unspecified, choose the simplest option and record the choice in `DECISIONS.md` (one line per decision).
3. Everything in "Fixed decisions" (Section 2) is mandatory. Do not substitute libraries.
4. Every phase must end with: `npm run lint`, `npm run test`, `npm run build` all passing, and (from Phase 1) `pytest` passing.
5. There is **no backend**. All code runs in the user's browser. No accounts, no login, no analytics, no network calls except loading Pyodide from the CDN.
6. Users are learners. Prefer simple, readable UI and plain-English text. Never show a raw Python traceback to the user.
7. Keep functions small, comment non-obvious logic, and write tests for every rule in this document.
8. If the Python runtime does not emit a line event for some node's line, that node is simply never highlighted during step-through. This is acceptable; do not work around it.

---

## 1. Product summary

**Input:** Python code typed or pasted by the user, plus optional program input values.

**Outputs:**
1. A **flowchart** using standard textbook symbols, updated live as the user types. Functions and methods each get their own flowchart (tabs).
2. A **step-through animation** that highlights the current flowchart box and the current code line together, shows the call stack, and shows when an error is raised and which `except` block catches it.
3. A **variables table** (global and local variables, including objects, lists, and dictionaries) with changed values highlighted.
4. An **output console** showing what the program printed so far.
5. A **Data flow view**: arrows from where a variable gets its value to where that value is used.
6. A **Classes view**: simple UML-style class diagram (attributes, methods, inheritance).
7. Teacher tools: PNG export, worksheet mode, shareable link, print.

**Supported language:** Python 3 (standard library only).

---

## 2. Fixed decisions

| Area | Decision |
|---|---|
| App type | Static single-page web app, no server |
| Language | TypeScript (strict mode) |
| Build tool | Vite + React 18+ |
| State | Zustand |
| Styling | Plain CSS with CSS variables (`src/styles/`). No Tailwind, no UI kit |
| Code editor | CodeMirror 6 via `@uiw/react-codemirror` + `@codemirror/lang-python` |
| Diagram rendering (all views) | `@xyflow/react` (React Flow) with custom node/edge components |
| Auto layout | `elkjs` (layered). Flowchart and Data flow views: top-to-bottom (`DOWN`). Classes view: bottom-to-top (`UP`, parents above children) |
| Python runtime | Pyodide (npm package `pyodide`) inside a **Web Worker**. The chosen Pyodide version **must run Python 3.11 or newer** (code uses `co_qualname`, `ast.unparse`, `match`) |
| Pyodide assets | Loaded from the jsDelivr CDN; the CDN version in the URL **must equal** the installed npm `pyodide` version. Pin exact versions in `package.json` (no `^`) |
| Analysis code | A pure-Python **package** `python/flowchart_engine/` using only the standard library. No pip packages |
| Image export | `html-to-image` |
| Share links | `lz-string` (compress code into the URL hash) |
| Unit tests (TS) | Vitest + React Testing Library |
| Unit tests (Python) | pytest, run natively on Python 3.11+ (the same package runs unchanged in Pyodide) |
| Hosting | GitHub Pages via GitHub Actions. Vite `base: './'` |

---

## 3. Python language scope

### Fully supported (correct flowchart AND correct trace)
- Assignment (including tuple unpacking), annotated assignment, augmented assignment (`+=`, `-=`, `*=`, `/=`, `//=`, `%=`, `**=`)
- `print(...)`, `input(...)` (including `int(input(...))`, `float(input(...))`, `str(input(...))`)
- `if` / `elif` / `else`, including `if __name__ == "__main__":`
- `while` (with optional `else`), `for` (with optional `else`), nested loops, `break`, `continue`, `pass`
- Functions: `def`, `return`, nested functions, recursion, default arguments, decorators (decorators shown in the tab title), `yield` / `yield from` (generators)
- `try / except / else / finally` (multiple `except` clauses, `except X as e`, bare `except`), `raise`, `assert`
- `with ... as ...` (files and other context managers)
- `match / case` (including guards and the wildcard `_`)
- `del`
- Classes: methods, `__init__`, class and instance attributes, inheritance, `@staticmethod`, `@classmethod`, `@property`
- Expression statements (calls such as `my_list.append(3)`); comprehensions, lambdas, f-strings, and the walrus operator inside expressions (treated as part of the statement text)
- Docstrings (skipped, not drawn)
- Standard-library imports (e.g. `import math`, `import random`): not drawn, but they run normally

### Not supported (must NOT crash)
- `async def`, `await`, `async for`, `async with`: drawn as one gray **"unsupported"** box (when at statement level inside drawn code). `async def` bodies get no tab and no steps.
- Third-party libraries (numpy, pandas, tkinter, requests, etc.): importing one produces the runtime message *"The library 'X' is not available here. Only Python's built-in libraries can be used."*
- Threads, multiprocessing, networking, `exec`/`eval` of dynamic code.

Rule for unsupported statements: one gray box showing the first line of the source text, wired into the flow like a normal statement (one entry, one exit); its body is not drawn. Show a non-blocking yellow banner above the flowchart: *"Some lines use Python features that are not drawn yet (shown in gray)."*

Rule for `global` and `nonlocal`: skipped (no box); they have no runtime effect on flow.

---

## 4. Repository structure

```
flowchart-maker/
├── SPEC.md                      # this document
├── DECISIONS.md                 # agent's recorded decisions
├── README.md                    # how to run, build, test, deploy
├── package.json
├── vite.config.ts
├── tsconfig.json
├── pytest.ini                   # contains: pythonpath = python
├── index.html
├── .github/workflows/deploy.yml
├── python/
│   ├── flowchart_engine/
│   │   ├── __init__.py
│   │   ├── api.py               # the 4 public functions (Section 5), each returns a JSON string
│   │   ├── builder.py           # flowchart graphs (Section 6)
│   │   ├── labels.py            # plain-English labels (6.2)
│   │   ├── errors.py            # friendly syntax errors (6.4)
│   │   ├── tracer.py            # step-through trace (Section 7)
│   │   ├── dataflow.py          # data flow edges (Section 9.12)
│   │   └── classes.py           # class diagram data (Section 9.13)
│   └── tests/
│       ├── test_flowchart.py
│       ├── test_labels.py
│       ├── test_errors.py
│       ├── test_trace.py
│       ├── test_dataflow.py
│       ├── test_classes.py
│       └── golden/              # expected JSON per example program
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── types.ts                 # TypeScript types for the JSON in Section 5
│   ├── store.ts                 # Zustand store
│   ├── examples.ts              # example programs (Section 10)
│   ├── workers/
│   │   ├── pyodide.worker.ts
│   │   └── pythonClient.ts      # main-thread wrapper around the worker
│   ├── components/
│   │   ├── Header.tsx
│   │   ├── CodeEditor.tsx
│   │   ├── InputBox.tsx
│   │   ├── DiagramView.tsx      # hosts Flowchart / Data flow / Classes views + tabs
│   │   ├── nodes/               # StartEndNode, ProcessNode, DecisionNode, IoNode, TryNode, RaiseNode, UnsupportedNode, ClassNode
│   │   ├── edges/               # BackEdge, ErrorEdge, DataEdge, SelfLoopEdge
│   │   ├── StepControls.tsx
│   │   ├── VariablesPanel.tsx
│   │   ├── OutputPanel.tsx
│   │   └── Banner.tsx
│   ├── layout/elkLayout.ts
│   ├── export/exportPng.ts
│   └── styles/
└── tests/                       # Vitest tests
```

**Loading the Python package in the worker:** import every file with Vite's `import.meta.glob('../../python/flowchart_engine/*.py', { query: '?raw', import: 'default', eager: true })`, write each into Pyodide's virtual file system under `/home/pyodide/flowchart_engine/` (`pyodide.FS.mkdirTree` + `pyodide.FS.writeFile`), then run `import sys; sys.path.insert(0, '/home/pyodide'); import flowchart_engine.api as api`.

---

## 5. Data contracts

These JSON shapes are the **only** interface between Python and the UI. Define them in `src/types.ts` and make Python output identical. `api.py` exposes exactly four functions, each returning a JSON **string**:

- `build_flowchart(source) -> str` (5.1)
- `run_trace(source, inputs_json, max_steps) -> str` (5.2)
- `build_dataflow(source) -> str` (5.3)
- `build_classes(source) -> str` (5.4)

### 5.1 Flowchart result

```jsonc
{
  "ok": true,
  "graphs": [
    {
      "id": "main",                     // "main", or the qualified name (see below)
      "kind": "main",                   // "main" | "function" | "method"
      "title": "Main program",          // e.g. "Function: square(x)" or "Method: Dog.speak(self)"
      "nodes": [
        { "id": "n1", "type": "start", "label": "Start", "fullText": "Start", "line": null }
      ],
      "edges": [
        { "id": "e1", "source": "n1", "target": "n2", "label": "", "kind": "normal" }
      ]
    }
  ],
  "hasUnsupported": false
}
```

- `node.type` ∈ `"start" | "end" | "process" | "decision" | "io" | "try" | "raise" | "unsupported"`
- `node.label`: text in the box (max 45 characters; longer text is cut to 44 characters plus `…`); `node.fullText`: the untruncated label (also used for tooltips)
- `node.line`: 1-based source line (`null` for start/end and for the "Finally" marker node)
- `edge.label` ∈ `""`, `"Yes"`, `"No"`, `"Error"`, `"Uncaught error"`
- `edge.kind` ∈ `"normal" | "back" | "error"` (`back` = returns to a loop header; `error` = possible jump when an error is raised)
- Node ids are `n1, n2, ...` in creation order per graph; edge ids are `e1, e2, ...`
- **Graph ids** use the Python qualified name: top-level function `f` → `"f"`; method → `"Dog.speak"`; nested function → `"outer.<locals>.inner"`. The tracer uses the same ids (Section 7).
- The first graph is always `main`. Then one graph per `def`, in source order (methods in the order they appear inside their class).

On a syntax error:

```jsonc
{ "ok": false, "error": { "line": 4, "column": 10, "message": "Line 4: you are missing a colon (:) at the end of this line." } }
```

### 5.2 Trace result

```jsonc
{
  "ok": true,
  "steps": [
    {
      "index": 0,
      "graphId": "main",
      "nodeId": "n2",
      "line": 1,
      "globals": { "number": "7" },      // display strings (see 7.6)
      "locals":  null,                   // null in the main program; otherwise the top frame's local variables
      "changed": { "globals": ["number"], "locals": [] },
      "stdout": "Enter a number: 7\n",   // everything printed so far
      "callStack": ["main"],             // e.g. ["main", "factorial(n=3)", "factorial(n=2)"]
      "caught": null                     // e.g. "ZeroDivisionError" on the first step after that error was raised
    }
  ],
  "truncated": false,                    // true if stopped at max_steps
  "error": null                          // or { "line": 3, "message": "..." } for an uncaught runtime error
}
```

A step means **"the program is about to execute this line"**: `globals`, `locals`, and `stdout` are the state *before* that line runs. The UI shows the hint *"Highlighted box = the line about to run."*

If the source has a syntax error, `run_trace` returns the same error shape as 5.1.

### 5.3 Data flow result

```jsonc
{
  "ok": true,
  "graphs": [
    { "id": "main",
      "edges": [ { "id": "d1", "source": "n2", "target": "n5", "variable": "total" } ] }
  ]
}
```

`source` and `target` are node ids from the flowchart graph with the same `id`. `source == target` is allowed (a statement that uses the value it set in a previous loop round).

### 5.4 Classes result

```jsonc
{
  "ok": true,
  "classes": [
    {
      "name": "Dog",
      "line": 9,
      "bases": ["Animal"],
      "attributes": [ { "name": "name", "origin": "instance" } ],   // origin: "class" | "instance"
      "methods": [ { "name": "speak", "params": ["self"], "kind": "method" } ]  // kind: "method"|"static"|"classmethod"|"property"
    }
  ],
  "relations": [
    { "from": "Dog", "to": "Animal", "kind": "inherits", "label": "" },
    { "from": "Garage", "to": "Car", "kind": "has", "label": "car" }
  ]
}
```

---

## 6. Flowchart builder (`builder.py`, `labels.py`, `errors.py`)

### 6.0 Validation first
1. `tree = ast.parse(source)`.
2. Then `compile(tree, "<student>", "exec")` to catch errors the parser accepts but Python rejects (`break` outside a loop, `continue` outside a loop, `return` outside a function).
3. Convert any `SyntaxError` with the table in 6.4.

### 6.1 Algorithm

Use a recursive builder with this state: a `loop_stack` (entries: loop header node id + list of `breaks`), a `try_stack` (entries: `TryContext` with a list `error_sources`), and a list `uncaught_sources` for the current graph. Keep a list of **pending exits**: `(node_id, edge_label)` pairs that still need to be connected to whatever comes next.

```
build_block(statements, incoming_exits) -> outgoing_exits
  for each statement in statements:
      if incoming_exits is empty: stop (the rest is unreachable code; do not draw it)
      incoming_exits = build_statement(statement, incoming_exits)
  return incoming_exits
```

"Connect" means: add an edge from every pending exit to the new node, using the pending exit's label and `kind="normal"`.

`build_statement` rules:

| Statement | Behaviour |
|---|---|
| Simple statement (assign, augassign, annassign, expression, `pass`, `del`, print, input, yield) | One node (`process`, or `io` per 6.3). Connect incoming. Return `[(node, "")]` |
| Docstring (expression statement that is just a string constant), `import`, `from ... import`, `global`, `nonlocal` | Skipped (no node). Return `incoming` unchanged |
| `if` | `decision` node D. Connect incoming to D. `then_exits = build_block(body, [(D,"Yes")])`. If `orelse`: `else_exits = build_block(orelse, [(D,"No")])`, else `else_exits = [(D,"No")]`. Return `then_exits + else_exits`. (`elif` is an `If` nested in `orelse`: no special case) |
| `while` | `decision` node D (loop header). Connect incoming to D. Push `(D, breaks=[])` on `loop_stack`. `body_exits = build_block(body, [(D,"Yes")])`. Connect `body_exits` to D with `kind="back"`. Pop. If `orelse`: `exits = build_block(orelse, [(D,"No")]) + breaks`, else `exits = [(D,"No")] + breaks`. Return `exits` |
| `for` | Identical to `while`; D's label follows 6.2 |
| `break` | `process` node "Break out of the loop". Connect incoming. Append `(node,"")` to the current loop's `breaks`. Return `[]` |
| `continue` | `process` node "Skip to the next round". Connect incoming. Add an edge from it to the current loop header with `kind="back"`. Return `[]` |
| `return` | `process` node "Return <value>" (or "Return"). Connect incoming. Add an edge to this graph's End node. Return `[]` |
| `raise` | `raise` node "Raise <exception>" (bare `raise` → "Raise again"). Connect incoming. Register the node as an **error source** (see below). Return `[]` |
| `assert cond[, msg]` | `decision` node D "Assert: cond?". Connect incoming. Create `raise` node R "Raise AssertionError"; add edge D→R labeled `No`; register R as an error source; R has no exits. Return `[(D,"Yes")]` |
| `with items` | One `process` node labeled `With <first item expression> as <name>` (omit ` as <name>` if absent; extra items go into `fullText` only). Tooltip/`fullText` explains: "…(cleanup happens automatically when the block ends)". Connect incoming. Return `build_block(body, [(node,"")])` |
| `try` | See **Try rules** below |
| `match subject` | `process` node M "Match <subject>". Connect incoming to M. Chain the cases: for case *c_i*: if its pattern is the wildcard `_` with no guard, create a `process` node "Default case" (`_`); otherwise a `decision` node "Case <pattern>?" (with a guard: "Case <pattern> if <guard>?"). Incoming of the first case is `[(M,"")]`; incoming of every later case is `[(C_{i-1},"No")]`. Case body: `build_block(body_i, [(C_i,"Yes")])` (for the wildcard node the incoming label is `""`). Return all case-body exits; if the last case is not the wildcard, also include `[(C_last,"No")]` |
| `def` / `async def` / `class` | **Not drawn** in the graph that contains them (return `incoming` unchanged). `def` builds its own graph (see below). A `class` builds a graph for each method; class-body statements are not drawn (they appear in the Classes view) |
| Anything else (e.g. `async for`, `async with`, `await` at statement level) | `unsupported` node, label = first source line (truncated). Return `[(node,"")]` |

**Error sources and error edges.** `add_error_source(node)`: if `try_stack` is non-empty, append the node to `try_stack[-1].error_sources`; otherwise append it to `uncaught_sources`.

**Try rules** for `T = Try(body, handlers, orelse, finalbody)`:
1. Create a `try` node TN (label "Try", line = `T.lineno`). Connect incoming to TN.
2. Push a `TryContext`; register TN as one of its error sources. `body_exits = build_block(T.body, [(TN,"")])`. Pop the context.
3. `normal_exits = build_block(T.orelse, body_exits)` if `orelse` exists, else `body_exits`.
4. If `finalbody` exists, create a `process` node F labeled "Finally (always runs)" with `line = null` (created **before** handling the handlers, so edges can target it).
5. Handler chain. The *error target* for the context's error sources is the first handler node H_1 (or F if there are no handlers, or the node created for a bare `except`). For each handler *h_i*:
   - Typed handler (`except X` / `except (X, Y) as e`): `decision` node H_i, line = `h_i.lineno`, label "Error is X?" (tuple types: "Error is X or Y?"). Chain: H_i's incoming is `[(H_{i-1},"No")]`; for the first handler there is no normal incoming (only error edges, next point).
   - Bare `except`: a `process` node H_i "Any error", line = `h_i.lineno`; incoming is `[(H_{i-1},"No")]` (none if first).
   - Body: `h_exits_i = build_block(h_i.body, [(H_i,"Yes")])` (for the bare node use `[(H_i,"")]`).
   - After creating H_1, for every node in the context's `error_sources` add an edge to H_1 with `kind="error"` and `label="Error"`. If there are no handlers, add those error edges to F instead.
6. If there is no bare `except` and at least one typed handler: the last handler's `No` branch is unhandled. Create a `raise` node U "Error not handled here", with edge `(H_last → U)` labeled `No`. If `finalbody` exists, add an edge U→F (`kind="error"`, label "Error"). Otherwise register U as an error source in the **enclosing** context (the `try_stack` after popping), so it propagates outward.
7. Join: `after = normal_exits + all h_exits_i`. If F exists: connect `after` to F, then `final_exits = build_block(finalbody, [(F,"")])` and return `final_exits`. Otherwise return `after`.

Limitation to document in `README.md` and `DECISIONS.md`: with `finally`, the chart shows an unhandled error flowing through the finally block and then continuing; the step-through shows what really happens. `return`/`break`/`continue` inside `try` with `finally` are drawn without a detour through the finally block.

**Graph construction:**
- `main` graph: `Start` node, `exits = build_block(module.body, [(start,"")])`, `End` node; connect `exits` to End; connect every node in `uncaught_sources` to End with `kind="error"`, `label="Uncaught error"`.
- Function/method graph: `Start: <name>(<params>)` and `End: <name>` (for methods, `<name>` is `Class.method`), same procedure on the function body. Parameters are written as in the source signature without defaults and annotations (`self, name, balance`). Decorators go in the title: `Function: square(x)  @cache`.
- Nested functions and classes inside functions get their own graphs with `<locals>` qualified ids. Classes nested in classes: qualified as `Outer.Inner.method`.
- `async def` functions get no graph.
- `main` is always the first graph, even if the module body is only definitions (it then shows Start → End).

### 6.2 Plain-English labels

All expressions are rendered with `ast.unparse`.

| Source | Node type | Label |
|---|---|---|
| `x = expr` / `x: int = expr` | process | `Set x to expr` |
| `a, b = 1, 2` | process | `Set a, b to 1, 2` |
| `lst[i] = v` / `obj.attr = v` | process | `Set lst[i] to v` / `Set obj.attr to v` |
| `x += e` | process | `Add e to x` |
| `x -= e` | process | `Subtract e from x` |
| `x *= e` | process | `Multiply x by e` |
| `x /= e` | process | `Divide x by e` |
| `x //= e` | process | `Divide x by e (whole number)` |
| `x %= e` | process | `Set x to the remainder of x ÷ e` |
| `x **= e` | process | `Raise x to the power e` |
| `pass` | process | `Do nothing` |
| `del a, b` | process | `Delete a, b` |
| expression call, e.g. `lst.append(3)` | process | `Run lst.append(3)` |
| `yield v` / `yield from v` | process | `Yield v` / `Yield from v` |
| `print(a, b)` | io | `Print a, b` (arguments as source text, so `print("Hi")` → `Print "Hi"`) |
| `x = input("...")` | io | `Read input into x` |
| `x = int(input("..."))` | io | `Read input into x (whole number)` |
| `x = float(input("..."))` | io | `Read input into x (decimal number)` |
| `input()` used in any other way | io | `Read input` |
| `if cond` / `elif cond` / `while cond` | decision | `cond?` |
| `for v in it` | decision | `Is there a next v in it?` |
| `assert cond` | decision | `Assert: cond?` |
| `try` | try | `Try` |
| `except X` | decision | `Error is X?` |
| bare `except` | process | `Any error` |
| `raise X(...)` | raise | `Raise X(...)` |
| `with open(p) as f` | process | `With open(p) as f` |
| `match s` | process | `Match s` |
| `case p` | decision | `Case p?` |
| `case _` | process | `Default case` |
| `break` / `continue` | process | `Break out of the loop` / `Skip to the next round` |
| `return e` | process | `Return e` |
| unsupported statement | unsupported | first source line |
| start / end | start / end | `Start` / `End` (functions: `Start: name(params)` / `End: name`) |

Edge labels: only decision nodes' outgoing edges carry `Yes`/`No`; error edges carry `Error` or `Uncaught error`; all others have `""`.

Truncation: if a label is longer than 45 characters, `label` = first 44 characters + `…` and `fullText` holds the full label; otherwise `fullText` equals `label`.

### 6.3 Which nodes are `io`
A statement is `io` if it is (a) an expression statement that is a call to `print`, or (b) an `Assign`/`AnnAssign` whose value is a call to `input`, or a call to `int`/`float`/`str` whose first argument is a call to `input`. Everything else is `process` (unless another table row says otherwise).

### 6.4 Friendly syntax errors

Convert `SyntaxError` / `IndentationError` using this table (match on the exception message, in this order). `N` = the error's line number.

| Python message contains | Friendly message |
|---|---|
| `expected ':'` | `Line N: you are missing a colon (:) at the end of this line.` |
| `unterminated string literal` or `unterminated triple-quoted` | `Line N: a quote mark was opened but never closed.` |
| `was never closed` | `Line N: a bracket ( [ { was opened but never closed.` |
| `unmatched` | `Line N: there is an extra closing bracket on this line.` |
| `expected an indented block` | `Line N: this line must be indented (moved right) because the line above ends with a colon.` |
| `unexpected indent` / `unindent does not match` / `IndentationError` | `Line N: this line is indented incorrectly. Check the spaces at the start of the line.` |
| `expected 'except' or 'finally' block` | `Line N: a try block must be followed by an except or finally block.` |
| `Maybe you meant '=='` | `Line N: to compare two values use == (two equal signs). A single = stores a value.` |
| `'break' outside loop` | `Line N: break can only be used inside a for or while loop.` |
| `'continue' not properly in loop` | `Line N: continue can only be used inside a for or while loop.` |
| `'return' outside function` | `Line N: return can only be used inside a function.` |
| anything else | `Line N: Python could not understand this line.` |

Never include raw exception text in the user-facing message.

---

## 7. Tracer (`tracer.py`)

`run_trace(source, inputs_json, max_steps)`:

1. Validate with 6.0. If it fails, return the error shape from 5.1.
2. Build the flowchart graphs and a lookup `(graphId, line) -> nodeId`. If several nodes share a line, use the one with the lowest id.
3. `code = compile(source, "<student>", "exec")`. The filename `<student>` is how the tracer ignores all non-user code.
4. Replace `sys.stdout` with an `io.StringIO`. Replace the built-in `input` with a function that pops the next value from the `inputs` list (the "Program input" lines; blank lines preserved), appends `prompt + value + "\n"` to the captured stdout, and returns the value. If the list is empty it raises `EOFError`, reported as: *"The program asked for input, but no more input values were given. Add more lines in the Program input box."*
5. Install `sys.settrace` with a global trace function that returns a local trace function **only** for frames whose `co_filename == "<student>"`.
6. On each `"line"` event:
   - `graphId = "main"` if `frame.f_code.co_qualname == "<module>"`; otherwise `frame.f_code.co_qualname`. If `graphId` is not a known graph id (class bodies, lambdas, comprehensions, `async` functions), or there is no node for `(graphId, line)`: **emit no step**.
   - Snapshot variables (7.6) and compute `changed`: compare with the previous step's dicts. If the previous step was in a different frame, `changed.locals` lists **all** local names.
   - Build `callStack` (7.7).
   - `caught`: see item 7.
   - Append the step. If `len(steps) >= max_steps`: set `truncated = true` and raise an internal `StopTrace` exception.
7. On each `"exception"` event in a `<student>` frame, remember the exception's class name as `pending_exception`. The **next emitted step** gets `caught = pending_exception`, then `pending_exception` is cleared. (The UI uses this to say which error was raised.)
8. Execute `exec(code, {"__name__": "__main__"})` inside `try/finally`; always restore `sys.settrace(None)`, `sys.stdout`, and the original `input`.
9. Uncaught runtime errors (other than `StopTrace` and the `EOFError` above) are returned as `error`: `"<ErrorName> on line N: <message>"` (e.g. `ZeroDivisionError on line 5: division by zero`). Exception: `ModuleNotFoundError` → *"The library 'X' is not available here. Only Python's built-in libraries can be used."* Steps recorded so far are still returned.
10. Default `max_steps` = **5000**. When `truncated` is true the UI shows: *"Stopped after 5000 steps. Your program may be stuck in an endless loop."*

### 7.6 Variable snapshots and display strings
- For the **top frame**: if `graphId == "main"` then `locals = null` and `globals` = filtered `frame.f_globals`; otherwise `locals` = filtered `frame.f_locals` and `globals` = filtered `frame.f_globals` of the same frame.
- Filtering: exclude names starting with `_`, and values that are modules, functions, methods, built-in functions, or classes.
- Display string: use a `reprlib.Repr` instance with `maxlevel=3, maxlist=10, maxdict=8, maxtuple=8, maxset=8, maxstring=40, maxother=60`, then cut the result to 80 characters (end with `…`).
- **User-defined objects** (the value's class is defined in `__main__`, and the class does not define its own `__repr__`): display `ClassName(field1=value1, field2=value2)` using `vars(obj)`, each field value formatted with the same `reprlib.Repr` and cut to 20 characters; whole string cut to 80 characters.

### 7.7 Call stack
Walk the frame chain from the current frame to the outermost; keep only frames with `co_filename == "<student>"` whose graph id is known. Outermost first. Entry for the module: `"main"`. Entry for a function: `name(arg=value, ...)` using the first `co_argcount + co_kwonlyargcount` variables, omitting an argument named `self` or `cls`, each value cut to 20 characters. Use the **short** function name (not the qualified name) for display, but prefix methods with their class: `BankAccount.deposit(amount=50)`.

---

## 8. Worker protocol

`pyodide.worker.ts` loads Pyodide once, loads the Python package (Section 4), and answers messages. `pythonClient.ts` wraps it in Promises. Every message carries a numeric `id` that is echoed in the reply.

| Request | Reply |
|---|---|
| `{ type: "init" }` | `{ type: "ready" }` or `{ type: "initError", message }` |
| `{ type: "analyze", source }` | `{ type: "analyzeResult", result: <5.1> }` |
| `{ type: "classes", source }` | `{ type: "classesResult", result: <5.4> }` |
| `{ type: "dataflow", source }` | `{ type: "dataflowResult", result: <5.3> }` |
| `{ type: "trace", source, inputs, maxSteps }` | `{ type: "traceResult", result: <5.2> }` |

Rules:
- Show a full-width loading state *"Getting ready… (first load takes a few seconds)"* until `ready`.
- After each edit (400 ms debounce) send `analyze` and `classes`. Send `dataflow` only while the Data flow view is selected (and again after each edit while it stays selected).
- A new request of a type supersedes the older one of that type; ignore stale replies (compare ids).
- **Watchdog:** if `trace` does not reply within 10 seconds, terminate the worker, create a new one, re-initialise, and show *"Your program took too long to run, so it was stopped."*
- If Pyodide fails to load (offline), show *"Could not load the Python engine. Please check your internet connection and reload the page."*

---

## 9. User interface specification

### 9.1 Layout (desktop, minimum width 1024px)

```
┌───────────────────────────────────────────────────────────────┐
│ Header: [Flowchart Maker]   [Examples ▾]      [Export ▾] [?]   │
├──────────────────────────┬────────────────────────────────────┤
│ Code editor              │ Banner (only when needed)           │
│ (top ~65%)               │ Graph tabs        View: Flowchart|Data flow|Classes │
│                          │ Diagram canvas                      │
│                          │ ┌ Step controls bar ───────────────┐│
│                          │ │ ▶ Run ⏮ ◀ ▶ ⏯ Speed  Step 3/12   ││
├──────────────────────────┤ └──────────────────────────────────┘│
│ Program input            ├──────────────────┬─────────────────┤
│ (bottom ~35%, textarea)  │ Variables + stack│ Output console  │
└──────────────────────────┴──────────────────┴─────────────────┘
```

- Left column 40%, right column 60%, fixed divider (no drag in v1).
- Below 1024px width, stack vertically: editor, input, diagram, controls, variables, output.
- Minimum font size 16px for body text, 15px for code, 14px in flowchart boxes. High contrast (WCAG AA).

### 9.2 Header
- App name on the left.
- **Examples** dropdown, grouped: *Basics* (1–6), *Algorithms* (7–8), *Functions* (9–10), *Error handling and files* (11–13), *Classes* (14–15). An example appears in the dropdown only after the phase that supports it is complete (Section 10). Selecting one replaces the editor code and the Program input text; if the editor contains code that differs from every example, first show a confirm dialog *"Replace your code with this example?"* (Replace / Cancel).
- **Export** dropdown: *Download flowchart as PNG* (Phase 3); *Print* and *Copy share link* (Phase 9).
- **?** button (Phase 10): modal with a short "How to use" text.

### 9.3 Code editor
- CodeMirror 6, Python highlighting, line numbers, 4-space indentation, no autocomplete popup.
- Default content on first load: Example 1 with its sample input.
- Edits trigger analysis after a **400 ms debounce**.
- The active step's or clicked node's source line gets a full-width yellow highlight (CodeMirror `StateField` + `Decoration.line`). Clicking a node scrolls the editor to that line; clicking a code line highlights the first node with that line (switching graph tab if needed).

### 9.4 Flowchart view
- React Flow with `nodesDraggable={false}`, `nodesConnectable={false}`, zoom/pan enabled, min zoom 0.2, max zoom 2, no minimap, zoom controls bottom-left. Call `fitView` whenever a different graph is shown or the graph changes.
- ELK layered layout: `elk.direction: "DOWN"`, orthogonal edge routing, fixed-side ports, node spacing 50, layer spacing 60, edge-to-edge spacing 14, edge-to-node spacing 20, model order preserved.
- Node sizes (px): start/end 120×44; process 220×56; io 220×56; decision 220×100; try 110×40; raise 220×56; unsupported 220×56. Text centered, wraps to 2 lines (3 for decision), font 14px.
- Shapes and colors:

| Type | Shape | Fill | Border |
|---|---|---|---|
| start | Pill | `#d1fae5` | `#059669` |
| end | Pill | `#fee2e2` | `#dc2626` |
| process | Rectangle | `#dbeafe` | `#2563eb` |
| io | Parallelogram | `#ede9fe` | `#7c3aed` |
| decision | Diamond | `#fef3c7` | `#d97706` |
| try | Rounded rectangle, dashed border | `#f3f4f6` | `#6b7280` |
| raise | Rectangle | `#fee2e2` | `#b91c1c` |
| unsupported | Rectangle, dashed border | `#e5e7eb` | `#6b7280` |

  Draw shapes with inline SVG inside each custom node (diamond and parallelogram via `polygon`).
- Handles: every node has `north`, `south`, `east`, and `west` handles matching ELK's fixed-side ports.
- Edge routing:
  - Normal edge: source `south` → target `north`.
  - Decision `Yes` edge: source `south`. Decision `No` edge: source `east`. Both go to the target's `north`.
  - `back` edge: source `west` of the source node → target `west` of the loop header.
  - `error` edge: dashed red (`#dc2626`), source `east` of the source node → target `north`, label `Error` or `Uncaught error` (13px, white pill background, placed on the longest segment).
  - Custom edge drawn from ELK's orthogonal route points with 8px rounded corners and an arrowhead at the end; `Yes`/`No` labels bold 13px with white pill background, placed on the first segment ~16px outside the decision border. Edges are drawn **behind** nodes.
- Acceptance rule for edges: in examples 1–8 no edge may pass through a node box; in examples 9–15 every node's text must remain fully readable.
- **Step states** (during step-through): active node = 4px red border `#ef4444` plus soft red glow; visited node = 8% black overlay; unvisited = normal. **Active edge**: any edge from the previous step's node to the current node (same graph) is drawn red `#ef4444`, 3px (for `error` edges stays dashed).
- **Follow active node:** when stepping, if the active node is not fully inside the viewport, pan to center it (React Flow `setCenter`, 300 ms, keep current zoom).
- Tooltip (native `title`) on each node shows `fullText`.
- On a syntax error: keep showing the last good diagram at 40% opacity, show a red banner with the friendly message, and underline the error line in the editor (red wavy underline).
- Empty editor: centered hint *"Type or paste some Python code on the left, or pick an Example from the top bar."*

### 9.5 Step controls
Buttons: **▶ Run** (runs the trace, jumps to step 1), **⏮ Reset**, **◀ Back**, **Next ▶**, **⏯ Auto-play/Pause**, **Speed** select (0.5×, 1×, 2×, 3×; base interval 800 ms per step), and the text *"Step 3 of 12"*. Under the bar: *"Highlighted box = the line about to run."* On a step whose `caught` is not null, show in red: *"<ErrorName> was raised — jumping to the matching except block."* (if no matching handler exists, the next step simply shows the error in the Output panel).

Rules:
- Back/Next/Auto-play are disabled until Run has produced a trace.
- Editing the code **clears the trace**.
- At the last step Next is disabled and Auto-play stops; show *"Program finished."* in the Output panel footer when there is no error.
- During stepping, when `graphId` changes (a function call or return), switch to that graph's tab automatically.
- Controls are disabled in the Classes view.
- Keyboard shortcuts (only when focus is NOT inside the editor or input box): `→` Next, `←` Back, `Space` play/pause, `R` reset. `Ctrl/Cmd+Enter` inside the editor = Run.

### 9.6 Program input box
Plain textarea. Label: *"Program input (one value per line, used when your program asks for input)"*. Not persisted.

### 9.7 Variables panel and call stack
- Top line: the **call stack** as breadcrumb text, e.g. `main › factorial(n=3) › factorial(n=2)`.
- Section **Local variables** (shown only when `locals` is not null) and section **Global variables**. Each is a two-column table (Name, Value) sorted alphabetically. Names in `changed` get a yellow background that fades over 800 ms. Empty state: *"No variables yet."*
- Values are the display strings from 7.6 in a monospace font; long values wrap.

### 9.8 Output panel
Monospace; shows the current step's `stdout`. Runtime errors appear below in red; the truncation message appears below in amber.

### 9.9 Export PNG
Use `html-to-image` `toPng` on the React Flow viewport of the **currently shown** graph, pixel ratio 2, white background, file name `flowchart.png`. Fit the viewport first so the whole graph is captured; exclude controls and banners.

### 9.10 Accessibility
Every button has a text label or `aria-label`; all controls are keyboard reachable; focus outlines are visible; color is never the only signal (Yes/No labels exist; the active node has a thicker border; error edges are dashed).

### 9.11 Graph tabs and view switcher
- **Graph tabs** (above the canvas) list graph titles in order (*Main program*, then functions/methods). Hidden when there is only one graph.
- **View switcher** (right of the tabs): *Flowchart* | *Data flow* | *Classes*. The *Classes* option is shown only when the code defines at least one class. In the Classes view the graph tabs are hidden.

### 9.12 Data flow view
Shows the **same nodes and layout** as the Flowchart view of the selected graph, with:
- control-flow edges drawn light gray (30% opacity), no labels;
- **data edges**: one colored curved (`default` bezier) edge per `(definition node → use node, variable)` pair from the `dataflow` result, 2px, labeled with the variable name. Self edges (`source == target`) are drawn as a small loop arc on the right side of the node.
- Colors: take the variable names used in the graph, sort alphabetically, and assign this palette cyclically: `#2563eb, #dc2626, #059669, #d97706, #7c3aed, #db2777, #0891b2, #65a30d`.
- A dropdown **"Show variable:"** (default *All variables*) filters the data edges to one variable.
- A one-line explanation under the canvas: *"An arrow goes from where a value is set to where that value is used."*
- Step highlighting (active node, visited nodes) works exactly as in the Flowchart view.

**Computation (`dataflow.py`)**, per graph, over the flowchart graph's nodes and **all** its edges (normal, back, and error):
1. For each node compute `defs` and `uses` (sets of variable names) from its own statement only (for decision nodes, the test/iterable/subject expression only):
   - Assign/AnnAssign (with value): defs = names in targets (tuples and starred included); uses = all `Name` loads in the value and in the target's subscripts/attributes.
   - Subscript or attribute target (`a[i] = v`, `obj.x = v`): `uses` includes the base name; `defs` includes the base name for subscripts, and the dotted name `obj.x` for attributes (and a `Load` of `obj.x` counts as a use of `obj.x`).
   - AugAssign: use **and** def of the target.
   - `for` node: defs = loop target names; uses = iterable's names.
   - `with` node: defs = `as` names; uses = context expression names.
   - Typed `except ... as e` node: defs = `{e}`.
   - `case` node: defs = capture-pattern names; uses = guard names. `match` node: uses = subject names.
   - Expression statement: uses = all `Name` loads. If it is a call `name.method(...)` where `method` ∈ `{append, extend, insert, remove, pop, clear, sort, reverse, add, discard, update, setdefault, popitem, appendleft, popleft}`, also def of `name` (a mutation).
   - `return`, `raise`, `assert`, `yield`, `del`: uses only.
   - Function `Start` node: defs = parameter names.
2. Keep only variable names that are **defined somewhere in this graph** (this drops `print`, `len`, class names, etc.).
3. Reaching definitions: worklist algorithm. `GEN[n]` = `(n, v)` for each `v` in `defs[n]`. `KILL[n]` = all other definitions of the same variable, **except** when the definition is a mutation (mutations kill nothing). `OUT = GEN ∪ (IN − KILL)`; `IN[n]` = union of `OUT` of predecessors; iterate to a fixed point.
4. For each node `U` and each variable `v` in `uses[U]`, for each definition `(D, v)` in `IN[U]`, emit one edge `D → U` with `variable = v` (de-duplicated).
5. Only links inside one graph are produced (a global read inside a function is not linked).

### 9.13 Classes view
- One **ClassNode** per class: width 240px, three compartments separated by lines: class name (bold, centered; bases shown below it as `(Animal)`), attributes (one per line; class-level attributes underlined), methods (one per line as `name(params)`; `@staticmethod` → prefix `static `, `@classmethod` → prefix `class `, `@property` → suffix ` [property]`). Monospace 13px. Fill `#ffffff`, border `#374151`.
- Edges: `inherits` = solid line with a hollow triangle arrowhead pointing at the base class (draw via a custom SVG marker); `has` = solid line with an open arrowhead and the attribute name as label.
- Layout: dagre `rankdir: "BT"`, `nodesep: 60`, `ranksep: 80`.
- Clicking a class scrolls the editor to its `line`.

**Computation (`classes.py`):** for each `ClassDef` anywhere in the module: `bases` = unparsed base expressions; `attributes` = class-body assignments (origin `class`) plus every `self.<name> = ...` assignment in any method (origin `instance`), unique, in order of first appearance; `methods` = the `FunctionDef`s directly in the class body with their parameter names and a `kind` derived from decorators. `inherits` relations connect a class to each base that is another user-defined class. A `has` relation is added for `self.<name> = ClassName(...)` when `ClassName` is a user-defined class (label = `<name>`). No `async` classes/methods handling is needed.

---

## 10. Built-in examples

Store them in `src/examples.ts` with the sample program input shown. An example is added to the dropdown when its phase is complete.

**1. Even or odd** (Phase 3; input: `7`)
```python
number = int(input("Enter a number: "))
if number % 2 == 0:
    print("Even")
else:
    print("Odd")
```

**2. Sum of 1 to N** (Phase 3; input: `5`)
```python
n = int(input("Enter N: "))
total = 0
for i in range(1, n + 1):
    total = total + i
print("Sum is", total)
```

**3. Factorial with while** (Phase 3; input: `5`)
```python
n = int(input("Enter a number: "))
result = 1
while n > 1:
    result *= n
    n -= 1
print("Factorial is", result)
```

**4. Prime number check** (Phase 3; input: `7`)
```python
n = int(input("Enter a number: "))
is_prime = n > 1
for i in range(2, n):
    if n % i == 0:
        is_prime = False
        break
if is_prime:
    print("Prime")
else:
    print("Not prime")
```

**5. Largest of three** (Phase 3; input: `4`, `9`, `6` on separate lines)
```python
a = int(input("First: "))
b = int(input("Second: "))
c = int(input("Third: "))
if a >= b and a >= c:
    largest = a
elif b >= c:
    largest = b
else:
    largest = c
print("Largest is", largest)
```

**6. Countdown** (Phase 3; no input)
```python
count = 5
while count > 0:
    print(count)
    count -= 1
print("Liftoff!")
```

**7. Bubble sort** (Phase 3; no input)
```python
numbers = [5, 2, 9, 1]
n = len(numbers)
for i in range(n - 1):
    for j in range(n - 1 - i):
        if numbers[j] > numbers[j + 1]:
            temp = numbers[j]
            numbers[j] = numbers[j + 1]
            numbers[j + 1] = temp
print("Sorted:", numbers)
```

**8. Binary search** (Phase 3; input: `7`)
```python
numbers = [1, 3, 5, 7, 9, 11]
target = int(input("Search for: "))
low = 0
high = len(numbers) - 1
found = -1
while low <= high:
    mid = (low + high) // 2
    if numbers[mid] == target:
        found = mid
        break
    elif numbers[mid] < target:
        low = mid + 1
    else:
        high = mid - 1
print("Found at index", found)
```

**9. Function example** (Phase 5; no input)
```python
def square(x):
    return x * x

total = 0
for i in range(1, 4):
    total += square(i)
print(total)
```

**10. Recursive factorial** (Phase 5; input: `4`)
```python
def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

number = int(input("Enter a number: "))
print("Factorial is", factorial(number))
```

**11. Safe division with try/except** (Phase 6; input: `10` and `0` on separate lines)
```python
try:
    a = int(input("Numerator: "))
    b = int(input("Denominator: "))
    result = a / b
except ValueError:
    print("Please enter whole numbers only")
except ZeroDivisionError:
    print("Cannot divide by zero")
else:
    print("Result is", result)
finally:
    print("Done")
```

**12. Writing and reading a file** (Phase 6; no input)
```python
with open("notes.txt", "w") as f:
    f.write("Hello\n")
    f.write("World\n")

with open("notes.txt") as f:
    for line in f:
        print(line.strip())
```

**13. Day type with match** (Phase 6; input: `Sunday`)
```python
day = input("Enter a day: ")
match day:
    case "Saturday" | "Sunday":
        print("Weekend")
    case "Monday":
        print("Start of the week")
    case _:
        print("Weekday")
```

**14. Bank account class** (Phase 7; no input)
```python
class BankAccount:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount):
        self.balance += amount

    def withdraw(self, amount):
        if amount > self.balance:
            raise ValueError("Not enough balance")
        self.balance -= amount


account = BankAccount("Asha", 100)
account.deposit(50)
try:
    account.withdraw(500)
except ValueError:
    print("Withdrawal failed")
print(account.balance)
```

**15. Inheritance** (Phase 7; no input)
```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."


class Dog(Animal):
    def speak(self):
        return "Woof"


pets = [Animal("Generic"), Dog("Rex")]
for pet in pets:
    print(pet.name, "says", pet.speak())
```

---

## 11. Phases and acceptance criteria

### Phase 0 — Project scaffold
**Build:** Vite + React + TypeScript (strict) with all Section 2 dependencies installed (pinned), ESLint, Prettier, Vitest, `pytest.ini`, the folder structure from Section 4 (empty placeholders allowed), the static two-pane layout from 9.1 with placeholder text, and the GitHub Pages deploy workflow.
**Accept when:**
- `npm run dev` shows the layout; `npm run lint`, `npm run test`, `npm run build` pass.
- Pushing to `main` deploys to GitHub Pages and the page loads (assets work with `base: './'`).
- `README.md` documents run/build/test/deploy.

### Phase 1 — Python engine, core statements (no UI)
**Build:** `flowchart_engine` with `build_flowchart` for: simple statements, `if/elif/else`, `while`, `for`, `break`, `continue`, `pass`, docstring/import/global skipping, unsupported boxes, labels (6.2 rows for those statements), friendly errors (6.4), validation (6.0). Pytest tests.
**Accept when:**
- `pytest` passes, with golden-JSON tests for examples 1–8 (the agent generates the golden files; a human reviews that each graph matches the textbook shape of the program).
- Tests cover every label row and every error row implemented in this phase, `while-else`, `for-else`, nested `if` in loops, unreachable code after `break`, `break` outside a loop (friendly error), unsupported statements, skipped `import`.
- A 200-line program builds in under 200 ms natively.

### Phase 2 — Live flowchart in the browser
**Build:** Pyodide worker + client (Section 8: `init`, `analyze`), CodeMirror editor, React Flow canvas with custom nodes, dagre layout, debounce, loading and error states (9.3, 9.4, 9.11 graph tabs hidden for one graph).
**Accept when:**
- Typing updates the flowchart within about 1 second after the pause in typing.
- Examples 1–8 render correctly (shapes, colors, Yes/No labels, loop back-edges; no edge passes through a node).
- Syntax errors show the friendly message and keep the last good chart dimmed; offline load failure shows the Section 8 message.
- Vitest covers the store, the dagre layout function (finite positions, no overlapping nodes), and the client's stale-reply handling.

### Phase 3 — Learner-friendly polish and export
**Build:** Examples dropdown with examples 1–8 (9.2), click-node ↔ highlight-line (9.3), unsupported banner, empty-state hint, PNG export (9.9), tooltips.
**Accept when:**
- All 8 examples load from the dropdown and render.
- Clicking any node highlights and scrolls to its line, and vice versa.
- The exported PNG of example 5 contains the complete flowchart.

### Phase 4 — Step-through, variables, output (programs without functions or classes)
**Build:** `run_trace` for the module level (Section 7 items 1–6 and 8–10, 7.6; `callStack` is always `["main"]`), worker `trace` message with watchdog, step controls (9.5, including *follow active node*), input box, Variables panel (globals only), Output panel.
**Accept when:**
- Example 2 with input `5`: the `for` decision node is active 6 times, the body node 5 times, final output `Sum is 15`.
- Example 4 with input `9` leaves the loop via the `break` node after `i = 3`; with `7` it runs all iterations and prints `Prime`.
- Example 7 shows the list changing in the Variables panel as swaps happen.
- Back/Next/Auto-play/Reset/Speed/keyboard shortcuts behave exactly as in 9.5.
- `while True: pass` ends with the "Stopped after 5000 steps" message and the UI stays responsive.
- `sum(range(10**10))` triggers the 10-second watchdog message and the app recovers.
- Missing input shows the `EOFError` message; `1/0` shows `ZeroDivisionError on line N: division by zero` and still shows earlier steps; `import numpy` shows the "library is not available" message.
- pytest covers `changed`, truncation, input handling, and error handling.

### Phase 5 — Functions, recursion, generators
**Build:** Function graphs (6.1 "Graph construction", `return`, nested functions, decorators in title, `yield` labels), graph tabs (9.11), `callStack` (7.7), `locals` in the trace and the Local variables section (9.7), automatic tab switching during stepping, examples 9–10.
**Accept when:**
- Example 9 shows two tabs. The trace enters `square`'s tab on each call and returns to *Main program*; the call stack reads `main › square(x=1)` while inside it.
- Example 10 with input `4` shows the stack growing to depth 4 (`factorial(n=4)` … `factorial(n=1)`) and shrinking again; output `Factorial is 24`.
- Function graphs start with `Start: name(params)` and end with `End: name`.
- A generator function using `yield` traces correctly across several `next()` calls.
- A recursion deeper than the step cap ends with the truncation message; Python's `RecursionError` is shown as a normal runtime error.

### Phase 6 — Error handling, `with`, `match`
**Build:** `try/except/else/finally`, `raise`, `assert`, `with`, `match` in the builder (6.1 Try rules and table rows, 6.2 labels), the `try`/`raise` node shapes and `error` edges (9.4), `caught` in the trace (7.7 item 7) and the red message in the step bar (9.5), examples 11–13.
**Accept when:**
- Example 11 with input `10`, `0`: the trace shows `try` → both input steps → `result = a / b` → *Error is ValueError?* (No) → *Error is ZeroDivisionError?* (Yes) → print "Cannot divide by zero" → *Finally* body print; output ends with `Done`. The step after `result = a / b` shows *"ZeroDivisionError was raised — jumping to the matching except block."*
- Example 11 with inputs `10`, `2` runs the `else` branch (prints `Result is 5.0`) and the finally block.
- Example 12 draws `With open(...) as f` boxes; the trace runs and prints `Hello` and `World`.
- Example 13 with `Sunday` takes the first `case`; with `Tuesday` reaches *Default case*.
- `assert` and `raise` statements draw the red `raise` node and an error edge to the nearest handler (or to End labeled *Uncaught error*).
- pytest covers every new label row, nested try blocks, a `try` without `except` (only `finally`), bare `except`, and error-edge targets.

### Phase 7 — Classes and objects
**Build:** Method graphs with ids like `Dog.speak` (tabs titled *Method: …*), user-object display strings (7.6), call-stack display for methods (7.7), the Classes view (9.13, `build_classes`), examples 14–15.
**Accept when:**
- Example 15: the Classes view shows `Animal` and `Dog` with an inheritance arrow to `Animal`; `Animal` lists attribute `name` and methods `__init__(self, name)` and `speak(self)`; `Dog` lists `speak(self)`.
- Example 14: after `account.deposit(50)` the Variables panel shows `account` as `BankAccount(owner='Asha', balance=150)`; the failed withdrawal shows the red caught message and the `except` path.
- Stepping into `BankAccount.deposit` switches to that method's tab; call stack reads `main › BankAccount.deposit(amount=50)`.
- Tests cover static/class methods, properties, class-level attributes, and `has` relations.

### Phase 8 — Data flow view
**Build:** `build_dataflow` (9.12 computation), the Data flow view with colored edges, self-loop arcs, variable filter, explanation line.
**Accept when:**
- Example 2: variable `total` has edges from `Set total to 0` → `Set total to total + i`; from `Set total to total + i` to itself (self loop) and to `Print "Sum is", total`. Variable `i` has an edge from the `for` node to `Set total to total + i`.
- Example 1: `number` has one edge from `Read input into number` to the decision node.
- Example 7: the list `numbers` shows edges including from the swap statements to the comparison (mutation defs).
- Filtering by one variable hides all other data edges.
- pytest covers every def/use rule in 9.12 and a loop-carried dependency.

### Phase 9 — Teacher tools
**Build:** *Worksheet mode* checkbox (hides all node text and tooltips; keeps shapes and Yes/No labels, so students can fill labels on paper); *Copy share link* (code + program input compressed into the URL hash with `lz-string`; opening such a link loads them); print stylesheet and *Print* button that prints only the current diagram, one page, landscape.
**Accept when:**
- Share links round-trip code and input for all examples; a malformed hash falls back to Example 1 without errors.
- Worksheet mode hides all label and tooltip text.
- Print preview shows only the diagram.

### Phase 10 — Quality, accessibility, release
**Build:** accessibility pass (9.10), responsive stacked layout, performance check, README screenshots, the **?** How-to modal (5 lines of plain English).
**Accept when:**
- Lighthouse accessibility score ≥ 95 on the deployed page.
- Programs up to 150 lines render in under 2 seconds after the typing pause.
- A manual test with at least 3 B.Tech students and 1 teacher is done; their feedback is recorded in `DECISIONS.md` under "User feedback".

---

## 12. Testing rules (summary)
- Every row of the tables in 6.1, 6.2, 6.4 and every rule in 7 and 9.12–9.13 has at least one pytest case.
- Python tests run natively (Python 3.11+); the same package runs unchanged in Pyodide.
- TypeScript tests cover store logic, layout, worker client, and pure helpers. UI smoke tests (React Testing Library) cover: examples dropdown, step-control enabled/disabled states, banner visibility, view switcher visibility (Classes only when a class exists).
- CI (the same workflow) runs lint, TS tests, pytest, and build before deploying.

## 13. Deployment
`deploy.yml`: on push to `main` → checkout → setup Node (LTS) and Python 3.11 → `npm ci` → lint → test → `pytest` → `npm run build` → upload `dist/` → deploy to GitHub Pages.

## 14. Out of scope (do not build)
Languages other than Python; accounts or cloud saving; backend code; AI-generated explanations; sequence diagrams and UML diagrams other than the simple class diagram in 9.13; drag-to-edit flowcharts; collaboration; analytics; dark mode; `async`/`await` drawing; third-party libraries; memory-model diagrams with pointer arrows (linked lists, trees) — possible future work.

## 15. Definition of done (whole product)
A B.Tech student with no setup can open the URL, pick an example, see its flowchart, press **Run**, and step through the program watching the highlighted box, call stack, variables, and output update — including functions, recursion, errors being raised and caught, and objects. They can switch to the Data flow view to see where values come from, and to the Classes view to see how classes relate. A teacher can do the same on a projector, export the diagram as PNG, share a link to their own code, and print a worksheet version. Python code outside the supported scope never crashes the app, and no user ever sees a raw Python traceback.

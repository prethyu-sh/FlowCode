# Architectural & Implementation Decisions

- Used a single root `tsconfig.json` with `tsc --noEmit && vite build` instead of split project references to match the Section 4 repository layout.
- Configured ESLint 10 flat config (`eslint.config.js`) with `typescript-eslint`, `react-hooks`, `react-refresh`, and `eslint-config-prettier`.
- Used CSS Grid (`40% 60%` desktop, stacked below `1024px`) with CSS custom properties in `src/styles/variables.css` and `src/styles/layout.css` for the static two-pane layout.

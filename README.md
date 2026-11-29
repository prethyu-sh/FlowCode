# Flowchart Maker

A browser-only web app that turns Python 3 code into standard flowcharts, animates execution step-by-step with live variables, and provides data flow and class diagram views.

## Prerequisites

- Node.js (LTS) and npm
- Python 3.11+ (with `pytest` for running Python engine tests)

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite in your browser.

## Lint and format

```bash
npm run lint
npm run format
```

## Run tests

TypeScript / UI tests (Vitest):

```bash
npm run test
```

Python engine tests (from Phase 1 onward):

```bash
pytest
```

## Build for production

```bash
npm run build
```

This type-checks with `tsc --noEmit` and builds the static bundle into `dist/` using `base: './'`.

## Deploy

Pushing to the `main` branch triggers `.github/workflows/deploy.yml`, which runs lint, Vitest, `pytest`, builds `dist/`, and deploys the static site to GitHub Pages.

# NCCC

Source code for the NCCC website, built with [Vite](https://vite.dev) and managed with [pnpm](https://pnpm.io).

## Prerequisites

- [Node.js](https://nodejs.org) 20 or newer
- pnpm (`npm install -g pnpm`, or `corepack enable`)

## Build and host locally

```sh
# 1. Install dependencies
pnpm install

# 2. Start the dev server (hot reload) at http://localhost:5173
pnpm dev
```

To build and serve the production version:

```sh
# Build static files into ./dist
pnpm build

# Serve the built site at http://localhost:4173
pnpm preview
```

## Member name dropdown

The home page dropdown is populated from `src/names.json` (name + NCCC number). Selecting a person shows their Event Details page from the NCCC site in an iframe below, which is generated from the
[NCCC Men's Regional Points report](https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/PointsCalculations.php?action=mensRegionalPointsReport&region=RM).
To refresh it from the live page:

```sh
pnpm fetch-names
```

## Project layout

| Path            | Purpose                  |
| --------------- | ------------------------ |
| `index.html`    | Home page                |
| `src/main.js`   | Page scripts             |
| `src/style.css` | Styles                   |
| `src/names.json` | Names for the dropdown  |
| `scripts/fetch-names.mjs` | Regenerates `names.json` |

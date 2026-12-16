# NCCC

Source code for more NCCC events reports, built with [Vite](https://vite.dev) and managed with [pnpm](https://pnpm.io).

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

## Publish to GitHub Pages

GitHub Pages serves the committed `docs/` directory. To update it:

```sh
# Build static files into ./docs (replacing its previous contents)
pnpm run publish
```

Use `pnpm run publish`, not `pnpm publish`; the latter is pnpm's built-in npm-publish command.
Assets use relative paths (`--base ./`) so the site works from the `/NCCC/` sub-path.

## Member name dropdown

The home page dropdown is built in the browser each time the page loads, by fetching the
[NCCC Men's Regional Points report](https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/PointsCalculations.php?action=mensRegionalPointsReport&region=RM)
and parsing out each name and NCCC number. Selecting a person fetches their Event Detail report the same way and shows it as a table.

The NCCC site sends no CORS headers, so requests go through the `/nccc-api` proxy defined in `vite.config.js`.
That proxy only exists in `pnpm dev` / `pnpm preview`. The published site instead uses a Cloudflare Worker
(`worker/`), whose URL is set in `.env.production` as `VITE_API_BASE`. To redeploy the Worker after changing it:

```sh
cd worker
pnpm dlx wrangler login   # first time only
pnpm dlx wrangler deploy
```

The Worker only serves the two NCCC pages the app uses, and only to `jhauswirth.github.io` and localhost.

## Project layout

| Path            | Purpose                  |
| --------------- | ------------------------ |
| `index.html`    | Home page                |
| `src/main.js`   | Page scripts             |
| `src/style.css` | Styles                   |
| `vite.config.js` | Dev/preview proxy to the NCCC site |
| `worker/`       | Cloudflare Worker CORS proxy for the NCCC site |
| `docs/`         | Published build served by GitHub Pages (committed) |

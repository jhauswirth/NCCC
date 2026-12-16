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

## Project layout

| Path            | Purpose                  |
| --------------- | ------------------------ |
| `index.html`    | Home page                |
| `src/main.js`   | Page scripts             |
| `src/style.css` | Styles                   |

# NCCC

Source code for more NCCC events reports, built with [Vite](https://vite.dev) and managed with [pnpm](https://pnpm.io).

**Live site:** <https://jhauswirth.github.io/NCCC/>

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

## What the app does

The NCCC Points Dashboard brings the NCCC competition results together in one place. Pick a member to see their results and
standings, browse every event on the calendar, and see at a glance which events they are signed up for.
The information comes straight from the official NCCC Competition Database.

![The Events tab with its main features numbered and explained](screenshots/events-annotated.png)

### Getting started

- **Year**: use the Year menu in the header to switch between competition years. Your choice is remembered.
- **NCCC Number**: start typing a member's NCCC number (or pick from the list) to select them. The list shows NCCC numbers only. The app remembers who you last looked at. For a year whose points reports are still empty (before its season starts) the list has no members, so type a full NCCC number instead.
- **Favorites**: click the star next to the NCCC Number box to save the selected member to your favorites. Saved members appear as buttons under the box;
  click one to switch to that member, or click its **x** to remove it. Favorites are kept on the device and browser you use, so they won't follow you to another one.
- **Tabs**: switch between **Events** (the whole calendar) and the member's **Results**. The Results tab is labeled with the selected NCCC number, or "My Results" if nobody is selected.

### Events

A table of every NCCC event, with links to each event's flyer, registration page, results, and list of attendees.

- **Filters**: narrow the table by **Event Type** (choose as many as you like) and by **Region** (choose one). Nothing selected means everything is shown.
  Click the map icon next to *Filter Regions* to see a map of the NCCC regions. Choosing a region also shows a map of that region (for regions that have one), which you can collapse.
- **Signed-up events**: once a member is selected, rows for events they are signed up for turn **green**, and the region and event-type buttons for those events turn **yellow**.
  It can take a few seconds for everything to fill in.
- **Attendees**: click *Attendees* on any row to see who is signed up, sorted by last name, with a total count. The selected member is highlighted in yellow.

### Results

The selected member's full event history, one row per event. Click the *Results* link on a row to open that event's official results.
You can filter this table by event type and region in the same way as on the Events tab.

Above the table are three **standing cards**. Each shows the member's place out of everyone ranked, for example "3 / 45". Click the number to open the official report it came from.

| Card | What it shows |
| ---- | ------------- |
| Regional Points Standing | Place among the members of the person's own region (the first two letters of their NCCC number, such as RM) |
| National Points Standing | Place among all members nationwide |
| Regional Autocross Standing | Place in the person's region for autocross points only |

Standings are compared within the member's own group (men or women). If a member does not appear in a report the card says "Not ranked",
and "Unavailable" means the report could not be loaded.

### Working with the tables

- **Scrolling**: each table scrolls inside its own frame, so the column headings stay in view and the sideways scroll bar is always visible at the bottom of the window.
- **Columns**: use the *Hide/Show Columns* menu above a table to hide or show individual columns. The app remembers your choices, separately for the Events and Results tables.

## Versioning and the About pop-up

The **About** link in the header opens a pop-up showing the app version followed by the "What the app does" section of this README
(it is read from `README.md` at build time, so editing that section changes the pop-up).

The version is controlled by `version` in `package.json` (currently `1.0.0`). `vite.config.js` reads it and injects it into the app
as `__APP_VERSION__`. It is displayed as `v` plus the version with a trailing `.0` patch dropped, so `1.0.0` shows as **v1.0** and `1.2.3` shows as **v1.2.3**.
To release a new version, change `version` in `package.json` and run `pnpm run publish`.

## Data access and the CORS proxy

The NCCC site sends no CORS headers, so requests go through the `/nccc-api/<year>/...` proxy defined in `vite.config.js`
(entrants lists come from a different NCCC app, `NCCCOnlineRegistration`, and have their own rule).
That proxy only exists in `pnpm dev` / `pnpm preview`. The published site instead uses a Cloudflare Worker
(`worker/`), whose URL is set in `.env.production` as `VITE_API_BASE`. To redeploy the Worker after changing it:

```sh
cd worker
pnpm dlx wrangler login   # first time only
pnpm dlx wrangler deploy
```

The Worker only serves `PointsCalculations.php` and `ListEventsForRegion.php` for the allowed years, plus
`ListEntrantsForRegistration.php`, and only to `jhauswirth.github.io` and localhost. Adding a competition year means updating
`YEARS` in `src/main.js`, the `<select>` in `index.html` and `ALLOWED_YEARS` in `worker/index.js` (then redeploy the Worker).

## Project layout

| Path            | Purpose                  |
| --------------- | ------------------------ |
| `index.html`    | Page markup (search, favorites, tabs, attendees overlay) |
| `src/main.js`   | All page logic: data fetching/parsing, tabs, filters, favorites |
| `src/style.css` | Styles                   |
| `vite.config.js` | Dev/preview proxy to the NCCC site; injects the `package.json` version |
| `worker/`       | Cloudflare Worker CORS proxy for the NCCC site |
| `docs/`         | Published build served by GitHub Pages (committed) |

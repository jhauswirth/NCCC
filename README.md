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

A single-page dashboard over the public [NCCC Competition Database](https://www.corvettesnccc.org/NCCCCompetitionDatabase/).
Everything is fetched and parsed in the browser; there is no backend of our own.

- **Year picker** (header): choose the competition year (2026 / 2027). The choice is saved and the page reloads so all cached data is refetched.
- **Name**: the dropdown is built from the national men's and women's points reports
  (`mensNationalPointsReport` + `womensNationalPointsReport`), merged, de-duplicated by NCCC number and sorted by name.
  The selected person is remembered across reloads.
- **Favorites**: the star button next to the search box adds or removes the selected person from a favorites list shown as
  chips under the box. Click a chip to switch to that person; the x removes it. Saved in `localStorage` (`nccc.favorites`).
- **Tabs**: *Events* and *\<Name\>'s Results* ("My Results" when nobody is selected).

### Events

Every region's events in one table (`ListEventsForRegion.php` with no region), in the NCCC data's own columns, with Flyer,
Registration, Results and Attendees links.

- **Filter Event Types**: multi-select chips; **Filter Regions**: single-select chips built from the 2-letter prefix of each Sanction Number
  (selecting none means no filtering). Selecting RM also shows a Google My Maps embed that can be collapsed.
- Every event's attendee list is fetched in the background (about 50 registrations). Rows where the person is
  signed up turn green, and the region and event-type chips for those events turn **yellow**.
- **Attendees** opens an overlay of First Name / Last Name / NCCC Number (sorted by last name, the selected person highlighted yellow, with a count).

### \<Name\>'s Results

The person's Event Detail report rebuilt as a table, with each sanction number linked to that event's Results page (looked up from the
events calendar of the sanction number's 2-letter region). All of the report's columns are shown; use **Columns** to hide any.
The same Event Type / Region filters as the Events tab sit above the table (without the yellow "signed up" chips).

Above the filters are three **standing cards**, each showing Place / total ranked and linking to the points report it came from.
An NCCC number ending in `L` is looked up in the women's (ladies') reports, otherwise the men's; `<region>` is the person's own region: the first 2 characters of their NCCC number (e.g. `RM`, `CA`, `MI`).

| Card | Report (`PointsCalculations.php?action=...`) |
| ---- | -------------------------------------------- |
| Regional Points Standing (\<region\>) | `mensRegionalPointsReport` / `womensRegionalPointsReport` with `&region=<region>` |
| National Points Standing | `mensNationalPointsReport` / `womensNationalPointsReport` |
| Regional Autocross Standing (\<region\>) | `regionalAutocrossPointsReport&region=<region>`; one page holds both a Men's and a Ladies' table, and only the person's own table is counted |

A person who isn't in a report shows "Not ranked" on that card; "Unavailable" means the report couldn't be loaded.

### Tables

- Both the Events and Results tables scroll inside their own frame, sized to end at the bottom of the window so the horizontal scrollbar stays in view; the header row stays pinned.
- **Columns** menu above each table hides/shows columns. The hidden columns are saved per table in `localStorage` (`nccc.hiddenColumns.events` / `.results`).
- The icon after **Filter Regions** pops up the region map image (`src/region-map.png`).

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
| `vite.config.js` | Dev/preview proxy to the NCCC site |
| `worker/`       | Cloudflare Worker CORS proxy for the NCCC site |
| `docs/`         | Published build served by GitHub Pages (committed) |

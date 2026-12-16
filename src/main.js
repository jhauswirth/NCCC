const year = document.getElementById("year"); // the footer is currently commented out in index.html
if (year) year.textContent = new Date().getFullYear();

// Proxied to the NCCC site by vite.config.js in dev, or by the Cloudflare Worker in worker/ when
// VITE_API_BASE is set (the NCCC site sends no CORS headers).
const API = import.meta.env.VITE_API_BASE || "/nccc-api";
const DETAIL_URL = `${API}/PointsCalculations.php?action=detailReport&NCCCNumber=`;

const select = document.getElementById("member-select");
const details = document.getElementById("member-details");

const REPORT_URL = `${API}/PointsCalculations.php?action=mensRegionalPointsReport&region=RM`;

const list = document.getElementById("member-list");
const byLabel = new Map(); // dropdown text -> NCCC number

const titleCase = (s) =>
  s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, p, c) => p + c.toUpperCase());

// Fetch the points report and build the dropdown from it.
async function loadPeople() {
  select.placeholder = "Loading members…";
  select.disabled = true;
  try {
    const res = await fetch(REPORT_URL);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const people = new Map(); // NCCC number -> { name, nccc }
    for (const tr of doc.querySelectorAll("tr[align=center]")) {
      // Place, First, Last, NCCC Number, ...
      const [, first, last, nccc] = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim());
      if (first && last && nccc) people.set(nccc, { name: titleCase(`${first} ${last}`), nccc });
    }
    const sorted = [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
    for (const p of sorted) {
      const label = `${p.name} (${p.nccc})`;
      byLabel.set(label.toLowerCase(), p.nccc);
      list.append(new Option(label));
    }
    select.placeholder = "Type to search...";
  } catch (err) {
    select.placeholder = `Could not load members: ${err.message}`;
  } finally {
    select.disabled = false;
  }
}
loadPeople();

// Fetch the NCCC detail report and rebuild its results table as our own.
async function loadDetails(nccc) {
  const res = await fetch(DETAIL_URL + encodeURIComponent(nccc));
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const doc = new DOMParser().parseFromString(await res.text(), "text/html");
  const clean = (el) => el.textContent.trim(); // trim() also strips &nbsp;
  const allHeaders = [...doc.querySelectorAll("table tr th")].map(clean);
  // Identity columns are already shown in the dropdown; Entrant Type isn't wanted.
  const skip = new Set(
    ["First Name", "Last Name", "NCCC Number", "Entrant Type"].map((h) => allHeaders.indexOf(h)),
  );
  const keep = (_, i) => !skip.has(i);
  const headers = allHeaders.filter(keep);
  const rows = [...doc.querySelectorAll("table tr")]
    .map((tr) => [...tr.querySelectorAll("td")].map(clean).filter(keep))
    .filter((cells) => cells.length);
  return { headers, rows };
}

// Fetch the region's events calendar once and map each sanction number to the
// URL behind that event's "Results" button (events without results have none).
const EVENTS_URL = `${API}/ListEventsForRegion.php?regionCode=RM`;
const SITE_PROGRAMS = "https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/";
let resultLinks;
function loadResultLinks() {
  resultLinks ??= (async () => {
    const res = await fetch(EVENTS_URL);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const links = new Map(); // sanction number -> absolute URL
    for (const tr of doc.querySelectorAll("tr[align=center]")) {
      const sanction = tr.querySelectorAll("td")[2]?.textContent.trim();
      const button = [...tr.querySelectorAll("button")].find((b) => b.textContent.trim() === "Results");
      const href = button?.getAttribute("onclick")?.match(/window\.open\("([^"]+)"/)?.[1];
      if (sanction && href) links.set(sanction, new URL(href, SITE_PROGRAMS).href);
    }
    return links;
  })();
  resultLinks.catch(() => (resultLinks = undefined)); // retry next time
  return resultLinks;
}

function renderTable(name, { headers, rows }, links) {
  details.replaceChildren();
  const h = document.createElement("h3");
  h.textContent = `Event details for ${name}`;
  if (!rows.length) {
    const p = document.createElement("p");
    p.textContent = "No events found.";
    details.append(h, p);
    return;
  }
  const table = document.createElement("table");
  table.className = "results";
  const head = table.createTHead().insertRow();
  const sanctionCol = headers.indexOf("Sanction Number");
  for (const text of headers) {
    const label = text === "Sanction Number" ? "Results" : text;
    head.append(Object.assign(document.createElement("th"), { textContent: label }));
  }
  const body = table.createTBody();
  for (const cells of rows) {
    const tr = body.insertRow();
    cells.forEach((text, i) => {
      const td = tr.insertCell();
      if (i !== sanctionCol) {
        td.textContent = text;
        return;
      }
      const url = links?.get(text);
      if (url) {
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "Results";
        td.append(a);
      } else {
        td.textContent = "—";
      }
    });
  }
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  wrap.append(table);
  details.append(h, wrap);
}

let latest = 0;
select.addEventListener("input", async () => {
  const label = select.value.trim().toLowerCase();
  const nccc = byLabel.get(label);
  const request = ++latest;
  if (!nccc) {
    details.hidden = true;
    return;
  }
  details.hidden = false;
  details.textContent = "Loading…";
  try {
    const [data, links] = await Promise.all([
      loadDetails(nccc),
      loadResultLinks().catch(() => undefined), // still show the table without links
    ]);
    if (request === latest) renderTable(select.value.trim(), data, links);
  } catch (err) {
    if (request === latest) details.textContent = `Could not load results: ${err.message}`;
  }
});

// Events / Results view switcher. The Events iframe loads lazily on first use.
const EVENTS_PAGE = `${SITE_PROGRAMS}ListEventsForRegion.php?regionCode=RM`;
const tabs = [...document.querySelectorAll(".segmented [data-view]")];
const frame = document.getElementById("events-frame");
function showView(view) {
  for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.view === view));
  for (const v of ["events", "results"]) document.getElementById(`panel-${v}`).hidden = v !== view;
  if (view === "events" && !frame.src) frame.src = EVENTS_PAGE;
}
for (const tab of tabs) tab.addEventListener("click", () => showView(tab.dataset.view));

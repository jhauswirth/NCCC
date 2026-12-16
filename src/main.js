document.getElementById("year").textContent = new Date().getFullYear();

// Proxied to the NCCC site by vite.config.js (the site sends no CORS headers).
const DETAIL_URL = "/nccc-api/PointsCalculations.php?action=detailReport&NCCCNumber=";

const select = document.getElementById("member-select");
const details = document.getElementById("member-details");

const REPORT_URL = "/nccc-api/PointsCalculations.php?action=mensRegionalPointsReport&region=RM";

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

function renderTable(name, { headers, rows }) {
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
  for (const text of headers) head.append(Object.assign(document.createElement("th"), { textContent: text }));
  const body = table.createTBody();
  for (const cells of rows) {
    const tr = body.insertRow();
    for (const text of cells) tr.insertCell().textContent = text;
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
    const data = await loadDetails(nccc);
    if (request === latest) renderTable(select.value.trim(), data);
  } catch (err) {
    if (request === latest) details.textContent = `Could not load results: ${err.message}`;
  }
});

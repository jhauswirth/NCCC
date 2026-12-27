import annotatedUrl from "../screenshots/events-annotated.png";
import { marked } from "marked";
import readme from "../README.md?raw";
import regionMapUrl from "./region-map.png";
const year = document.getElementById("year"); // the footer is currently commented out in index.html
if (year) year.textContent = new Date().getFullYear();

// Proxied to the NCCC site by vite.config.js in dev, or by the Cloudflare Worker in worker/ when
// VITE_API_BASE is set (the NCCC site sends no CORS headers).
const API = import.meta.env.VITE_API_BASE || "/nccc-api";

// Competition year, chosen in the header. Switching reloads the page so all cached data is refetched.
const YEARS = ["2026", "2027"];
const YEAR_KEY = "nccc.year";
let YEAR = YEARS[0];
try { const y = localStorage.getItem(YEAR_KEY); if (YEARS.includes(y)) YEAR = y; } catch {}
const yearSelect = document.getElementById("year-select");
yearSelect.value = YEAR;
yearSelect.addEventListener("change", () => {
  try { localStorage.setItem(YEAR_KEY, yearSelect.value); } catch {}
  location.reload();
});
const YEAR_API = `${API}/${YEAR}`; // year-specific competition database

const DETAIL_URL = `${YEAR_API}/PointsCalculations.php?action=detailReport&NCCCNumber=`;

const select = document.getElementById("member-select");
const details = document.getElementById("member-details");

// Points reports are big, so each is fetched and parsed once and shared (member list + standings).
const reportDocs = new Map(); // URL -> Promise<Document>
function reportDoc(url) {
  if (!reportDocs.has(url)) {
    const p = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      return new DOMParser().parseFromString(await res.text(), "text/html");
    });
    p.catch(() => reportDocs.delete(url)); // retry next time
    reportDocs.set(url, p);
  }
  return reportDocs.get(url);
}

// National men's and women's points reports; together they list every member.
const REPORT_URLS = ["mens", "womens"].map(
  (g) => `${YEAR_API}/PointsCalculations.php?action=${g}NationalPointsReport`,
);

const list = document.getElementById("member-list");
const byLabel = new Map(); // lower-cased NCCC number -> NCCC number (as listed)
// A year whose points reports are still empty (e.g. before its season starts) has no member list, so in that
// case any well-formed NCCC number may be typed in.
let membersLoaded = false;
let freeEntry = false;
const NCCC_FORMAT = /^[A-Za-z]{2}-\d{1,4}-\d{1,5}[A-Za-z]*$/;
const lookup = (value) => {
  const v = value.trim();
  return byLabel.get(v.toLowerCase()) ?? (freeEntry && NCCC_FORMAT.test(v) ? v.toUpperCase() : undefined);
};

const titleCase = (s) =>
  s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, p, c) => p + c.toUpperCase());

// Fetch the points report and build the dropdown from it.
async function loadPeople() {
  select.placeholder = "Loading members…";
  select.disabled = true;
  try {
    const docs = await Promise.all(REPORT_URLS.map(reportDoc));
    const numbers = new Set(); // NCCC numbers, merged across both reports
    for (const doc of docs) {
      for (const tr of doc.querySelectorAll("tr[align=center]")) {
        // Place, First, Last, NCCC Number, ...
        const [, first, last, nccc] = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim());
        if (first && last && nccc) numbers.add(nccc);
      }
    }
    // The search box lists NCCC numbers only (no names).
    for (const nccc of [...numbers].sort((a, b) => a.localeCompare(b))) {
      byLabel.set(nccc.toLowerCase(), nccc);
      list.append(new Option(nccc));
    }
    membersLoaded = true;
    freeEntry = numbers.size === 0;
    select.placeholder = freeEntry ? `No members listed for ${YEAR} yet. Type an NCCC number` : "Type to search...";
    updateFavorites();
    restoreSelection();
  } catch (err) {
    select.placeholder = `Could not load members: ${err.message}`;
  } finally {
    select.disabled = false;
  }
}

// Favorites: a saved list of NCCC numbers shown as chips under the search box.
// Older versions saved "Name (NCCC number)"; toNccc() converts those.
const toNccc = (v) => v.match(/\(([^()]+)\)\s*$/)?.[1] ?? v;
const FAVORITES_KEY = "nccc.favorites";
const favToggle = document.getElementById("fav-toggle");
const favList = document.getElementById("favorites-list");
let favorites = [];
try {
  const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY));
  if (Array.isArray(saved)) favorites = [...new Set(saved.filter((x) => typeof x === "string").map(toNccc))];
} catch {}
const saveFavorites = () => {
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); } catch {}
};
// The NCCC number in the search box, if it's a real member (as listed, whatever case was typed).
const currentLabel = () => lookup(select.value) ?? null;
const isFavorite = (label) => favorites.some((f) => f.toLowerCase() === label.toLowerCase());

function chooseMember(label) {
  select.value = label;
  select.dispatchEvent(new Event("input"));
}

// Keep the star button and the chips' highlight in step with the search box and the saved list.
function updateFavorites() {
  const label = currentLabel();
  const on = !!label && isFavorite(label);
  favToggle.disabled = !label;
  favToggle.setAttribute("aria-pressed", String(on));
  favToggle.textContent = on ? "★" : "☆";
  const text = !label ? "Pick a person to add to favorites" : on ? "Remove from favorites" : "Add to favorites";
  favToggle.title = text;
  favToggle.setAttribute("aria-label", text);

  favList.replaceChildren();
  const known = favorites.filter((f) => lookup(f)); // list is empty until members load
  if (!known.length) {
    favList.append(Object.assign(document.createElement("span"), {
      className: "filter-status",
      textContent: !favorites.length
        ? "No favorites yet. Pick a person and click the star to save them here."
        : membersLoaded ? `None of your favorites are listed for ${YEAR} yet.` : "Loading…",
    }));
    return;
  }
  for (const f of known) {
    const chip = document.createElement("span");
    chip.className = "fav-chip";
    const name = Object.assign(document.createElement("button"), { type: "button", className: "fav-name", textContent: f });
    name.setAttribute("aria-pressed", String(label?.toLowerCase() === f.toLowerCase()));
    name.addEventListener("click", () => chooseMember(f));
    const remove = Object.assign(document.createElement("button"), { type: "button", className: "fav-remove", textContent: "×" });
    remove.setAttribute("aria-label", `Remove ${f} from favorites`);
    remove.title = "Remove from favorites";
    remove.addEventListener("click", () => {
      favorites = favorites.filter((x) => x !== f);
      saveFavorites();
      updateFavorites();
    });
    chip.append(name, remove);
    favList.append(chip);
  }
}
favToggle.addEventListener("click", () => {
  const label = currentLabel();
  if (!label) return;
  favorites = isFavorite(label) ? favorites.filter((f) => f.toLowerCase() !== label.toLowerCase()) : [...favorites, label];
  saveFavorites();
  updateFavorites();
});
updateFavorites();

// The Results tab label follows the selected NCCC number: "RM-610-0017 Results" ("My Results" when nobody is chosen).
// While the box holds a half-typed number the label is left as it was.
function updateTabLabels() {
  const label = currentLabel();
  if (!label && select.value.trim()) return;
  const owner = label ?? "My";
  document.getElementById("tab-results").textContent = `${owner} Results`;
}

// Remember the chosen person across reloads (the list is still fully populated).
const STORAGE_KEY = "nccc.selectedMember";
function restoreSelection() {
  let saved;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch {}
  if (saved) saved = toNccc(saved); // older versions saved "Name (NCCC number)"
  if (!saved || !lookup(saved) || select.value) return;
  select.value = saved;
  select.dispatchEvent(new Event("input"));
}
select.addEventListener("focus", () => select.select()); // typing replaces it, so the full list shows
loadPeople();

// Fetch the NCCC detail report and rebuild its results table as our own.
async function fetchDetails(nccc) {
  const res = await fetch(DETAIL_URL + encodeURIComponent(nccc));
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const doc = new DOMParser().parseFromString(await res.text(), "text/html");
  const clean = (el) => el.textContent.trim(); // trim() also strips &nbsp;
  const headers = [...doc.querySelectorAll("table tr th")].map(clean);
  const rows = [...doc.querySelectorAll("table tr")]
    .map((tr) => [...tr.querySelectorAll("td")].map(clean))
    .filter((cells) => cells.length);
  return { headers, rows };
}

// Detail reports are cached per member: the Results table and the Events region switch share them.
const detailRequests = new Map(); // NCCC number -> Promise<{ headers, rows }>
function loadDetails(nccc) {
  if (!detailRequests.has(nccc)) {
    const p = fetchDetails(nccc);
    p.catch(() => detailRequests.delete(nccc)); // retry next time
    detailRequests.set(nccc, p);
  }
  return detailRequests.get(nccc);
}

// Fetch a region's events calendar once and map each sanction number to the
// URL behind that event's "Results" button (events without results have none).
// The region is the first 2 letters of a sanction number (e.g. RM-610-R17 -> RM).
// With no region the page lists every region's events.
const eventsUrl = (region) =>
  `${YEAR_API}/ListEventsForRegion.php${region ? `?regionCode=${encodeURIComponent(region)}` : ""}`;
const SITE_PROGRAMS = `https://www.corvettesnccc.org/NCCCCompetitionDatabase/${YEAR}/Programs/`;
const regionLinks = new Map(); // region -> Promise<Map<sanction, url>>
function loadRegionLinks(region) {
  if (!regionLinks.has(region)) {
    const p = (async () => {
      const res = await fetch(eventsUrl(region));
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
    p.catch(() => regionLinks.delete(region)); // retry next time
    regionLinks.set(region, p);
  }
  return regionLinks.get(region);
}

// Merged result links for every region that appears in the table's sanction numbers.
async function loadResultLinks({ headers, rows }) {
  const col = headers.indexOf("Sanction Number");
  const regions = new Set(rows.map((r) => r[col]?.slice(0, 2).toUpperCase()).filter(Boolean));
  const maps = await Promise.all([...regions].map((r) => loadRegionLinks(r).catch(() => new Map())));
  return new Map(maps.flatMap((m) => [...m]));
}

// A member's Place in the regional and national points reports. An NCCC number ending in L is a woman.
// Each result carries the public report URL so the page can link to where the Place comes from.
async function loadStandings(nccc) {
  const gender = /L$/i.test(nccc) ? "womens" : "mens";
  const region = nccc.slice(0, 2).toUpperCase();
  const reports = {
    regional: { label: `Regional Points Standing (${region})`, query: `action=${gender}RegionalPointsReport&region=${encodeURIComponent(region)}` },
    national: { label: "National Points Standing", query: `action=${gender}NationalPointsReport` },
    // One page holds both a Men's and a Ladies' table; only the person's own table is counted.
    autocross: {
      label: `Regional Autocross Standing (${region})`,
      query: `action=regionalAutocrossPointsReport&region=${encodeURIComponent(region)}`,
      caption: gender === "womens" ? /^ladies|^women/i : /^men/i,
    },
  };
  return Promise.all(
    Object.values(reports).map(async ({ label, query, caption }) => {
      const url = `PointsCalculations.php?${query}`;
      let place, total;
      try {
        const doc = await reportDoc(`${YEAR_API}/${url}`);
        total = 0; // everyone ranked in this report
        const scope = caption
          ? [...doc.querySelectorAll("table")].find((t) => t.caption && caption.test(t.caption.textContent.trim()))
          : doc;
        if (!scope) throw new Error("table not found");
        for (const tr of scope.querySelectorAll("tr[align=center]")) {
          const [p, , , n] = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim());
          if (!n) continue;
          total++;
          if (n.toLowerCase() === nccc.toLowerCase()) place = p;
        }
      } catch {
        place = null; // report couldn't be loaded
      }
      return { label, place, total, href: SITE_PROGRAMS + url };
    }),
  );
}

const trophies = {
  1: { name: "First", src: new URL("../Images/Trophies/2026/Small Golden Traffic Cone Trophy 2026.png", import.meta.url).href },
  2: { name: "Second", src: new URL("../Images/Trophies/2026/Small Silver Traffic Cone Trophy 2026.png", import.meta.url).href },
  3: { name: "Third", src: new URL("../Images/Trophies/2026/Small Bronze Traffic Cone Trophy 2026.png", import.meta.url).href },
};

function standingsEl(standings) {
  const wrap = document.createElement("div");
  wrap.className = "standings";
  for (const { label, place, total, href } of standings ?? []) {
    const item = document.createElement("div");
    item.className = "standing";
    const text = place ? `${place} / ${total}` : place === null ? "Unavailable" : "Not ranked";
    const a = linkTo(href, text);
    a.title = "Open the points report";
    const value = document.createElement("div");
    value.append(a);
    item.append(Object.assign(document.createElement("span"), { className: "standing-label", textContent: label }), value);
    const trophy = trophies[place];
    if (trophy) {
      item.classList.add("has-trophy");
      item.append(Object.assign(document.createElement("img"), { className: "standing-trophy", src: trophy.src, alt: `${trophy.name} place trophy` }));
    }
    wrap.append(item);
  }
  return wrap;
}

// "Columns" menu above a table: a checkbox per column to hide/show it. Hidden column names are saved
// per table kind in localStorage, so the choice persists (new columns default to shown).
function columnMenu(wrap, kind) {
  const key = `nccc.hiddenColumns.${kind}`;
  const table = wrap.querySelector("table");
  const names = [...table.tHead.rows[0].cells].map((th) => th.textContent.trim());
  let hidden = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) hidden = new Set(saved);
  } catch {}

  const menu = Object.assign(document.createElement("details"), { className: "col-menu" });
  const summary = Object.assign(document.createElement("summary"), { textContent: "Hide/Show Columns" });
  const list = Object.assign(document.createElement("div"), { className: "col-list" });
  const boxes = names.map((name, i) => {
    const label = document.createElement("label");
    const cb = Object.assign(document.createElement("input"), { type: "checkbox", checked: !hidden.has(name) });
    cb.addEventListener("change", () => {
      cb.checked ? hidden.delete(name) : hidden.add(name);
      apply();
    });
    label.append(cb, ` ${name}`);
    list.append(label);
    return cb;
  });
  const showAll = Object.assign(document.createElement("button"), { type: "button", className: "chip-clear", textContent: "Show all" });
  showAll.addEventListener("click", () => {
    hidden.clear();
    apply();
  });
  list.append(showAll);
  menu.append(summary, list);

  function apply() {
    for (const row of table.rows) [...row.cells].forEach((c, i) => (c.hidden = hidden.has(names[i])));
    boxes.forEach((cb, i) => (cb.checked = !hidden.has(names[i])));
    showAll.hidden = !hidden.size;
    try { localStorage.setItem(key, JSON.stringify([...hidden])); } catch {}
  }
  apply();
  return menu;
}
// Close an open Columns menu when clicking elsewhere.
document.addEventListener("click", (e) => {
  for (const m of document.querySelectorAll(".col-menu[open]")) if (!m.contains(e.target)) m.open = false;
});

function renderTable(name, { headers, rows }, links, standings) {
  details.replaceChildren();
  const h = document.createElement("h3");
  h.textContent = `Event details for ${name}`;
  if (!rows.length) {
    const p = document.createElement("p");
    p.textContent = "No events found.";
    details.append(h, standingsEl(standings), p);
    return;
  }
  const table = document.createElement("table");
  table.className = "results";
  const head = table.createTHead().insertRow();
  const sanctionCol = headers.indexOf("Sanction Number");
  for (const text of headers) {
    const label = text === "Sanction Number" ? "Sanction Number Results" : text;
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
        td.append(`${text} `, a); // e.g. "RM-610-008 Results"
      } else {
        td.textContent = text || "—";
      }
    });
  }
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  wrap.append(table);
  const standingsBox = standingsEl(standings);
  details.append(h, standingsBox, columnMenu(wrap, "results"), wrap);
  addFilters(details, { headers, rows }, [typeFilter, regionFilter], standingsBox, false);
}

let latest = 0;
select.addEventListener("input", async () => {
  const label = select.value.trim().toLowerCase();
  const nccc = lookup(select.value);
  const request = ++latest;
  updateFavorites();
  updateTabLabels();
  updateEventHighlights();
  try {
    if (nccc) localStorage.setItem(STORAGE_KEY, select.value.trim());
    else if (!label) localStorage.removeItem(STORAGE_KEY);
  } catch {}
  if (!nccc) {
    details.hidden = true;
    return;
  }
  details.hidden = false;
  details.textContent = "Loading…";
  try {
    const data = await loadDetails(nccc);
    const [links, standings] = await Promise.all([
      loadResultLinks(data).catch(() => undefined), // still show the table without links
      loadStandings(nccc),
    ]);
    if (request === latest) renderTable(select.value.trim(), data, links, standings);
  } catch (err) {
    if (request === latest) details.textContent = `Could not load results: ${err.message}`;
  }
});

// Events view: rebuild the NCCC events calendar table in our own style.
const ENTRANTS_URL = `${API}/ListEntrantsForRegistration.php?eventId=`;
const linkTo = (href, text, external = true) => {
  const a = Object.assign(document.createElement("a"), { href, textContent: text });
  if (external) Object.assign(a, { target: "_blank", rel: "noopener" });
  return a;
};
// The calendar's Flyer / Registration / Results cells hold <button onclick=window.open("url")>.
const buttonLinks = (td) =>
  [...td.querySelectorAll("button")].flatMap((b) => {
    const href = b.getAttribute("onclick")?.match(/window\.open\("([^"]+)"/)?.[1];
    return href ? [linkTo(new URL(href, SITE_PROGRAMS).href, b.textContent.trim())] : [];
  });

async function fetchEvents(region) {
  const res = await fetch(eventsUrl(region));
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const doc = new DOMParser().parseFromString(await res.text(), "text/html");
  const headers = [...doc.querySelectorAll("table tr th")].map((th) => th.textContent.trim());
  const rows = [...doc.querySelectorAll("tr[align=center]")].map((tr) => [...tr.querySelectorAll("td")]);
  return { headers, rows };
}
const eventRequests = new Map(); // region -> Promise<{ headers, rows }>
function loadEvents(region) {
  if (!eventRequests.has(region)) {
    const p = fetchEvents(region);
    p.catch(() => eventRequests.delete(region)); // retry next time
    eventRequests.set(region, p);
  }
  return eventRequests.get(region);
}

function renderEvents({ headers, rows }, region, box) {
  const table = document.createElement("table");
  table.className = "results";
  const head = table.createTHead().insertRow();
  for (const text of headers) head.append(Object.assign(document.createElement("th"), { textContent: text }));
  const body = table.createTBody();
  for (const cells of rows) {
    const tr = body.insertRow();
    cells.forEach((cell, i) => {
      const td = tr.insertCell();
      const links = i >= 7 ? buttonLinks(cell) : [];
      if (i === 7) {
        // Same eventId as the Registration link, pointed at the entrants list.
        const reg = links.find((a) => a.textContent === "Registration");
        const eventId = reg && new URL(reg.href).searchParams.get("eventId");
        if (eventId) {
          tr.dataset.eventId = eventId;
          const a = linkTo("#", "Attendees", false);
          a.addEventListener("click", (e) => {
            e.preventDefault();
            showAttendees(eventId, tr.cells[1].textContent);
          });
          links.push(a);
        }
      }
      if (links.length) td.append(...links);
      else td.textContent = i >= 7 ? "—" : cell.textContent.trim();
    });
  }
  const h = document.createElement("h3");
  h.textContent = region ? `Events for the ${region} Region` : "All Events";
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  wrap.append(table);
  const note = Object.assign(document.createElement("p"), { className: "legend events-note" });
  box.replaceChildren(h, note, columnMenu(wrap, "events"), wrap);
}

// Attendees overlay: First Name, Last Name, NCCC Number for one event's registrations.
// About pop-up: the version (package.json) and the README's "What the app does" section.
const aboutDialog = document.getElementById("about-dialog");
const version = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "";
document.getElementById("about-version").textContent = version ? `v${version.replace(/\.0$/, "")}` : ""; // 1.0.0 -> v1.0
const aboutSection = readme.match(/^## What the app does\r?\n[\s\S]*?(?=^## |(?![\s\S]))/m)?.[0] ?? "";
const aboutBody = document.getElementById("about-body");
aboutBody.innerHTML = marked.parse(aboutSection); // our own README, so trusted
for (const a of aboutBody.querySelectorAll("a[href]")) Object.assign(a, { target: "_blank", rel: "noopener" });
// Images in the README point at repo paths; swap in the bundled files and let a click open a full-size preview.
const imageDialog = document.getElementById("image-dialog");
const previewImg = document.getElementById("image-preview");
imageDialog.querySelector(".dialog-close").addEventListener("click", () => imageDialog.close());
imageDialog.addEventListener("click", (e) => e.target === imageDialog && imageDialog.close());
previewImg.addEventListener("click", () => previewImg.classList.toggle("fit")); // fit to window <-> actual size
for (const img of aboutBody.querySelectorAll("img")) {
  if (img.getAttribute("src")?.endsWith("events-annotated.png")) img.src = annotatedUrl;
  const open = () => {
    previewImg.src = img.src;
    previewImg.alt = img.alt;
    previewImg.classList.add("fit");
    document.getElementById("image-title").textContent = img.alt || "Preview";
    imageDialog.showModal();
  };
  img.classList.add("zoomable");
  img.tabIndex = 0;
  img.setAttribute("role", "button");
  img.title = "Click for a full-size preview";
  img.addEventListener("click", open);
  img.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open()));
  const hint = Object.assign(document.createElement("p"), { className: "image-hint", textContent: "Click the image for a full-size preview." });
  img.closest("p")?.after(hint);
}
// The #about URL (e.g. .../NCCC/#about) opens the pop-up too, on page load and when the hash changes.
const openAbout = () => { if (!aboutDialog.open) aboutDialog.showModal(); };
document.getElementById("about-link").addEventListener("click", (e) => {
  e.preventDefault();
  history.replaceState(null, "", "#about");
  openAbout();
});
aboutDialog.addEventListener("close", () => {
  if (location.hash === "#about") history.replaceState(null, "", location.pathname + location.search);
});
window.addEventListener("hashchange", () => { if (location.hash === "#about") openAbout(); });
if (location.hash === "#about") openAbout();
aboutDialog.querySelector(".dialog-close").addEventListener("click", () => aboutDialog.close());
aboutDialog.addEventListener("click", (e) => e.target === aboutDialog && aboutDialog.close());

const contactDialog = document.getElementById("contact-dialog");
document.getElementById("contact-link").addEventListener("click", (e) => { e.preventDefault(); contactDialog.showModal(); });
contactDialog.querySelector(".dialog-close").addEventListener("click", () => contactDialog.close());
contactDialog.addEventListener("click", (e) => e.target === contactDialog && contactDialog.close());

const dialog = document.getElementById("attendees-dialog");
const dialogBody = document.getElementById("attendees-body");
dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => e.target === dialog && dialog.close()); // backdrop click

// Attendee lists are cached per event: the dialog and the Events-table highlighting share them.
const attendeeRequests = new Map(); // eventId -> Promise<{ headers, rows }>
const attendeeNumbers = new Map(); // eventId -> Set of lower-cased NCCC numbers, once loaded
function getAttendees(eventId) {
  if (!attendeeRequests.has(eventId)) {
    const p = loadAttendees(eventId).then((data) => {
      attendeeNumbers.set(eventId, new Set(data.rows.map((r) => r[2].toLowerCase())));
      return data;
    });
    p.catch(() => attendeeRequests.delete(eventId)); // retry next time
    attendeeRequests.set(eventId, p);
  }
  return attendeeRequests.get(eventId);
}

const currentNccc = () => lookup(select.value)?.toLowerCase();

// Green-highlight the Events rows whose attendee list includes the person in the search box.
function updateEventHighlights() {
  const mine = currentNccc();
  for (const tr of document.querySelectorAll("tr[data-event-id]")) {
    tr.classList.toggle("attending", !!mine && !!attendeeNumbers.get(tr.dataset.eventId)?.has(mine));
  }
  for (const note of document.querySelectorAll(".events-note")) {
    const label = currentLabel();
    note.replaceChildren(
      Object.assign(document.createElement("span"), { className: "swatch" }),
      label
        ? ` Green rows are events ${label} is signed up for (on the Attendees list).`
        : " Select an NCCC number to highlight, in green, the events that member is signed up for.",
    );
  }
  allBox.markSignedUp?.(); // yellow filter chips for the regions / event types the person is signed up for
}

// Fetch every event's attendee list (a few at a time) so rows can be highlighted.
async function prefetchAttendees() {
  const ids = [...new Set([...allBox.querySelectorAll("tr[data-event-id]")].map((tr) => tr.dataset.eventId))];
  const worker = async () => {
    for (let id; (id = ids.shift()); ) {
      try { await getAttendees(id); } catch {}
      updateEventHighlights();
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
}

async function loadAttendees(eventId) {
  const res = await fetch(ENTRANTS_URL + encodeURIComponent(eventId));
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const doc = new DOMParser().parseFromString(await res.text(), "text/html");
  // The page's markup is broken (rows lack <tr>), so read the form inputs: entrantRec[row][0..2].
  const rows = [];
  for (const input of doc.querySelectorAll('input[name^="entrantRec["]')) {
    const m = input.name.match(/^entrantRec\[(\d+)\]\[([012])\]$/);
    if (m) (rows[m[1]] ??= [])[m[2]] = input.value.trim();
  }
  return {
    headers: ["First Name", "Last Name", "NCCC Number"],
    rows: rows
      .filter(Boolean)
      .map(([first = "", last = "", nccc = ""]) => [titleCase(first), titleCase(last), nccc])
      .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0])),
  };
}

async function showAttendees(eventId, eventName) {
  document.getElementById("attendees-title").textContent = `Attendees — ${eventName}`;
  dialogBody.textContent = "Loading…";
  if (!dialog.open) dialog.showModal();
  try {
    const { headers, rows } = await getAttendees(eventId);
    if (!rows.length) return void (dialogBody.textContent = "No attendees registered yet.");
    const mine = currentNccc(); // NCCC number in the search box
    const table = document.createElement("table");
    table.className = "results";
    const head = table.createTHead().insertRow();
    // First and Last Name are shown as one "Name" column (rows stay sorted by last name).
    for (const text of ["Name", headers[2]]) head.append(Object.assign(document.createElement("th"), { textContent: text }));
    const body = table.createTBody();
    for (const [first, last, nccc] of rows) {
      const tr = body.insertRow();
      for (const text of [`${first} ${last}`.trim(), nccc]) tr.insertCell().textContent = text;
      if (mine && nccc.toLowerCase() === mine) tr.className = "me";
    }
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    wrap.append(table);
    const count = document.createElement("p");
    count.className = "attendee-count";
    count.append("Number of signed up: ", Object.assign(document.createElement("strong"), { textContent: rows.length }));
    dialogBody.replaceChildren(count, wrap);
  } catch (err) {
    dialogBody.textContent = `Could not load attendees: ${err.message}`;
  }
}

// "Events" view: every region's events in one table. Attendee lists are prefetched so rows the selected person
// is signed up for turn green, and the matching region / event-type filter chips turn yellow.
const allBox = document.getElementById("all-events-table");
const selectedByBox = new WeakMap(); // table container -> Map(filter name -> Set of chosen values; none chosen = all)

// Filter groups: each is a set of multi-select chips. A row shows when it matches every group
// that has a selection (any of the chosen values within a group).
const typeFilter = {
  name: "Filter Event Types",
  valueOf: (cells, headers) => cellText(cells, headers, "Event Type") || "(none)",
};
// Google My Maps embeds per region. 2027 reuses the 2026 maps until its own maps exist.
const REGION_MAPS_2026 = {
  RM: "https://www.google.com/maps/d/embed?mid=1e-9euQHYEeUgN_gvM8-RFC8o_R03uPI&ehbc=2E312F",
  SE: "https://www.google.com/maps/d/embed?mid=1evT44_fZOJ6aQ097rJ7gB6gL7lcSap8&ehbc=2E312F",
  WR: "https://www.google.com/maps/d/embed?mid=1aMdl4EQU7g_kc0opxcc9K5rnasxkE8g&ehbc=2E312F",
  SW: "https://www.google.com/maps/d/embed?mid=1TcBXREFLElHgWMvO-jq-3-K4cn9F4pg&ehbc=2E312F",
  MW: "https://www.google.com/maps/d/embed?mid=1KkO563DIKJyz9_50YBaZLzWw4YgvW-k&ehbc=2E312F",
};

const regionFilter = {
  name: "Filter Regions",
  info: "region-map", // adds an icon after the label that pops up the region map image
  // Google My Maps embeds shown under the chips when that region is the selected one.
  // Keyed by year, then region.
  maps: {
    2026: REGION_MAPS_2026,
    2027: REGION_MAPS_2026, // TODO: replace with 2027 maps
  }[YEAR],
  single: true, // mutually exclusive: at most one region; none selected = no filtering
  // Only Sanction Numbers shaped like "XX-…" count; the chip is just those 2 characters.
  valueOf: (cells, headers) => cellText(cells, headers, "Sanction Number").match(/^(\S{2})-/)?.[1].toUpperCase() ?? null,
};

let mapCollapsed = false; // the region map shows by default
let filtersCollapsed = false; // the filter groups show by default

// Region map pop-up (the image is only loaded the first time it's opened).
const regionMapDialog = document.getElementById("region-map-dialog");
regionMapDialog.querySelector(".dialog-close").addEventListener("click", () => regionMapDialog.close());
regionMapDialog.addEventListener("click", (e) => e.target === regionMapDialog && regionMapDialog.close());
function openRegionMap() {
  const img = document.getElementById("region-map-img");
  if (!img.getAttribute("src")) img.src = regionMapUrl;
  regionMapDialog.showModal();
}

// A small round map-icon button that opens a pop-up.
function infoButton(title, onClick) {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "info-btn", title });
  b.setAttribute("aria-label", title);
  b.setAttribute("aria-haspopup", "dialog");
  b.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 7 9 4Z"/><path d="M9 4v13M15 7v12.5"/></svg>';
  b.addEventListener("click", onClick);
  return b;
}

// Text of a row's cell by column name; rows are DOM cells on the Events tab and plain strings on My Results.
function cellText(cells, headers, name) {
  const cell = cells[headers.indexOf(name)];
  return (typeof cell === "string" ? cell : cell?.textContent ?? "").trim();
}

// anchor: the element the filter bar is inserted after (defaults to the heading); signedUpHint: show the yellow-chip legend.
function addFilters(box, { headers, rows }, filters, anchor = box.querySelector("h3"), signedUpHint = true) {
  if (!selectedByBox.has(box)) selectedByBox.set(box, new Map());
  const saved = selectedByBox.get(box);
  const bar = document.createElement("div");
  bar.className = "type-filter";
  // Collapsible "Filters" section holding every group; the choice is remembered across re-renders.
  const panel = Object.assign(document.createElement("details"), { className: "filters-panel", open: !filtersCollapsed });
  panel.append(Object.assign(document.createElement("summary"), { textContent: "Filters" }));
  if (signedUpHint) {
    panel.append(Object.assign(document.createElement("p"), { className: "filter-hint", textContent: "Yellow = the selected person is signed up." }));
  }
  panel.addEventListener("toggle", () => (filtersCollapsed = !panel.open));
  const status = document.createElement("span");
  status.className = "filter-status";
  const clear = Object.assign(document.createElement("button"), { type: "button", className: "chip-clear", textContent: "Clear" });

  const groups = filters.map((filter) => {
    const counts = new Map();
    for (const cells of rows) {
      const v = filter.valueOf(cells, headers);
      if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    if (!saved.has(filter.name)) saved.set(filter.name, new Set());
    const selected = saved.get(filter.name);
    for (const v of [...selected]) if (!counts.has(v)) selected.delete(v);

    const label = Object.assign(document.createElement("div"), { className: "filter-label", textContent: filter.name });
    if (filter.info) label.append(infoButton("Show the region map", openRegionMap));
    const chips = document.createElement("div");
    chips.className = "chips";
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", filter.name);
    const buttons = [...counts.keys()]
      .sort((x, y) => x.localeCompare(y))
      .map((value) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.append(value, Object.assign(document.createElement("span"), { className: "n", textContent: counts.get(value) }));
        b.addEventListener("click", () => {
          const wasOn = selected.has(value);
          if (filter.single) selected.clear();
          wasOn ? selected.delete(value) : selected.add(value);
          apply();
        });
        return [value, b];
      });
    chips.append(...buttons.map(([, b]) => b));
    panel.append(label, chips);
    let mapBox;
    if (filter.maps) {
      mapBox = Object.assign(document.createElement("div"), { className: "filter-map", hidden: true });
      panel.append(mapBox);
    }
    return { filter, selected, buttons, mapBox };
  });
  bar.append(panel, status, clear);
  clear.addEventListener("click", () => {
    for (const g of groups) g.selected.clear();
    apply();
  });
  anchor.after(bar);

  const trs = [...box.querySelectorAll("tbody tr")];
  function apply() {
    let shown = 0;
    trs.forEach((tr, i) => {
      const visible = groups.every((g) => !g.selected.size || g.selected.has(g.filter.valueOf(rows[i], headers)));
      tr.hidden = !visible;
      if (visible) shown++;
    });
    for (const g of groups) for (const [v, b] of g.buttons) b.setAttribute("aria-pressed", String(g.selected.has(v)));
    for (const g of groups) {
      if (!g.mapBox) continue;
      const src = g.filter.maps[[...g.selected][0]];
      g.mapBox.hidden = !src;
      if (src && g.mapBox.querySelector("iframe")?.src !== new URL(src).href) {
        // <details> gives an accessible show/hide toggle; the choice is remembered across re-renders.
        const details = Object.assign(document.createElement("details"), { open: !mapCollapsed });
        details.append(
          Object.assign(document.createElement("summary"), { textContent: "Map" }),
          Object.assign(document.createElement("iframe"), { src, title: "Region map", loading: "lazy" }),
        );
        details.addEventListener("toggle", () => (mapCollapsed = !details.open));
        g.mapBox.replaceChildren(details);
      }
    }
    clear.hidden = !groups.some((g) => g.selected.size);
    status.textContent = `Showing ${shown} of ${trs.length} events`;
  }
  // Yellow chips: the event types / regions of the events the selected person is signed up for
  // (the green rows). Re-run whenever attendee lists load or the person changes.
  box.markSignedUp = () => {
    for (const g of groups) {
      const mine = new Set();
      trs.forEach((tr, i) => {
        if (tr.classList.contains("attending")) mine.add(g.filter.valueOf(rows[i], headers));
      });
      for (const [v, b] of g.buttons) b.classList.toggle("signed-up", mine.has(v));
    }
  };
  apply();
}
let allToken = 0;
async function showAllEvents() {
  const token = ++allToken;
  allBox.textContent = "Loading…";
  try {
    const data = await loadEvents("");
    if (token !== allToken) return;
    renderEvents(data, "", allBox);
    addFilters(allBox, data, [typeFilter, regionFilter]);
    updateEventHighlights();
    prefetchAttendees(); // loads every event's attendee list (one per registration, ~50) to find the person's events
  } catch (err) {
    if (token === allToken) allBox.textContent = `Could not load events: ${err.message}`;
  }
}

// Events / Results view switcher.
const tabs = [...document.querySelectorAll(".segmented [data-view]")];
function showView(view) {
  for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.view === view));
  for (const v of ["all", "results"]) document.getElementById(`panel-${v}`).hidden = v !== view;
  if (view === "all") showAllEvents();
}
for (const tab of tabs) tab.addEventListener("click", () => showView(tab.dataset.view));

// Size each table frame to end at the bottom of the window, so its horizontal scrollbar stays in view
// however tall or short the window is (CSS alone can't know how far down the page the frame starts).
function fitTableFrames() {
  const minHeight = 15 * parseFloat(getComputedStyle(document.documentElement).fontSize);
  for (const wrap of document.querySelectorAll(".table-wrap")) {
    if (wrap.closest("#attendees-body") || !wrap.offsetParent) continue; // overlay scrolls itself; skip hidden tabs
    const top = wrap.getBoundingClientRect().top + window.scrollY; // position on the page, not the screen
    const height = `${Math.max(minHeight, Math.floor(window.innerHeight - top - 16))}px`;
    if (wrap.style.maxHeight !== height) wrap.style.maxHeight = height;
  }
}
window.addEventListener("resize", fitTableFrames);
// Content above the tables changes size (new tables, filters/map/columns opening, tab switches).
new ResizeObserver(fitTableFrames).observe(document.querySelector("main"));

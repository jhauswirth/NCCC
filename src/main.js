import people from "./names.json";

document.getElementById("year").textContent = new Date().getFullYear();

const DETAIL_URL =
  "https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/PointsCalculations.php?action=detailReport&NCCCNumber=";

const select = document.getElementById("member-select");
const frame = document.getElementById("member-details");

// Two people can share a name, so show the NCCC number when that happens.
const counts = {};
for (const p of people) counts[p.name] = (counts[p.name] ?? 0) + 1;

const list = document.getElementById("member-list");
const byLabel = new Map(); // dropdown text -> NCCC number
for (const p of people) {
  const label = counts[p.name] > 1 ? `${p.name} (${p.nccc})` : p.name;
  byLabel.set(label.toLowerCase(), p.nccc);
  list.append(new Option(label));
}

select.addEventListener("input", () => {
  const nccc = byLabel.get(select.value.trim().toLowerCase());
  if (nccc) {
    frame.src = DETAIL_URL + encodeURIComponent(nccc);
    frame.hidden = false;
  } else {
    frame.removeAttribute("src");
    frame.hidden = true;
  }
});

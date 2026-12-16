import people from "./names.json";

document.getElementById("year").textContent = new Date().getFullYear();

const DETAIL_URL =
  "https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/PointsCalculations.php?action=detailReport&NCCCNumber=";

const select = document.getElementById("member-select");
const frame = document.getElementById("member-details");

// Two people can share a name, so show the NCCC number when that happens.
const counts = {};
for (const p of people) counts[p.name] = (counts[p.name] ?? 0) + 1;

for (const p of people) {
  const label = counts[p.name] > 1 ? `${p.name} (${p.nccc})` : p.name;
  select.add(new Option(label, p.nccc));
}

select.addEventListener("change", () => {
  if (select.value) {
    frame.src = DETAIL_URL + encodeURIComponent(select.value);
    frame.hidden = false;
  } else {
    frame.removeAttribute("src");
    frame.hidden = true;
  }
});

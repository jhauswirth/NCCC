// Fetches the NCCC Men's Regional Points report and writes src/names.json
// with each person's "First Last" name and NCCC number. Run with: pnpm fetch-names
import { writeFile } from "node:fs/promises";

const SOURCE_URL =
  "https://www.corvettesnccc.org/NCCCCompetitionDatabase/2026/Programs/PointsCalculations.php?action=mensRegionalPointsReport&region=RM";

const res = await fetch(SOURCE_URL);
if (!res.ok) throw new Error(`Request failed: ${res.status}`);
const html = (await res.text()).replace(/<!--[\s\S]*?-->/g, "");

const titleCase = (s) =>
  s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, p, c) => p + c.toUpperCase());

const people = new Map(); // NCCC number -> { name, nccc }
for (const row of html.match(/<tr align="center">[\s\S]*?<\/tr>/gi) ?? []) {
  const cells = [...row.matchAll(/<td>([\s\S]*?)<\/td>/gi)].map((m) => m[1].trim());
  const [, first, last, nccc] = cells; // Place, First, Last, NCCC Number, ...
  if (first && last && nccc) people.set(nccc, { name: titleCase(`${first} ${last}`), nccc });
}

const sorted = [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
await writeFile(new URL("../src/names.json", import.meta.url), JSON.stringify(sorted, null, 2) + "\n");
console.log(`Wrote ${sorted.length} people to src/names.json`);

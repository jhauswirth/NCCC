import names from "./names.json";

document.getElementById("year").textContent = new Date().getFullYear();

const select = document.getElementById("member-select");
const selected = document.getElementById("member-selected");

for (const name of names) {
  select.add(new Option(name, name));
}
select.addEventListener("change", () => {
  selected.textContent = select.value ? `Selected: ${select.value}` : "";
});

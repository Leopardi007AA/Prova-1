// iPhone end-of-support lookup using endoflife.date API v1.
const model = document.getElementById("model");
const result = document.getElementById("result");
let releases = [];

async function load() {
  try {
    const res = await fetch("https://endoflife.date/api/v1/products/iphone");
    if (!res.ok) throw new Error(res.status);
    releases = (await res.json()).result.releases;
    model.replaceChildren(new Option("Choose a model", ""));
    releases.forEach(r => model.add(new Option(r.label || r.name, r.name)));
  } catch (e) {
    result.textContent = "Could not load data. Try again later.";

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
  }
}

model.addEventListener("change", () => {
  const r = releases.find(x => x.name === model.value);
  if (!r) { result.textContent = ""; return; }
  if (r.eolFrom) result.textContent = "Support end date: " + r.eolFrom;
  else result.textContent = r.isEol ? "Support has ended." : "No end date announced yet.";
});

load();

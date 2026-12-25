// Last Day. Device data: endoflife.date API v1; service data: data.js.
// This file implements the B (functions) role and preserves the shared file contract.
const $ = id => document.getElementById(id);
const PRODUCTS = {
  iphone: "iPhone", ipad: "iPad", pixel: "Google Pixel", "samsung-mobile": "Samsung Galaxy",
  windows: "Windows", macos: "macOS", android: "Android", ios: "iOS"
};
const productCache = new Map();
let lang = "en";
let current = null;
let shelf = [];
let requestVersion = 0;

try {
  const savedLang = localStorage.getItem("lang");
  lang = savedLang === "it" || savedLang === "en"
    ? savedLang
    : (navigator.language && navigator.language.toLowerCase().startsWith("it") ? "it" : "en");
} catch (e) {
  lang = navigator.language && navigator.language.toLowerCase().startsWith("it") ? "it" : "en";
}

function t(key) {
  const translations = window.I18N || {};
  return (translations[lang] && translations[lang][key]) ||
    (translations.en && translations.en[key]) || key;
}

function services() {
  return Array.isArray(window.SERVICES) ? window.SERVICES : [];
}

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (cls) node.className = cls;
  return node;
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function localDate(value) {
  if (!validDate(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysTo(value) {
  const target = localDate(value);
  if (!target) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function status(item) {
  const remaining = item && validDate(item.date) ? daysTo(item.date) : null;
  if (remaining !== null) {
    if (remaining < 0) return { cls: "red", text: t("ended"), act: "actEnded" };
    return {
      cls: remaining <= 90 ? "red" : remaining <= 365 ? "amber" : "green",
      text: t("daysLeft").replace("{n}", remaining),
      act: remaining <= 365 ? "actSoon" : "actOk"
    };
  }
  return item && item.ended
    ? { cls: "red", text: t("ended"), act: "actEnded" }
    : { cls: "grey", text: t("noDate"), act: "actNone" };
}

function sourceUrl(value, fallback) {
  try {
    const url = new URL(value || fallback);
    return url.protocol === "https:" ? url.href : fallback;
  } catch (e) {
    return fallback;
  }
}

async function getProduct(slug) {
  if (!Object.prototype.hasOwnProperty.call(PRODUCTS, slug)) throw new Error("Unknown product");
  if (!productCache.has(slug)) {
    const pending = fetch("https://endoflife.date/api/v1/products/" + encodeURIComponent(slug))
      .then(response => {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(payload => {
        const product = payload && payload.result;
        if (!product || !Array.isArray(product.releases)) throw new Error("Invalid product data");
        return product;
      });
    productCache.set(slug, pending);
    pending.catch(() => productCache.delete(slug));
  }
  return productCache.get(slug);
}

function fillProducts() {
  const select = $("product");
  const chosen = select.value;
  select.replaceChildren(new Option(t("choose"), ""));
  Object.entries(PRODUCTS).forEach(([value, label]) => select.add(new Option(label, value)));
  if (services().length) select.add(new Option(t("services"), "services"));
  select.value = chosen;
}

function showResult() {
  const add = $("add");
  add.disabled = !current;
  const result = $("result");
  if (!current) {
    result.replaceChildren();
    return;
  }
  const source = el("a", t("source"), "source");
  source.href = current.source;
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  const dateText = current.date && validDate(current.date) ? " (" + current.date + ")" : "";
  result.replaceChildren(el("span", status(current).text + dateText + " · "), source);
}

function serviceItem(service) {
  if (!service || typeof service.name !== "string" || !service.name.trim()) return null;
  let officialSource;
  try {
    officialSource = new URL(service.source);
    if (officialSource.protocol !== "https:") return null;
  } catch (e) {
    return null;
  }
  const todo = {};
  ["en", "it"].forEach(language => {
    const what = service[language === "en" ? "whatEn" : "whatIt"] || "";
    const action = service[language === "en" ? "actionEn" : "actionIt"] || "";
    todo[language] = [what, action].filter(Boolean).join(" ");
  });
  return {
    id: "service:" + service.name,
    name: service.name,
    date: validDate(service.date) ? service.date : null,
    ended: false,
    source: officialSource.href,
    todo
  };
}

function releaseItem(slug, product, release) {
  if (!release || typeof release.name !== "string" || !release.name) return null;
  const prefix = PRODUCTS[slug];
  const rawLabel = typeof release.label === "string" && release.label ? release.label : release.name;
  const aliases = slug === "pixel" ? ["Pixel"] : slug === "samsung-mobile" ? ["Galaxy"] : [];
  const matchedPrefix = [prefix, ...aliases].find(candidate =>
    rawLabel.toLowerCase().startsWith(candidate.toLowerCase())
  );
  const label = matchedPrefix ? rawLabel.slice(matchedPrefix.length).trimStart() : rawLabel;
  return {
    id: slug + ":" + release.name,
    name: [prefix, label].filter(Boolean).join(" "),
    date: validDate(release.eolFrom) ? release.eolFrom : null,
    ended: !!release.isEol,
    source: sourceUrl(product.links && product.links.html, "https://endoflife.date/" + slug)
  };
}

async function loadModels() {
  const slug = $("product").value;
  const version = ++requestVersion;
  current = null;
  showResult();
  const modelSelect = $("model");
  modelSelect.replaceChildren(new Option(t("choose"), ""));
  if (!slug) return;

  try {
    let list;
    if (slug === "services") {
      list = services().map(serviceItem).filter(Boolean);
    } else {
      const product = await getProduct(slug);
      list = product.releases.map(release => releaseItem(slug, product, release)).filter(Boolean);
    }
    if (version !== requestVersion || slug !== $("product").value) return;
    list.forEach((item, index) => modelSelect.add(new Option(item.name, String(index))));
    modelSelect.onchange = () => {
      current = list[Number(modelSelect.value)] || null;
      showResult();
    };
  } catch (error) {
    if (version !== requestVersion || slug !== $("product").value) return;
    $("result").textContent = t("error");
  }
}

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(node => {
    node.textContent = t(node.dataset.i18n);
  });
}

function saveShelf() {
  try {
    localStorage.setItem("shelf", JSON.stringify(shelf));
  } catch (e) {
    // The app remains usable for this session when browser storage is unavailable.
  }
}

function order(item) {
  if (validDate(item.date)) return daysTo(item.date);
  return item.ended ? -1 : Infinity;
}

function renderShelf() {
  const box = $("shelf");
  if (!shelf.length) {
    box.replaceChildren(el("p", t("empty"), "empty"));
    return;
  }

  const cards = [...shelf]
    .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name))
    .map(item => {
      const itemStatus = status(item);
      const card = el("div", "", "card " + itemStatus.cls);
      const actions = el("div", "", "actions");
      const link = el("a", t("source"), "source");
      link.href = item.source;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const remove = el("button", t("remove"), "remove");
      remove.type = "button";
      remove.onclick = () => {
        shelf = shelf.filter(saved => saved.id !== item.id);
        saveShelf();
        renderShelf();
      };
      if (validDate(item.date) && daysTo(item.date) >= 0) actions.append(reminderButton(item));
      actions.append(remove);
      card.append(
        el("h3", item.name),
        el("p", itemStatus.text, "days"),
        el("p", item.todo && item.todo[lang] ? item.todo[lang] : t(itemStatus.act)),
        link,
        actions
      );
      return card;
    });
  box.replaceChildren(...cards);
  const next = shelf
    .filter(item => validDate(item.date) && daysTo(item.date) >= 0)
    .sort((a, b) => daysTo(a.date) - daysTo(b.date))[0];
  const ended = shelf.filter(item =>
    (validDate(item.date) && daysTo(item.date) < 0) || (!validDate(item.date) && item.ended)
  ).length;
  const summary = [];
  if (next) {
    const heading = lang === "it" ? "Prossima partenza: " : "Next departure: ";
    summary.push(heading + next.name + ", " + t("daysLeft").replace("{n}", daysTo(next.date)) + ".");
  }
  if (ended) summary.push((lang === "it" ? "Già terminati: " : "Already ended: ") + ended + ".");
  if (summary.length) box.prepend(el("p", summary.join(" "), "next"));
}

function startShelf() {
  try {
    const saved = JSON.parse(localStorage.getItem("shelf") || "null");
    if (Array.isArray(saved)) {
      const seen = new Set();
      shelf = saved.filter(item => {
        if (!item || typeof item.id !== "string" || typeof item.name !== "string" || seen.has(item.id)) return false;
        seen.add(item.id);
        item.date = validDate(item.date) ? item.date : null;
        item.source = sourceUrl(item.source, "https://endoflife.date/");
        return true;
      });
    }
  } catch (e) {
    shelf = [];
  }

  $("add").onclick = () => {
    if (!current) return;
    if (shelf.some(item => item.id === current.id)) {
      $("msg").textContent = t("added");
      return;
    }
    shelf.push(current);
    saveShelf();
    renderShelf();
    $("msg").textContent = "";
  };
  renderShelf();
}

function icsEscape(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

function reminderButton(item) {
  const button = el("button", t("remind"), "ics");
  button.type = "button";
  button.onclick = () => {
    const expiry = localDate(item.date);
    if (!expiry) return;
    const reminder = new Date(expiry);
    reminder.setDate(reminder.getDate() - 30);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = reminder < today ? expiry : reminder;
    const stamp = date => String(date.getFullYear()) +
      String(date.getMonth() + 1).padStart(2, "0") + String(date.getDate()).padStart(2, "0");
    const uid = encodeURIComponent(item.id).replace(/%/g, "-") + "@lastday";
    const summary = icsEscape("Last Day: " + item.name + " (" + item.date + ")");
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LastDay//EN", "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT", "UID:" + uid,
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""),
      "DTSTART;VALUE=DATE:" + stamp(start), "SUMMARY:" + summary,
      "END:VEVENT", "END:VCALENDAR", ""
    ];
    const blobUrl = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = "last-day-reminder.ics";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  };
  return button;
}

function startExtras() {
  $("share").onclick = async () => {
    const lines = ["Last Day"];
    shelf.forEach(item => lines.push(item.name + ": " + status(item).text + (validDate(item.date) ? " (" + item.date + ")" : "")));
    lines.push(location.href);
    const text = lines.join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "Last Day", text });
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        $("msg").textContent = t("copied");
      } else {
        throw new Error("Sharing and clipboard are unavailable");
      }
    } catch (error) {
      if (error && error.name !== "AbortError") $("msg").textContent = t("error");
    }
  };

  $("lang").onclick = () => {
    lang = lang === "en" ? "it" : "en";
    try { localStorage.setItem("lang", lang); } catch (e) {}
    applyLang();
    fillProducts();
    loadModels();
    renderShelf();
    $("msg").textContent = "";
  };
}

function init() {
  applyLang();
  fillProducts();
  $("product").onchange = loadModels;
  loadModels();
  startShelf();
  startExtras();
}

init();

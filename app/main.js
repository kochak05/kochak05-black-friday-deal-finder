// The deal finder: every deal and a page for each, on hash routes. The deals
// live in data.js, so the site needs no network to show them; each deal links
// out to its store.
//
//   #/                    the board, with search and filters
//   #/?q=...&category=... the board with filters pre-applied (used by the
//                         search screenshot: the filter state is in the URL)
//   #/deal/<id>           one deal, in full
//
// window.__shotReady is false while a page renders and true once it is on
// screen, so a screenshot script knows when to capture.

import { categories, deals, stores } from "./data.js";
import { cards, deal, list, missing } from "./views.js";

const app = document.getElementById("app");

const percentOff = (d) => 1 - d.price / d.was;

function applyFilters(all, f) {
  const q = f.q.trim().toLowerCase();
  const min = f.minOff === "" ? 0 : Number(f.minOff) / 100;
  const shown = all.filter(
    (d) =>
      (q === "" || `${d.title} ${d.store} ${d.category}`.toLowerCase().includes(q)) &&
      (f.category === "" || d.category === f.category) &&
      (f.store === "" || d.store === f.store) &&
      percentOff(d) >= min,
  );
  const by = {
    off: (a, b) => percentOff(b) - percentOff(a),
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    save: (a, b) => b.was - b.price - (a.was - a.price),
  }[f.sort] || ((a, b) => percentOff(b) - percentOff(a));
  return [...shown].sort(by);
}

function readFiltersFromHash() {
  const query = location.hash.startsWith("#/?") ? location.hash.slice(3) : "";
  const params = new URLSearchParams(query);
  return {
    q: params.get("q") ?? "",
    category: categories.includes(params.get("category") ?? "") ? params.get("category") : "",
    store: stores.includes(params.get("store") ?? "") ? params.get("store") : "",
    minOff: ["", "20", "40", "50"].includes(params.get("minOff") ?? "") ? params.get("minOff") : "",
    sort: ["off", "price-asc", "price-desc", "save"].includes(params.get("sort") ?? "") ? params.get("sort") : "off",
  };
}

function render() {
  window.__shotReady = false;
  const match = location.hash.match(/^#\/deal\/([^/?]+)/);
  if (match) {
    const found = deals.find((d) => d.id === decodeURIComponent(match[1]));
    document.title = `${found ? found.title : "Not found"} | Black Friday Deal Finder`;
    app.innerHTML = found ? deal(found) : missing();
  } else {
    document.title = "Black Friday Deal Finder";
    const filters = readFiltersFromHash();
    const all = { deals, categories, stores };
    app.innerHTML = list(all, filters, applyFilters(deals, filters));
    const form = app.querySelector("#filters");
    const grid = app.querySelector("#grid");
    const count = app.querySelector("#count");
    const refresh = () => {
      const data = new FormData(form);
      const next = {
        q: data.get("q") ?? "",
        category: data.get("category") ?? "",
        store: data.get("store") ?? "",
        minOff: data.get("minOff") ?? "",
        sort: data.get("sort") ?? "off",
      };
      const shown = applyFilters(deals, next);
      grid.innerHTML = cards(shown);
      count.textContent = `Showing ${shown.length} of ${deals.length} deals`;
    };
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    app.querySelector("#clear").addEventListener("click", () => {
      form.reset();
      refresh();
    });
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

window.addEventListener("hashchange", render);
render();

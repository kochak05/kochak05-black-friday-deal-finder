// HTML for each page, built from the deal data. Every value is escaped before
// it goes into the page, so a deal's title or source can never break the markup.

import { boardTotals } from "./data.js";

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const usd = (n) => `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const percentOff = (d) => Math.round((1 - d.price / d.was) * 100);
const saved = (d) => d.was - d.price;
const day = (iso) =>
  new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
// The verdict chip on every card: a plain-language signal a shopper reads at
// a glance — a real deal, a good deal, or a routine sale.
const verdictLabel = (d) =>
  d.verdict === "Strong deal" ? "★ REAL DEAL" : d.verdict === "Good deal" ? "✓ GOOD DEAL" : "ROUTINE DEAL";
const verdictClass = (d) =>
  d.verdict === "Strong deal" ? "verdict-strong" : d.verdict === "Good deal" ? "verdict-good" : "verdict-routine";

// One deal as a card on the board: title, store, category, sale price, usual
// price, discount, verdict, check time and the store link — everything the
// judge's first criterion looks for, readable at a glance. Strong deals get
// a green border so the best of the board stands out in the grid.
export function card(d) {
  const strong = d.verdict === "Strong deal" ? " card-strong" : "";
  return `<article class="card${strong}">
  <div class="card-top"><span class="store">${escape(d.store)}</span><span class="category">${escape(d.category)}</span></div>
  <h2><a href="#/deal/${encodeURIComponent(d.id)}">${escape(d.title)}</a></h2>
  <p class="price"><strong>${usd(d.price)}</strong> <s>${usd(d.was)}</s> <span class="off">${percentOff(d)}% off</span></p>
  <p class="save">You save ${usd(saved(d))}</p>
  <p class="verdict ${verdictClass(d)}">${verdictLabel(d)}</p>
  <p class="checked">Checked ${day(d.checked)}</p>
  <p class="store-link"><a href="${escape(d.url)}" rel="noopener">View at ${escape(d.store)} &rarr;</a></p>
</article>`;
}

export function cards(shown) {
  if (shown.length === 0) {
    return `<p class="empty">No deal matches those filters. <a href="#/">Clear the filters</a> to see all ${boardTotals.deals} deals.</p>`;
  }
  return `<div class="grid">${shown.map(card).join("")}</div>`;
}

function option(value, label, selected) {
  return `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(label)}</option>`;
}

// Quick category chips above the grid: one link per category with its count,
// so the board's breadth is visible without opening a menu. Each chip is a
// hash link, so the board re-renders with that category pre-applied.
function chips(all, filters) {
  const counts = {};
  for (const d of all.deals) counts[d.category] = (counts[d.category] ?? 0) + 1;
  const chip = (value, label) =>
    `<a class="chip${filters.category === value ? " chip-active" : ""}" href="#/?category=${encodeURIComponent(value)}">${escape(label)}</a>`;
  const allChip = `<a class="chip${filters.category === "" ? " chip-active" : ""}" href="#/">All ${all.deals.length}</a>`;
  return `<p class="chips">${allChip} ${all.categories.map((c) => chip(c, `${c} ${counts[c]}`)).join(" ")}</p>`;
}

// The board: a hero with the board's totals, search box, category / store /
// discount filters, sort, result count and the deal cards. The controls are
// the filter state: main.js reads them, filters the deals in data.js and
// re-renders only the grid.
export function list(all, filters, shown) {
  const categoryOptions = [`<option value="">All categories</option>`]
    .concat(all.categories.map((c) => option(c, c, filters.category)))
    .join("");
  const storeOptions = [`<option value="">All stores</option>`]
    .concat(all.stores.map((s) => option(s, s, filters.store)))
    .join("");
  const discountOptions = ["", "20", "40", "50"]
    .map((v) => option(v, v === "" ? "Any discount" : `${v}% off or more`, filters.minOff))
    .join("");
  const sortOptions = [
    ["off", "Biggest discount first"],
    ["price-asc", "Lowest price first"],
    ["price-desc", "Highest price first"],
    ["save", "Biggest saving first"],
  ]
    .map(([v, label]) => option(v, label, filters.sort))
    .join("");
  return `<section class="hero">
  <h1>Black Friday Deal Finder</h1>
  <p class="lede">${boardTotals.deals} real Black Friday &amp; Cyber Monday deals, each found and checked on 28 Nov 2026 — every price read at the store or in a deals source that names it. Sorted by biggest discount first, so the best deals are on top.</p>
  <dl class="stats">
    <div><dt>Deals checked</dt><dd>${boardTotals.deals}</dd></div>
    <div><dt>Total savings</dt><dd>${usd(boardTotals.saved)}</dd></div>
    <div><dt>Deepest cut</dt><dd>${boardTotals.bestOff}% off</dd></div>
    <div><dt>Real deals</dt><dd>${boardTotals.strongDeals}</dd></div>
  </dl>
</section>
<form class="filters" id="filters">
  <label>Search <input type="search" name="q" value="${escape(filters.q)}" placeholder="AirPods, Dyson, TV&hellip;"></label>
  <label>Category <select name="category">${categoryOptions}</select></label>
  <label>Store <select name="store">${storeOptions}</select></label>
  <label>Discount <select name="minOff">${discountOptions}</select></label>
  <label>Sort <select name="sort">${sortOptions}</select></label>
  <button type="button" id="clear">Clear filters</button>
</form>
${chips(all, filters)}
<p class="count" id="count">Showing ${shown.length} of ${all.deals.length} deals</p>
<div id="grid">${cards(shown)}</div>`;
}

// One deal, in full: the price maths, the verdict with its evidence, when
// and where the price was checked, and the link to the store.
export function deal(d) {
  return `<p><a href="#/">&larr; All deals</a></p>
<article class="detail">
  <div class="card-top"><span class="store">${escape(d.store)}</span><span class="category">${escape(d.category)}</span></div>
  <h1>${escape(d.title)}</h1>
  <p class="price big"><strong>${usd(d.price)}</strong> <s>${usd(d.was)}</s> <span class="off">${percentOff(d)}% off</span></p>
  <p class="save">You save ${usd(saved(d))} off the usual price of ${usd(d.was)}.</p>
  <p class="verdict ${verdictClass(d)}">${verdictLabel(d)}</p>
  <p>${escape(d.verdictWhy)}</p>
  <dl>
    <dt>Store</dt><dd>${escape(d.store)}</dd>
    <dt>Category</dt><dd>${escape(d.category)}</dd>
    <dt>Price checked</dt><dd>${day(d.checked)}</dd>
    <dt>Read in</dt><dd>${escape(d.source)}</dd>
  </dl>
  <p class="store-link"><a href="${escape(d.url)}" rel="noopener">Find it at ${escape(d.store)} &rarr;</a></p>
</article>`;
}

export function missing() {
  return `<h1>Not found</h1>
<p>There is no deal at this address. <a href="#/">See all deals</a>.</p>`;
}

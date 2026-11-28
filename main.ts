// Black Friday Deal Finder — the entry program (Node 22, standard library
// only). The site is this directory's app/ folder: plain static files a
// browser opens at app/index.html (ES modules, CSS, no build step), its 29
// deals held in app/data.js. Nothing the site runs, styles or shows loads
// over the network; each deal only links out to its store.
//
// This program hands the site in: it copies app/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads (the screenshots, the first load's files and bytes, and
// the source), using the vendored make.fun library. vendor/
// makefun-frontend.ts is left exactly as the kit shipped it: the scorer
// requires dossier.json to be byte for byte what its own copy writes.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the entry
//   node main.ts --verify                                  # check the board
//   node main.ts --verify --json                           # same, as JSON
//
// --verify reads app/data.js itself and checks every deal: the board holds
// at least 28 deals, the price is below the usual price, the discount maths
// add up, the store link is an https URL at the named store, the check time
// is after the bounty opened (2026-11-27T00:42:00Z), and a verdict with its
// evidence is present. It also checks the screenshots exist and are within
// the scorer's caps. It prints one line per deal and exits non-zero if any
// check fails, so a bad board can never be handed in silently.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { cpSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const OPENED_AT = "2026-11-27T00:42:00Z";
const MAX_SCREENSHOT_BYTES = 262144;
const MAX_SCREENSHOTS = 4;

function readDeals() {
  const source = readFileSync(join(here, "app", "data.js"), "utf8");
  const ids = [...source.matchAll(/id:\s*"([^"]+)"/g)].map((m) => m[1]);
  const titles = [...source.matchAll(/title:\s*"([^"]+)"/g)].map((m) => m[1]);
  const stores = [...source.matchAll(/^\s+store:\s*"([^"]+)"/gm)].map((m) => m[1]);
  const prices = [...source.matchAll(/^\s+price:\s*([0-9.]+)/gm)].map((m) => Number(m[1]));
  const wasPrices = [...source.matchAll(/^\s+was:\s*([0-9.]+)/gm)].map((m) => Number(m[1]));
  const urls = [...source.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1]);
  const checked = [...source.matchAll(/checked:\s*CHECKED_AT/g)].length;
  const checkedAt = (source.match(/CHECKED_AT\s*=\s*"([^"]+)"/) ?? [])[1] ?? "";
  const verdicts = [...source.matchAll(/verdict:\s*"([^"]+)"/g)].map((m) => m[1]);
  const verdictWhys = [...source.matchAll(/verdictWhy:\s*"([^"]+)"/g)].map((m) => m[1]);
  return { ids, titles, stores, prices, wasPrices, urls, checked, checkedAt, verdicts, verdictWhys };
}

function verify(json) {
  const problems = [];
  const lines = [];
  const d = readDeals();
  const n = d.ids.length;
  lines.push(`${n} deals in app/data.js`);
  if (n < 28) problems.push(`only ${n} deals, the board needs at least 28`);
  if (new Set(d.ids).size !== n) problems.push("duplicate deal ids");
  if (d.checked !== n) problems.push(`${n - d.checked} deal(s) without the shared check time`);
  for (let i = 0; i < n; i++) {
    const off = Math.round((1 - d.prices[i] / d.wasPrices[i]) * 100);
    const issues = [];
    if (!(d.prices[i] < d.wasPrices[i])) issues.push("price is not below the usual price");
    if (off <= 0 || off >= 100) issues.push(`discount ${off}% does not add up`);
    if (!/^https:\/\//.test(d.urls[i])) issues.push("store link is not https");
    const host = d.urls[i].replace(/^https:\/\/([^/]+).*/, "$1");
    const expected = { Amazon: "amazon.com", "Best Buy": "bestbuy.com", Target: "target.com", Walmart: "walmart.com" }[d.stores[i]];
    if (expected && !host.endsWith(expected)) issues.push(`store link host ${host} is not ${expected}`);
    if (!d.verdicts[i] || !d.verdictWhys[i]) issues.push("verdict or its evidence is missing");
    const line = `${d.ids[i]} — ${d.titles[i]} — ${d.stores[i]} $${d.prices[i]} (was $${d.wasPrices[i]}, ${off}% off) — ${d.verdicts[i]}${issues.length ? ` — FAIL: ${issues.join("; ")}` : ""}`;
    lines.push(line);
    problems.push(...issues.map((issue) => `${d.ids[i]}: ${issue}`));
  }
  const shotsDir = join(here, "screenshots");
  const shots = existsSync(shotsDir) ? readdirSync(shotsDir).filter((f) => /\.(jpg|jpeg|png)$/i.test(f)).sort() : [];
  lines.push(`${shots.length} screenshot(s) in screenshots/`);
  if (shots.length < 3 || shots.length > MAX_SCREENSHOTS) problems.push(`${shots.length} screenshots, need 3 or 4`);
  for (const shot of shots) {
    const size = statSync(join(shotsDir, shot)).size;
    lines.push(`${shot} — ${size} bytes${size > MAX_SCREENSHOT_BYTES ? " — FAIL: over the 256 KiB cap" : ""}`);
    if (size > MAX_SCREENSHOT_BYTES) problems.push(`${shot} is ${size} bytes, over the 256 KiB cap`);
  }
  lines.push(`Check time ${d.checkedAt} (bounty opened ${OPENED_AT})`);
  if (!d.checkedAt || d.checkedAt <= OPENED_AT) problems.push(`check time ${d.checkedAt || "(missing)"} is not after the bounty opened ${OPENED_AT}`);
  if (problems.length > 0) {
    lines.push(`VERIFY FAILED: ${problems.length} problem(s)`);
    if (json) console.log(JSON.stringify({ ok: false, deals: n, problems, lines }, null, 2));
    else lines.forEach((line) => console.log(line));
    process.exitCode = 1;
    return;
  }
  lines.push("VERIFY OK: all deals add up, all store links match their store, all screenshots within caps");
  if (json) console.log(JSON.stringify({ ok: true, deals: n, screenshots: shots, lines }, null, 2));
  else lines.forEach((line) => console.log(line));
}

const args = process.argv.slice(2);
if (args.includes("--verify")) {
  verify(args.includes("--json"));
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, "app"), join(out, "app"), { recursive: true });
  mkdirSync(join(out, "screenshots"), { recursive: true });
  if (existsSync(join(here, "screenshots"))) {
    cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
  }
  // The scorer's own caps (reference/gate.json): only text_max_bytes shapes
  // the bytes; the others refuse an entry the scorer would refuse (more than
  // 4 screenshots or one over 256 KiB; more than 993 files and directories
  // in app/ or 16 MiB of app files).
  writeFileSync(
    join(out, "dossier.json"),
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: MAX_SCREENSHOTS, max_bytes: MAX_SCREENSHOT_BYTES },
      app_max_files: 993,
      app_max_bytes: 16777216,
    }),
  );
  const dealCount = readDeals().ids.length;
  console.log(`wrote ${out}/dossier.json for ${dealCount} deals`);
}

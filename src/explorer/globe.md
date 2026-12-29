---
title: Globe
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getSectors, getMeta, getWorld, getWorldLow, bankFilter, bankNote, lending, splitActive, inSplit, splitNote} from "../components/data.js";
import {BASES, money, count, share, PARTIAL_YEAR_NOTE} from "../components/format.js";
import {basisInput, bankInput, splitEibInput, yearInput, countryInput, lendingInput, measureInput, controlRow, FIRST_YEAR, LAST_YEAR, WORLD} from "../components/controls.js";
import {thresholds, thresholdLegend, miniBars} from "../components/charts.js";
import {globe} from "../components/globe.js";
import {grapher, dataTable} from "../components/grapher.js";
import {sectorSeries} from "../components/sectors.js";
import {disbursedCover} from "../components/views.js";
```

# MDB lending around the globe

<p class="prose">Each country is shaded by what the multilateral development banks approved for it in the chosen year, or, with <strong>Disbursed</strong>, by what they paid out to it. Drag to turn the globe, scroll or use the buttons to zoom, and click a country (or pick it from the list) for its figures; click it again to come back to the whole world. Press play to watch the years go by, and switch banks on or off to see what each one lends.</p>

```js
const [banks, countries, sectors, meta, world, worldLow, dyad, unallocated, sectorCy, disbursements, disbursementCoverage, odaRows] = await Promise.all([
  getBanks(), getCountries(), getSectors(), getMeta(), getWorld(), getWorldLow(), load("dyad"), load("unallocated"), load("sector_cy"),
  load("disbursements"), load("disbursement_coverage"), load("oda_recipients")
]);
const names = new Map(countries.map((c) => [c.iso3, c.name]));
const sectorList = sectorSeries(sectors);
// Fixed fills. They live here, not in the cell that recolours for each year:
// the globe cell uses NO_DATA, and depending on that cell would rebuild the
// globe (and reset its view) at every year, price or bank-set change.
const NO_DATA = "#e9ecef";
const ZERO = "#cfd6dd";
```

```js
const yearEl = yearInput({value: 2025});
const play = html`<button type="button" class="button button-plain" aria-pressed="false" style="padding:.45rem .8rem">▶ Play</button>`;
const measureEl = measureInput();
const basisEl = basisInput();
const setEl = bankInput(banks);
const eibEl = splitEibInput();
const countryEl = countryInput(countries, {label: "Country", allowWorld: true, value: ""});
const splitEl = lendingInput();
display(controlRow(yearEl, play, measureEl, basisEl, splitEl, eibEl, countryEl, setEl));
```

```js
// Play steps through the years; pressing again pauses.
let timer = null;
function stop() {
  clearInterval(timer);
  timer = null;
  play.textContent = "▶ Play";
  play.setAttribute("aria-pressed", "false");
}
function step(to) {
  yearEl.value = to;
  yearEl.dispatchEvent(new Event("input", {bubbles: true}));
}
play.onclick = () => {
  if (timer) return stop();
  play.textContent = "❚❚ Pause";
  play.setAttribute("aria-pressed", "true");
  if (yearEl.value >= LAST_YEAR) step(FIRST_YEAR);
  timer = setInterval(() => (yearEl.value >= LAST_YEAR ? stop() : step(yearEl.value + 1)), 1200);
};
invalidation.then(stop);
```

```js
const year = Generators.input(yearEl);
const measure = Generators.input(measureEl);
const basisChoice = Generators.input(basisEl);
const set = Generators.input(setEl);
const splitEib = Generators.input(eibEl);
const country = Generators.input(countryEl);
const split = Generators.input(splitEl);
```

```js
// 2026 has no constant-price or PPP figures yet: the globe falls back to nominal US$.
const basis = year > BASES[basisChoice].lastYear ? "usd_nominal" : basisChoice;
const banksOn = bankFilter(banks, set, {splitEib});
// Lending under the guarantee and recipient filter (the full tables when both are All).
const lent = lending({dyad, unallocated, cube: sectorCy, split});
// Disbursed: what the banks reported to the OECD's CRS, which covers only the
// countries on the DAC List of ODA Recipients. A country on it gets a zero in
// a year some bank shown reported; any other country-year is not covered.
const disbursed = measure === "disbursed";
const [flowFrom, flowTo] = meta.flows.years;
const covered = disbursedCover(disbursementCoverage);
const reportingIn = (y) => banksOn.series.filter((s) => covered(s, y));
function disbursedByCountryYear() {
  const out = new Map();
  const cell = (iso3, y) => {
    if (!out.has(iso3)) out.set(iso3, new Map());
    if (!out.get(iso3).has(y)) out.get(iso3).set(y, {value: 0, n: null, eligible: null});
    return out.get(iso3).get(y);
  };
  const reporting = new Set(d3.range(flowFrom, flowTo + 1).filter((y) => reportingIn(y).length));
  for (const d of odaRows) if (reporting.has(d.year)) cell(d.iso3, d.year);
  for (const d of disbursements) if (d.iso3 != null && banksOn.has(d)) cell(d.iso3, d.year).value += banksOn.value(d, basis) ?? 0;
  return out;
}
const byCountryYear = disbursed ? disbursedByCountryYear() : d3.rollup(
  lent.dyad.filter((d) => banksOn.has(d) && d.n_operations != null),
  (v) => ({value: d3.sum(v, (d) => d[basis] ?? 0), n: d3.sum(v, (d) => d.n_operations ?? 0), eligible: v.filter((d) => d.eligible === 1).length}),
  (d) => d.iso3,
  (d) => d.year
);
const positive = [];
for (const years of byCountryYear.values()) for (const s of years.values()) if (s.value > 0) positive.push(s.value);
const cuts = thresholds(positive);
const colors = d3.quantize(d3.interpolateRgb("#d6e6f4", "#08306b"), cuts.length + 1);
const scale = d3.scaleThreshold(cuts, colors);
function fillFor(iso3) {
  const s = byCountryYear.get(iso3)?.get(year);
  if (!s) return NO_DATA;
  return s.value > 0 ? scale(s.value) : ZERO;
}
function describe(iso3, fallback) {
  const s = byCountryYear.get(iso3)?.get(year);
  const name = names.get(iso3) ?? fallback ?? iso3;
  if (!s && disbursed) return year > flowTo ? `${name}, ${year}: the CRS data end in ${flowTo}` : `${name}, ${year}: not covered (not on the DAC list, or no bank shown reported disbursements)`;
  if (!s) return `${name}: not in any bank’s data in ${year}`;
  if (disbursed) return s.value > 0 ? `${name}, ${year}: ${money(s.value, basis)} disbursed` : `${name}, ${year}: no disbursements reported`;
  return s.value > 0 ? `${name}, ${year}: ${money(s.value, basis)}` : `${name}, ${year}: no lending`;
}
```

```js
const globeWidth = Math.max(200, Math.min(720, width >= 960 ? width - 390 : width));
const tooltip = {fn: (iso3, name) => names.get(iso3) ?? name};
const g = globe({
  world,
  worldLow,
  countries,
  width: globeWidth,
  fill: () => NO_DATA,
  label: (iso3, name) => tooltip.fn(iso3, name),
  onSelect: (iso3) => {
    // null: the selected country was clicked again, back to the world view.
    const pick = iso3 ? countries.find((c) => c.iso3 === iso3) : WORLD;
    if (!pick) return;
    countryEl.value = pick;
    countryEl.dispatchEvent(new Event("input", {bubbles: true}));
  }
});
invalidation.then(() => g.destroy());
const panel = html`<div class="side-panel" aria-live="polite" aria-atomic="true"></div>`;
const legendBox = html`<div></div>`;
display(html`<div class="globe-layout"><div>${g.node}${legendBox}</div>${panel}</div>`);
```

```js
// Recolour when the year, prices or banks change.
g.setFill(fillFor);
tooltip.fn = describe;
legendBox.replaceChildren(thresholdLegend(cuts, colors, {label: `${disbursed ? "Disbursed" : "Approved"}, ${year}, ${BASES[basis].label}`, format: (v) => money(v, basis).replace(/\.0+(?=[a-z])/, "")}));
```

```js
// Turn the globe to the chosen country; "All countries" only clears the outline.
g.select(country.iso3 || null, {rotate: Boolean(country.iso3)});
```

```js
const series = banksOn.series;
const colorOf = new Map(series.map((s) => [s.key, s.color]));
// One country, or every country when "All countries" is chosen.
const iso3 = country.iso3;
const rows = disbursed
  ? disbursements.filter((d) => d.iso3 != null && (!iso3 || d.iso3 === iso3) && banksOn.has(d))
  : lent.dyad.filter((d) => (!iso3 || d.iso3 === iso3) && banksOn.has(d));
const lastPriced = BASES[basis].lastYear;
const allYears = d3.sum(rows.filter((d) => d.year <= lastPriced), (d) => d[basis] ?? 0);
const allOps = d3.sum(rows.filter((d) => d.year <= lastPriced), (d) => d.n_operations ?? 0);
const yearRows = rows.filter((d) => d.year === year);
const inYear = d3.sum(yearRows, (d) => d[basis] ?? 0);
const opsYear = d3.sum(yearRows, (d) => d.n_operations ?? 0);
const byLender = new Map();
for (const d of yearRows) for (const [key, value] of banksOn.values(d, basis)) if (value > 0) byLender.set(key, (byLender.get(key) ?? 0) + value);
const lenders = [...byLender].map(([key, value]) => ({label: key, value, color: colorOf.get(key), hatch: disbursed})).sort((a, b) => b.value - a.value);
const eligibleBanks = lent.dyad.filter((d) => d.iso3 === iso3 && d.year === year && banksOn.has(d) && d.eligible === 1).map((d) => d.bank);
const recipients = [...byCountryYear]
  .map(([code, years]) => ({label: names.get(code) ?? code, value: years.get(year)?.value ?? 0}))
  .filter((d) => d.value > 0)
  .sort((a, b) => b.value - a.value);
const sec = sectorCy.filter((d) => (!iso3 || d.iso3 === iso3) && d.year === year && banksOn.has(d) && (!splitActive(split) || inSplit(d, split)));
const secTotal = d3.sum(sec, (d) => d[basis] ?? 0);
const secInferred = d3.sum(sec, (d) => d[`${basis}_inferred`] ?? 0);
const bySector = d3.rollup(sec, (v) => d3.sum(v, (d) => d[basis] ?? 0), (d) => d.sector_group);
const sectorRows = sectorList.filter((s) => bySector.get(s.key) > 0).map((s) => ({label: s.label, value: bySector.get(s.key), color: s.color})).sort((a, b) => b.value - a.value);
const regional = disbursed
  ? d3.sum(disbursements.filter((d) => d.iso3 == null && d.year === year && banksOn.has(d)), (d) => banksOn.value(d, basis) ?? 0)
  : d3.sum(lent.unallocated.filter((u) => u.year === year && banksOn.has(u)), (u) => banksOn.value(u, basis) ?? 0);
const info = iso3 ? countries.find((c) => c.iso3 === iso3) : null;
const shownNote = bankNote(banks, set);
const splitText = disbursed ? "" : splitNote(sectorCy, split, {has: banksOn.has, years: [year], iso3: iso3 || undefined, basis});
const verb = disbursed ? "Disbursed" : "Approved";
const lastShown = disbursed ? Math.min(lastPriced, flowTo) : lastPriced;
const reporting = reportingIn(year);
const flowNote = disbursed ? html`<p class="note-inline">${year > flowTo
  ? `The CRS data end in ${flowTo}: pick an earlier year for disbursements.`
  : `Disbursed: what the banks paid out, as they reported it to the OECD’s Creditor Reporting System, which covers only the countries on the DAC List of ODA Recipients. ${reporting.length} of the ${series.length} ${series.length === 1 ? "bank" : "banks"} shown reported disbursements for ${year}.`}</p>` : "";
// Only one of the two panels below is built, so each node is inserted once.
const banksLine = shownNote || splitText ? html`<p class="note-inline">${[shownNote, splitText].filter(Boolean).join(" ")}</p>` : "";
const partialNote = year === 2026 ? html`<p class="note-inline">${year > BASES[basisChoice].lastYear ? `Shown in nominal US$: constant-price and PPP series end in ${BASES[basisChoice].lastYear}. ` : ""}${PARTIAL_YEAR_NOTE}</p>` : "";
const lenderBlock = lenders.length ? miniBars(lenders, {format: (v) => money(v, basis)}) : html`<p class="note-inline">${disbursed ? "No disbursements recorded this year." : "No lending recorded this year."}</p>`;
const sectorBlock = disbursed ? html`<h3>Sectors in ${year}</h3>
  <p class="note-inline">The site does not yet split disbursements by sector: switch to Approved to see the sectors.</p>
  <p class="note-inline">Not shown on the globe: ${money(regional, basis)} disbursed in ${year} to no single country.</p>` : html`<h3>Sectors in ${year}</h3>
  ${sectorRows.length ? miniBars(sectorRows, {format: (v) => `${money(v, basis)} · ${share(v / secTotal, 0)}`}) : html`<p class="note-inline">No sector data this year.</p>`}
  ${secInferred > 0 ? html`<p class="note-inline"><span class="badge">inferred</span> ${secInferred / secTotal < 0.01 ? "Under 1%" : share(secInferred / secTotal, 0)} of this amount has a DAC sector inferred from the loan’s own text (the bank gave none).</p>` : ""}
  <p class="note-inline">Not shown on the globe: ${money(regional, basis)} of regional operations in ${year} that name no single country.</p>`;
panel.replaceChildren(iso3 ? html`<div>
  <h2>${country.name}</h2>
  <p class="note-inline">${[info?.region, info?.income_group].filter(Boolean).join(" · ") || "—"}</p>
  ${banksLine}
  <div class="stat"><span>${verb} in ${year}</span><b>${disbursed && year > flowTo ? "–" : money(inYear, basis)}</b></div>
  ${disbursed ? "" : html`<div class="stat"><span>Operations in ${year}</span><b>${count(opsYear)}</b></div>`}
  <div class="stat"><span>All years, ${disbursed ? flowFrom : FIRST_YEAR}–${lastShown}</span><b>${money(allYears, basis)}</b></div>
  ${disbursed ? "" : html`<div class="stat"><span>Operations, all years</span><b>${count(allOps)}</b></div>`}
  <div class="stat"><span>Eligible to borrow from</span><b>${eligibleBanks.length} bank${eligibleBanks.length === 1 ? "" : "s"}</b></div>
  ${disbursed ? flowNote : partialNote}
  <h3>Lenders in ${year}</h3>
  ${lenderBlock}
  ${sectorBlock}
  <p class="note-inline">Click ${country.name} again, or choose “All countries” in the list, to see the whole world.</p>
  <p><a class="button button-plain" href=${`./country?iso3=${iso3}&year=${year}`}>Open the country page →</a></p>
</div>` : html`<div>
  <h2>All countries</h2>
  <p class="note-inline">Click a country on the globe, or pick it from the list, for its own figures; click it again to come back here.</p>
  ${banksLine}
  <div class="stat"><span>${verb} to countries in ${year}</span><b>${disbursed && year > flowTo ? "–" : money(inYear, basis)}</b></div>
  ${disbursed ? "" : html`<div class="stat"><span>Operations in ${year}</span><b>${count(opsYear)}</b></div>`}
  <div class="stat"><span>Countries ${disbursed ? "receiving disbursements" : "borrowing"} in ${year}</span><b>${count(recipients.length)}</b></div>
  <div class="stat"><span>All years, ${disbursed ? flowFrom : FIRST_YEAR}–${lastShown}</span><b>${money(allYears, basis)}</b></div>
  ${disbursed ? flowNote : partialNote}
  <h3>Largest recipients in ${year}</h3>
  ${recipients.length ? miniBars(recipients.slice(0, 10).map((d) => ({...d, hatch: disbursed})), {format: (v) => money(v, basis)}) : html`<p class="note-inline">${disbursed ? "No disbursements recorded this year." : "No lending recorded this year."}</p>`}
  <h3>Lenders in ${year}</h3>
  ${lenderBlock}
  ${sectorBlock}
</div>`);
```

```js
const tableRows = [...byCountryYear.entries()]
  .map(([iso3, years]) => ({iso3, country: names.get(iso3) ?? iso3, value: years.get(year)?.value ?? null, operations: years.get(year)?.n ?? null, eligible_banks: years.get(year)?.eligible ?? null}))
  .filter((d) => d.value != null)
  .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
display(grapher({
  title: `All countries, ${year}`,
  subtitle: `${disbursed ? "Disbursed" : "Lending approved"} per country, ${BASES[basis].label}; the same figures as the globe. Click a column to sort.`,
  filename: `mdb-${disbursed ? "disbursed" : "lending"}-by-country-${year}-${basis}`,
  rows: disbursed ? tableRows.map(({operations, eligible_banks, ...d}) => d) : tableRows,
  tabs: [{id: "table", label: "Table", render: () => Inputs.table(tableRows, {
    columns: disbursed ? ["country", "value"] : ["country", "value", "operations", "eligible_banks"],
    header: {country: "Country", value: BASES[basis].label, operations: "Operations", eligible_banks: "Eligible banks"},
    format: {
      country: (v, i, data) => html`<a href=${`./country?iso3=${data[i].iso3}&year=${year}`}>${v}</a>`,
      value: (v) => money(v, basis),
      operations: count,
      eligible_banks: count
    },
    align: {value: "right", operations: "right", eligible_banks: "right"},
    rows: 16,
    select: false,
    layout: "auto"
  })}],
  source: disbursed ? `${CREDIT.lending}; disbursements: OECD, Creditor Reporting System (CC BY 4.0); map: Natural Earth via world-atlas.` : `${CREDIT.both}; map: Natural Earth via world-atlas.`,
  notes: disbursed ? [
    shownNote || null,
    "Disbursed: what the banks paid out in the year, before repayments, as they reported it to the OECD’s Creditor Reporting System. Grey: no disbursements reported, though the country was on the DAC List of ODA Recipients and some bank shown reported that year; light grey: not covered.",
    "Debt relief is left out. Eligibility and the guarantee and recipient filter apply to approvals only."
  ] : [shownNote || null, "Grey: no lending that year although the country is in at least one bank’s data; light grey: no bank covers it that year."]
}));
```

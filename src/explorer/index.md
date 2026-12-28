---
title: Explorer overview
toc: false
---

```js
import {load, getBanks, getMeta, getThesis, bankFilter, bankNote, inEligibleView, lending, splitNote, unlabelledBanks, unlabelledNote} from "../components/data.js";
import {BASES, money, count, pct, dateLong, basisNote} from "../components/format.js";
import {basisInput, bankInput, splitEibInput, viewInput, yearRangeInput, yearsBetween, lendingInput, controlRow} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {COVERAGE, CREDIT} from "../components/site.js";
import {stackedArea, rankBars} from "../components/charts.js";
```

# MDB lending at a glance

<p class="prose">Approved lending by multilateral development banks since 2002, and by four other multilateral lenders, from the banks’ own project portals and, for three of the other lenders, the OECD’s Creditor Reporting System. <strong>All loans</strong> counts every operation, including regional ones that name no single country; <strong>Eligible countries</strong> is the thesis view: lending to countries eligible to borrow from each bank, where eligible countries that received nothing count as zeros.</p>

<div class="note" label="Not every MDB">${COVERAGE.text} <a href="../data/methodology#banks-not-covered">Why these two are missing</a>.</div>

```js
const banks = await getBanks();
const meta = await getMeta();
const thesis = await getThesis();
const dyad = await load("dyad");
const unallocated = await load("unallocated");
const sectorCy = await load("sector_cy");
```

```js
const viewEl = viewInput();
const setEl = bankInput(banks);
const basisEl = basisInput();
const eibEl = splitEibInput();
const rangeEl = yearRangeInput();
const splitEl = lendingInput();
display(controlRow(viewEl, basisEl, splitEl, eibEl, rangeEl, setEl));
```

```js
const viewMode = Generators.input(viewEl);
const set = Generators.input(setEl);
const basis = Generators.input(basisEl);
const splitEib = Generators.input(eibEl);
const range = Generators.input(rangeEl);
const split = Generators.input(splitEl);
```

```js
const years = yearsBetween(range);
const yearSet = new Set(years);
const banksOn = bankFilter(banks, set, {splitEib});
const series = banksOn.series;
const rows = [];
let operations = 0;
let eligibleDyads = 0;
let lendingDyads = 0;
const recipients = new Set();
// Lending under the guarantee and recipient filter (the full tables when both are All);
// the thesis comparison below always uses the full dyad.
const lent = lending({dyad, unallocated, cube: sectorCy, split});
const splitText = splitNote(sectorCy, split, {has: (d) => banksOn.has(d) && (viewMode === "loans" || d.iso3 != null), years: years.filter((y) => y <= BASES[basis].lastYear), basis});
for (const d of lent.dyad) {
  if (!banksOn.has(d) || !yearSet.has(d.year)) continue;
  if (viewMode === "eligible" && !inEligibleView(d)) continue;
  if (viewMode === "eligible" && d.in_coverage) {
    eligibleDyads += 1;
    if (d.n_records > 0) lendingDyads += 1;
  }
  if (d.n_operations > 0) operations += d.n_operations;
  if (d.n_records > 0) recipients.add(d.iso3);
  for (const [key, value] of banksOn.values(d, basis)) if (value) rows.push({year: d.year, key, value});
}
if (viewMode === "loans") {
  for (const u of lent.unallocated) {
    if (!banksOn.has(u) || !yearSet.has(u.year)) continue;
    operations += banksOn.count(u);
    for (const [key, value] of banksOn.values(u, basis)) if (value) rows.push({year: u.year, key, value});
  }
}
const total = d3.sum(rows, (d) => d.value);
const pricedYears = years.filter((y) => y <= BASES[basis].lastYear);
const byKey = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.key);
const shownNote = bankNote(banks, set);
const unlabelled = unlabelledBanks(sectorCy, split, {has: (d) => banksOn.has(d) && (viewMode === "loans" || d.iso3 != null), years: pricedYears});
const unlabelledText = unlabelledNote(unlabelled, split, banks);
const shownCount = series.filter((s) => !unlabelled.has(s.bank)).length;
```

<div class="counters">
  <div class="counter"><div class="value">${money(total, basis)}</div><div class="label">${viewMode === "loans" ? "approved, all operations" : "approved to eligible countries"}, ${pricedYears[0]}–${pricedYears.at(-1)}, ${BASES[basis].label}</div></div>
  <div class="counter"><div class="value">${count(operations)}</div><div class="label">operations</div></div>
  <div class="counter"><div class="value">${count(recipients.size)}</div><div class="label">countries and territories receiving at least one</div></div>
  ${viewMode === "eligible"
    ? html`<div class="counter"><div class="value">${eligibleDyads ? pct((100 * lendingDyads) / eligibleDyads) : "–"}</div><div class="label">of ${count(eligibleDyads)} eligible bank × country × years saw any lending</div></div>`
    : html`<div class="counter"><div class="value">${shownCount}</div><div class="label">${banksOn.split && banksOn.euOn && banksOn.globalOn ? "series (EIB split in two)" : "banks"}${unlabelled.size ? " with labelled lending" : ""}</div></div>`}
</div>

${basisNote(basis, years) ? html`<p class="note-inline">${basisNote(basis, years)}</p>` : ""}

```js
const chartYears = years.filter((y) => y <= BASES[basis].lastYear);
// Under a guarantee or recipient filter, banks that state no label are left out (see unlabelledBanks).
const shownSeries = series.filter((s) => !unlabelled.has(s.bank));
const tableRows = chartYears.map((year) => {
  const row = {year};
  for (const s of shownSeries) row[s.label] = d3.sum(rows.filter((d) => d.year === year && d.key === s.key), (d) => d.value);
  return row;
});
display(grapher({
  title: `${viewMode === "loans" ? "MDB lending" : "MDB lending to eligible countries"} by bank, ${chartYears[0]}–${chartYears.at(-1)}`,
  subtitle: `Approved amounts per year, ${BASES[basis].long}.`,
  filename: `mdb-lending-by-bank-${viewMode}-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => stackedArea(rows.filter((d) => d.year <= BASES[basis].lastYear), {series: shownSeries, basis, width, years: chartYears, toggle: false}))},
    {id: "share", label: "Shares", render: () => resize((width) => stackedArea(rows.filter((d) => d.year <= BASES[basis].lastYear), {series: shownSeries, basis, width, years: chartYears, percent: true, toggle: false}))},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [{key: "year", label: "Year"}, ...shownSeries.map((s) => ({key: s.label, label: s.label, num: true, format: (v) => money(v, basis)}))])}
  ],
  source: `${CREDIT.lending}; see Methodology.`,
  notes: [
    shownNote || null,
    splitText || null,
    unlabelledText || null,
    viewMode === "loans" ? "Includes regional and multi-country operations that name no single recipient." : "Only country-allocated lending to eligible countries (eligible by the rules, plus revealed eligibility).",
    meta.vintage ? `Latest approval date in the data: ${dateLong(d3.max(Object.values(meta.vintage), (v) => v.latest_approval_date))}. The current year is incomplete.` : null
  ]
}));
```

```js
const ranking = series.filter((s) => !unlabelled.has(s.bank)).map((s) => ({label: s.label, value: byKey.get(s.key) ?? 0, color: s.color})).sort((a, b) => b.value - a.value);
display(grapher({
  title: `Total by bank, ${pricedYears[0]}–${pricedYears.at(-1)}`,
  subtitle: `${viewMode === "loans" ? "All operations" : "Lending to eligible countries"}, ${BASES[basis].label}.`,
  filename: `mdb-total-by-bank-${viewMode}-${basis}`,
  rows: ranking.map(({color, ...r}) => ({bank: r.label, total: r.value})),
  tabs: [{id: "chart", label: "Chart", render: () => resize((width) => ranking.length ? rankBars(ranking, {width, format: (v) => money(v, basis)}) : html`<p class="note-inline">No bank is selected.</p>`)}],
  notes: [shownNote || null, splitText || null, unlabelledText || null]
}));
```

## Then and now: thesis totals against today’s data

```js
const compare = Object.entries(thesis.banks).map(([bank, v]) => {
  const live = d3.sum(dyad.filter((d) => d.bank === bank && d.year >= 2002 && d.year <= 2025 && inEligibleView(d)), (d) => d.usd_2025 ?? 0);
  return {bank, thesis: v.usd_2025, live, delta: (100 * (live - v.usd_2025)) / v.usd_2025};
}).sort((a, b) => b.thesis - a.thesis);
const ceb = d3.sum(dyad.filter((d) => d.bank === "CEB" && d.year <= 2025 && inEligibleView(d)), (d) => d.usd_2025 ?? 0);
display(grapher({
  title: "Thesis vintage against the current data, 2002–2025",
  subtitle: "Lending to eligible countries, constant 2025 US$. The thesis froze its data in autumn 2026; the banks have since revised, added and withdrawn operations.",
  filename: "thesis-vs-live",
  rows: compare,
  tabs: [{id: "table", label: "Table", render: () => dataTable(compare, [
    {key: "bank", label: "Bank"},
    {key: "thesis", label: "Thesis (Table 2)", num: true, format: (v) => money(v)},
    {key: "live", label: "Current data", num: true, format: (v) => money(v)},
    {key: "delta", label: "Change", num: true, format: (v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`}
  ])}],
  notes: [
    `The Council of Europe Development Bank, outside the thesis sample, adds ${money(ceb)} over the same years.`,
    "Differences come from source revisions, from operations still in the pipeline (not yet approved, which this site leaves out), and from parser fixes listed under Methodology."
  ]
}));
```

## Explore

<div class="cards">
  <a class="card-link" href="./globe"><strong>Globe</strong><span>Spin the globe, pick a year and a country: totals, sectors and lenders at a glance.</span></a>
  <a class="card-link" href="./country"><strong>Country profile</strong><span>Everything about one country: who lends, how much, for what, and from which banks it may borrow.</span></a>
  <a class="card-link" href="./finance"><strong>Sources of finance</strong><span>Lending received by country and bank over time, with a world map.</span></a>
  <a class="card-link" href="./eligibility"><strong>Eligibility &amp; membership</strong><span>Which banks a country could borrow from, year by year, and why.</span></a>
  <a class="card-link" href="./sectors"><strong>Sectors</strong><span>OECD DAC sectors per year, by bank, region and country.</span></a>
  <a class="card-link" href="./currencies"><strong>Currencies</strong><span>Lending by the currency the banks report it in.</span></a>
  <a class="card-link" href="./eib"><strong>EIB and EIB Global</strong><span>The EU’s bank inside and outside the Union.</span></a>
  <a class="card-link" href="./shareholders"><strong>Shareholders &amp; influence</strong><span>Vote and capital shares per bank, and an influence ranking weighted by lending.</span></a>
  <a class="card-link" href="./statistics"><strong>Bank statistics</strong><span>Vote concentration (Gini), borrower voice, G7 and EMDE shares and more.</span></a>
</div>

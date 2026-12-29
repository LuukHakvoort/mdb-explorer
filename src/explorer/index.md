---
title: Explorer overview
toc: false
---

```js
import {load, getBanks, getMeta, getThesis, bankFilter, bankNote, inEligibleView, lending, splitNote, unlabelledBanks, unlabelledNote} from "../components/data.js";
import {BASES, flowBasisLong, money, count, pct, andList, dateLong, basisNote, yearSpan} from "../components/format.js";
import {basisInput, bankInput, splitEibInput, viewInput, measureInput, yearRangeInput, yearsBetween, lendingInput, controlRow} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {COVERAGE, CREDIT} from "../components/site.js";
import {stackedArea, rankBars} from "../components/charts.js";
import {disbursedCover, notDisbursed} from "../components/views.js";
```

# MDB lending at a glance

<p class="prose">Approved lending by multilateral development banks since 2002, and by four other multilateral lenders, from the banks’ own project portals and, for three of the other lenders, the OECD’s Creditor Reporting System. <strong>All loans</strong> counts every operation, including regional ones that name no single country; <strong>Eligible countries</strong> is the thesis view: lending to countries eligible to borrow from each bank, where eligible countries that received nothing count as zeros. Switch the <strong>Measure</strong> to <strong>Disbursed</strong> for what the banks paid out each year, as they report it to the OECD.</p>

<div class="note" label="Not every MDB">${COVERAGE.text} <a href="../data/methodology#banks-not-covered">Why these two are missing</a>.</div>

```js
const banks = await getBanks();
const meta = await getMeta();
const thesis = await getThesis();
const dyad = await load("dyad");
const unallocated = await load("unallocated");
const sectorCy = await load("sector_cy");
const disbursements = await load("disbursements");
const disbursementCoverage = await load("disbursement_coverage");
```

```js
const measureEl = measureInput();
const viewEl = viewInput();
const setEl = bankInput(banks);
const basisEl = basisInput();
const eibEl = splitEibInput();
const rangeEl = yearRangeInput();
const splitEl = lendingInput();
display(controlRow(measureEl, viewEl, basisEl, splitEl, eibEl, rangeEl, setEl));
```

```js
const measure = Generators.input(measureEl);
const viewMode = Generators.input(viewEl);
const set = Generators.input(setEl);
const basis = Generators.input(basisEl);
const splitEib = Generators.input(eibEl);
const range = Generators.input(rangeEl);
const split = Generators.input(splitEl);
```

```js
// Disbursed: what the banks reported paying out to the OECD's CRS, for the
// years of its files; the view and the guarantee and recipient filter apply
// to approvals only, so they are hidden.
const disbursed = measure === "disbursed";
viewEl.style.display = disbursed ? "none" : "";
splitEl.style.display = disbursed ? "none" : "";
const [flowFrom, flowTo] = meta.flows.years;
const covered = disbursedCover(disbursementCoverage);
// A range with no year of the CRS files falls back to its last year.
const inFlow = yearsBetween(range).filter((y) => y >= flowFrom && y <= flowTo);
const outOfFlow = disbursed && !inFlow.length;
const years = !disbursed ? yearsBetween(range) : inFlow.length ? inFlow : [flowTo];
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
const splitText = disbursed ? "" : splitNote(sectorCy, split, {has: (d) => banksOn.has(d) && (viewMode === "loans" || d.iso3 != null), years: years.filter((y) => y <= BASES[basis].lastYear), basis});
if (disbursed) {
  for (const d of disbursements) {
    if (!banksOn.has(d) || !yearSet.has(d.year)) continue;
    if (d.iso3 != null) recipients.add(d.iso3);
    for (const [key, value] of banksOn.values(d, basis)) if (value) rows.push({year: d.year, key, value});
  }
}
for (const d of disbursed ? [] : lent.dyad) {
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
if (!disbursed && viewMode === "loans") {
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
const unlabelled = disbursed ? new Set() : unlabelledBanks(sectorCy, split, {has: (d) => banksOn.has(d) && (viewMode === "loans" || d.iso3 != null), years: pricedYears});
const unlabelledText = unlabelledNote(unlabelled, split, banks);
const shownCount = series.filter((s) => !unlabelled.has(s.bank)).length;
// Disbursed: which bank-years have data, for the counters and notes.
const coveredCells = disbursed ? d3.sum(series, (s) => pricedYears.filter((y) => covered(s, y)).length) : 0;
const reportingSeries = disbursed ? series.filter((s) => pricedYears.some((y) => covered(s, y))).length : 0;
```

<div class="counters">
  <div class="counter"><div class="value">${money(total, basis)}</div><div class="label">${disbursed ? "disbursed (gross)" : viewMode === "loans" ? "approved, all operations" : "approved to eligible countries"}, ${yearSpan(pricedYears[0], pricedYears.at(-1))}, ${BASES[basis].label}</div></div>
  <div class="counter"><div class="value">${disbursed ? reportingSeries : count(operations)}</div><div class="label">${disbursed ? `of the ${series.length} ${banksOn.split && banksOn.euOn && banksOn.globalOn ? "series" : "banks"} shown reported disbursements` : "operations"}</div></div>
  <div class="counter"><div class="value">${count(recipients.size)}</div><div class="label">${disbursed ? "countries and territories receiving disbursements" : "countries and territories receiving at least one"}</div></div>
  ${disbursed
    ? html`<div class="counter"><div class="value">${series.length && pricedYears.length ? pct((100 * coveredCells) / (series.length * pricedYears.length), 0) : "–"}</div><div class="label">of the ${count(series.length * pricedYears.length)} bank × years shown have disbursement data</div></div>`
    : viewMode === "eligible"
    ? html`<div class="counter"><div class="value">${eligibleDyads ? pct((100 * lendingDyads) / eligibleDyads) : "–"}</div><div class="label">of ${count(eligibleDyads)} eligible bank × country × years saw any lending</div></div>`
    : html`<div class="counter"><div class="value">${shownCount}</div><div class="label">${banksOn.split && banksOn.euOn && banksOn.globalOn ? "series (EIB split in two)" : "banks"}${unlabelled.size ? " with labelled lending" : ""}</div></div>`}
</div>

${basisNote(basis, years) ? html`<p class="note-inline">${basisNote(basis, years)}</p>` : ""}

```js
const chartYears = years.filter((y) => y <= BASES[basis].lastYear);
// Under a guarantee or recipient filter, banks that state no label are left out (see unlabelledBanks).
// Disbursed: a bank with no disbursements in these years is named in a note instead.
const shownSeries = series.filter((s) => !unlabelled.has(s.bank) && (!disbursed || chartYears.some((y) => covered(s, y))));
const drawnSeries = disbursed ? shownSeries.map((s) => ({...s, hatch: true})) : shownSeries;
const tableRows = chartYears.map((year) => {
  const row = {year};
  for (const s of shownSeries) row[s.label] = disbursed && !covered(s, year) ? null : d3.sum(rows.filter((d) => d.year === year && d.key === s.key), (d) => d.value);
  return row;
});
const gaps = disbursed ? notDisbursed(series, chartYears, {covered}) : [];
display(grapher({
  title: `${disbursed ? "MDB disbursements" : viewMode === "loans" ? "MDB lending" : "MDB lending to eligible countries"} by bank, ${yearSpan(chartYears[0], chartYears.at(-1))}`,
  subtitle: disbursed ? `Gross disbursements per year, hatched, in ${flowBasisLong(basis)}.` : `Approved amounts per year, ${BASES[basis].long}.`,
  filename: disbursed ? `mdb-disbursements-by-bank-${basis}` : `mdb-lending-by-bank-${viewMode}-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => stackedArea(rows.filter((d) => d.year <= BASES[basis].lastYear), {series: drawnSeries, basis, width, years: chartYears, toggle: false}))},
    {id: "share", label: "Shares", render: () => resize((width) => stackedArea(rows.filter((d) => d.year <= BASES[basis].lastYear), {series: drawnSeries, basis, width, years: chartYears, percent: true, toggle: false}))},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [{key: "year", label: "Year"}, ...shownSeries.map((s) => ({key: s.label, label: s.label, num: true, format: (v) => money(v, basis)}))])}
  ],
  source: disbursed ? `${CREDIT.lending}; disbursements: OECD, Creditor Reporting System (CC BY 4.0), the banks’ own reports to it.` : `${CREDIT.lending}; see Methodology.`,
  notes: disbursed ? [
    shownNote || null,
    outOfFlow ? `The CRS data end in ${flowTo}, so ${flowTo} is shown.` : null,
    "Disbursed: the money the banks paid out each year, before repayments (gross), as they reported it to the OECD’s Creditor Reporting System (CRS). The CRS covers only the countries on the DAC List of ODA Recipients. Amounts to regions or several countries are included.",
    gaps.length ? `No disbursements reported for ${andList(gaps)}. A bank’s band starts in the first year it reported, so part of the rise over time is wider reporting rather than more money. In the table, – marks years without data.` : null,
    "Debt relief is left out: the CRS records a debt forgiven as money disbursed, though nothing is paid out. The page Approved and disbursed sets each bank’s disbursements next to its approvals."
  ] : [
    shownNote || null,
    splitText || null,
    unlabelledText || null,
    viewMode === "loans" ? "Includes regional and multi-country operations that name no single recipient." : "Only country-allocated lending to eligible countries (eligible by the rules, plus revealed eligibility).",
    meta.vintage ? `Latest approval date in the data: ${dateLong(d3.max(Object.values(meta.vintage), (v) => v.latest_approval_date))}. The current year is incomplete.` : null
  ]
}));
```

```js
const ranking = series.filter((s) => !unlabelled.has(s.bank) && (!disbursed || byKey.get(s.key))).map((s) => ({label: s.label, value: byKey.get(s.key) ?? 0, color: s.color, hatch: disbursed})).sort((a, b) => b.value - a.value);
display(grapher({
  title: `Total ${disbursed ? "disbursed " : ""}by bank, ${yearSpan(pricedYears[0], pricedYears.at(-1))}`,
  subtitle: `${disbursed ? "Gross disbursements over the years each bank reported them, hatched" : viewMode === "loans" ? "All operations" : "Lending to eligible countries"}, ${BASES[basis].label}.`,
  filename: disbursed ? `mdb-total-disbursed-by-bank-${basis}` : `mdb-total-by-bank-${viewMode}-${basis}`,
  rows: ranking.map(({color, ...r}) => ({bank: r.label, total: r.value})),
  tabs: [{id: "chart", label: "Chart", render: () => resize((width) => ranking.length ? rankBars(ranking, {width, format: (v) => money(v, basis)}) : html`<p class="note-inline">No bank is selected.</p>`)}],
  notes: disbursed
    ? [shownNote || null, "Banks report disbursements for different years (see the chart above), so their totals cover different periods; banks that reported none are left out."]
    : [shownNote || null, splitText || null, unlabelledText || null]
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

---
title: Approved and disbursed
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getMeta, bankFilter, bankNote, EIB_EU} from "../components/data.js";
import {BASES, flowBasisLong, money, count, andList, yearSpan} from "../components/format.js";
import {basisInput, bankInput, yearRangeInput, yearsBetween, countryInput, controlRow} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {pairedBars, swatches} from "../components/charts.js";
import * as Plot from "npm:@observablehq/plot";
```

# What MDBs approve, and what they pay out

<p class="prose">Approvals are the loans, grants and other finance a bank commits to in a year. Disbursements are the money it pays out in a year, mostly for operations approved in earlier years, so the two differ even when a bank lends at a steady pace. The disbursements here are those the banks report to the OECD’s Creditor Reporting System (CRS), which covers only the countries on the DAC List of ODA Recipients. The approvals are compared for the same countries. A year in which a bank reported no disbursements is shown as not covered, never as zero.</p>

```js
const [banks, countriesAll, meta, disbAll, coverage, dyad, odaRows] = await Promise.all([
  getBanks(), getCountries(), getMeta(), load("disbursements"), load("disbursement_coverage"), load("dyad"), load("oda_recipients")
]);
```

```js
const flowYears = meta.flows.years;
const odaCountries = new Set(odaRows.map((d) => d.iso3));
const basisEl = basisInput();
const rangeEl = yearRangeInput({value: flowYears});
const countryEl = countryInput(countriesAll.filter((c) => odaCountries.has(c.iso3)), {allowWorld: true});
const setEl = bankInput(banks);
display(controlRow(basisEl, rangeEl, countryEl, setEl));
```

```js
const basis = Generators.input(basisEl);
const range = Generators.input(rangeEl);
const country = Generators.input(countryEl);
const set = Generators.input(setEl);
```

```js
// The colour of the MDBs as one group (validated with the comparison page's
// donor colours); each bank keeps its own colour in the panels below.
const GROUP_COLOR = "#07519d";
const banksOn = bankFilter(banks, set);
const years = yearsBetween(range).filter((y) => y >= flowYears[0] && y <= flowYears[1]);
const yearSet = new Set(years);
const odaSet = new Set(odaRows.map((d) => `${d.iso3} ${d.year}`));
const status = new Map(coverage.map((d) => [`${d.bank} ${d.year}`, d]));
// The CRS's EIB rows are its lending outside the EU, so the EU arm has none.
const coveredFor = (s, year) => s.key !== EIB_EU && ["covered", "partial"].includes(status.get(`${s.bank} ${year}`)?.status);
const inScope = (d) => yearSet.has(d.year) && d.iso3 != null && (!country.iso3 || d.iso3 === country.iso3) && banksOn.has(d);
const sums = new Map();
const add = (key, year, field, value) => {
  const id = `${key} ${year}`;
  if (!sums.has(id)) sums.set(id, {approved: 0, disbursed: 0});
  sums.get(id)[field] += value ?? 0;
};
for (const d of dyad) if (inScope(d) && odaSet.has(`${d.iso3} ${d.year}`)) for (const [key, v] of banksOn.values(d, basis)) add(key, d.year, "approved", v);
for (const d of disbAll) if (inScope(d)) for (const [key, v] of banksOn.values(d, basis)) add(key, d.year, "disbursed", v);
// Per series (a bank, or an EIB arm) and year; disbursed is null where no source covers the year.
const points = banksOn.series.map((s) => ({
  ...s,
  points: years.map((year) => {
    const v = sums.get(`${s.key} ${year}`) ?? {approved: 0, disbursed: 0};
    const st = status.get(`${s.bank} ${year}`);
    return {year, approved: v.approved, disbursed: coveredFor(s, year) ? v.disbursed : null, status: coveredFor(s, year) ? st.status : "not covered", source: st?.source, note: st?.note};
  })
}));
const shown = points.filter((s) => s.points.some((p) => p.approved || p.disbursed));
// All banks together, counting only the bank-years with disbursements, so the two bars compare like with like.
const totals = years.map((year) => {
  const counted = shown.filter((s) => s.points.find((p) => p.year === year).disbursed != null);
  const at = (s) => s.points.find((p) => p.year === year);
  return {year, approved: counted.length ? counted.reduce((a, s) => a + at(s).approved, 0) : 0,
          disbursed: counted.length ? counted.reduce((a, s) => a + at(s).disbursed, 0) : null, banks: counted.map((s) => s.label)};
});
const fmt = (v) => money(v, basis);
const tableRows = shown.flatMap((s) => s.points.map((p) => ({bank: s.label, year: p.year, approved: p.approved, disbursed: p.disbursed, coverage: p.status, source: p.source ?? "", note: p.note ?? ""})));
const firstCovered = shown.map((s) => [s.label, s.points.find((p) => p.disbursed != null)?.year]).filter(([, y]) => y != null);
const never = shown.filter((s) => s.points.every((p) => p.disbursed == null)).map((s) => s.label);
const regional = d3.sum(disbAll.filter((d) => yearSet.has(d.year) && d.iso3 == null && banksOn.has(d) && !country.iso3), (d) => banksOn.value(d, basis) ?? 0);
const negative = disbAll.filter((d) => inScope(d) && (d[basis] ?? 0) < 0);
```

```js
const KEY = swatches([
  {label: "Approved", color: "#5f6b76"},
  {label: "Disbursed", color: "#5f6b76", hatch: true},
  {label: "Not covered: no disbursements reported", color: "var(--no-data)"}
], {title: "How to read the bars"});
const STATUS_COLORS = {covered: "#2f5f93", partial: "#9db9d9", "not covered": "#e9ecef"};
const STATUS_LABELS = {covered: "Covered", partial: "Partial: a window reported no disbursements", "not covered": "Not covered"};

function smallMultiples(width) {
  const columns = Math.max(1, Math.min(3, Math.floor(width / 300)));
  const cell = Math.floor((width - (columns - 1) * 20) / columns);
  const grid = html`<div class="small-multiples" style="grid-template-columns: repeat(${columns}, minmax(0, 1fr))"></div>`;
  for (const s of shown) grid.append(pairedBars(s.points, {color: s.color, width: cell, height: 170, basis, years, label: s.label}));
  return html`<div>${KEY}${grid}</div>`;
}

function coverageGrid(width) {
  const cells = shown.flatMap((s) => s.points.map((p) => ({bank: s.label, year: p.year, status: p.status, note: p.note})));
  return html`<div>${swatches(Object.entries(STATUS_LABELS).map(([k, label]) => ({label, color: STATUS_COLORS[k]})), {title: "Coverage"})}${Plot.plot({
    width,
    height: Math.max(120, shown.length * 22 + 40),
    marginLeft: 92,
    padding: 0.08,
    x: {label: null, tickFormat: "d", type: "band", ticks: years.filter((y, i) => i % Math.max(1, Math.ceil(years.length / Math.round(width / 60))) === 0)},
    y: {label: null, domain: shown.map((s) => s.label), tickSize: 0},
    color: {domain: Object.keys(STATUS_COLORS), range: Object.values(STATUS_COLORS)},
    marks: [
      Plot.cell(cells, {x: "year", y: "bank", fill: "status", inset: 0.5}),
      Plot.tip(cells, Plot.pointer({x: "year", y: "bank", title: (d) => `${d.bank}, ${d.year}: ${STATUS_LABELS[d.status].toLowerCase()}${d.note ? `\n${d.note}` : ""}`}))
    ]
  })}</div>`;
}
```

```js
const place = country.iso3 ? country.name : "countries on the DAC list";
display(grapher({
  title: `What MDBs approved and disbursed${country.iso3 ? ` in ${country.name}` : ""}, ${yearSpan(years[0], years.at(-1))}`,
  subtitle: `Approvals (solid) and gross disbursements (hatched), in ${flowBasisLong(basis)}.`,
  filename: `approved-disbursed-${country.iso3 || "all"}-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "banks", label: "By bank", render: () => resize((width) => shown.length ? smallMultiples(width) : html`<p class="note-inline">No lending for this selection.</p>`)},
    {id: "all", label: "All banks", render: () => resize((width) => html`<div>${KEY}${pairedBars(totals, {color: GROUP_COLOR, width, basis, years, empty: "No lending for this selection."})}</div>`)},
    {id: "coverage", label: "Coverage", render: () => resize((width) => shown.length ? coverageGrid(width) : html`<p class="note-inline">No lending for this selection.</p>`)},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [
      {key: "bank", label: "Bank"},
      {key: "year", label: "Year"},
      {key: "approved", label: `Approved, ${BASES[basis].label}`, num: true, format: fmt},
      {key: "disbursed", label: `Disbursed, ${BASES[basis].label}`, num: true, format: (v) => (v == null ? "not covered" : fmt(v))},
      {key: "coverage", label: "Coverage"},
      {key: "note", label: "Note"}
    ], {caption: `By bank and year, lending to ${place}`})}
  ],
  source: `${CREDIT.lending}; disbursements: OECD, Creditor Reporting System (CC BY 4.0), the banks’ own reports to it.`,
  notes: [
    bankNote(banks, set) || null,
    `The countries are those on the DAC List of ODA Recipients in each year, the only ones the CRS covers; approvals are counted for the same countries and years. Lending to regions or several countries at once is left out${regional ? ` (${fmt(regional)} disbursed in these years)` : ""}.`,
    firstCovered.length ? `Disbursements reported from: ${firstCovered.map(([bank, year]) => `${bank} ${year}`).join(", ")}. The “All banks” bars count only the banks that reported disbursements for each year, in approvals as in disbursements.` : null,
    never.length ? `No disbursements reported in these years by ${andList(never)}.` : null,
    "Debt relief is left out: the CRS records a debt forgiven as money disbursed, though nothing is paid out. In 2006, when the Multilateral Debt Relief Initiative took effect, it would have made up four fifths of IDA’s disbursements.",
    negative.length ? `${count(negative.length)} country-years show a negative amount: money the bank reported as returned to it.` : null
  ]
}));
```

## Reading the two measures

- **Approved** is what a bank commits to in a year: the loans, grants, guarantees and equity its board approves, as everywhere else on this site.
- **Disbursed** is what it pays out in a calendar year, before repayments (gross). A loan approved in one year is paid out over the following years, in tranches for budget support and as work progresses for projects, so disbursements trail approvals; some approvals are cancelled and never paid out. The two measures are never added together.
- **Where the disbursements come from.** For each bank and year, the site takes the first source that has them: the bank’s own data, its IATI files, its reports to the OECD’s Creditor Reporting System, or its annual report. So far only the CRS is read. How far back a bank’s reports go differs from bank to bank, and the Coverage tab shows every year; a bank-year with no disbursements in the CRS is left blank. A year is “partial” when a window holding more than 5% of the year’s commitments in the CRS reported no disbursements.
- **Which countries.** The CRS covers only the countries on the DAC List of ODA Recipients, so lending to richer countries, and the EIB’s lending inside the EU, have no disbursements here. The approvals in these charts are counted for the same countries and years.
- **More.** The [Methodology](../data/methodology#disbursements-and-bilateral-aid) sets out the rules and lists each bank’s years, and the full tables are on the [Downloads](../data/downloads) page.

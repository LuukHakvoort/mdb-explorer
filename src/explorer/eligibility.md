---
title: Eligibility and membership
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getWorld, bankFilter, bankNote} from "../components/data.js";
import {count, pct} from "../components/format.js";
import {bankInput, countryInput, yearInput, controlRow, YEARS} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {lineChart, choropleth} from "../components/charts.js";
import {eligibilityCells, eligibilityHeatmap} from "../components/views.js";
```

# Who can borrow from whom

<p class="prose">A bank can lend to a country only if five tests hold that year: the bank exists, the country is a member where the bank requires membership, it lies inside the bank’s mandate area, the bank’s lending window for it is open, and it is not barred by sanctions, arrears or a suspension. Pick a country to see the tests bank by bank, or look at the whole system below.</p>

```js
const [banks, countries, world, dyad, membership] = await Promise.all([getBanks(), getCountries(), getWorld(), load("dyad"), load("membership")]);
const withData = new Set(dyad.map((d) => d.iso3));
const pickable = countries.filter((c) => withData.has(c.iso3));
```

```js
const countryEl = countryInput(pickable, {label: "Country", value: "TUR"});
const yearEl = yearInput({label: "Year", value: 2025});
const setEl = bankInput(banks);
display(controlRow(countryEl, yearEl, setEl));
```

```js
const country = Generators.input(countryEl);
const year = Generators.input(yearEl);
const set = Generators.input(setEl);
```

```js
const info = countries.find((c) => c.iso3 === country.iso3) ?? country;
const banksOn = bankFilter(banks, set);
const cells = eligibilityCells({dyad, membership, iso3: country.iso3, banks, set});
const series = banksOn.series;
const thisYear = cells.filter((c) => c.year === year);
const eligibleNow = thisYear.filter((c) => c.state === "eligible member" || c.state === "eligible non-member");
const shownNote = bankNote(banks, set);
```

## ${info.name}

<div class="counters">
  <div class="counter"><div class="value">${eligibleNow.length}</div><div class="label">of ${banksOn.banks.size} banks it could borrow from in ${year}${eligibleNow.length ? `: ${eligibleNow.map((c) => c.bank).join(", ")}` : ""}</div></div>
  <div class="counter"><div class="value">${thisYear.filter((c) => c.lending).length}</div><div class="label">banks that approved an operation for it in ${year}</div></div>
  <div class="counter"><div class="value">${thisYear.filter((c) => c.state === "member only").length}</div><div class="label">banks where it is a shareholder but not a borrower</div></div>
</div>

```js
display(grapher({
  title: `Which banks ${info.name} could borrow from, 2002–2026`,
  subtitle: "One row per bank, one column per year. Hover a cell for the five tests and their sources.",
  filename: `${country.iso3}-eligibility`,
  rows: cells.map(({detail, ...c}) => ({...c, detail: detail.join(" | ")})),
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => eligibilityHeatmap(cells, {banks: series.map((s) => ({bank: s.key})), width, years: YEARS}))},
    {id: "table", label: `Table (${year})`, render: () => dataTable(thisYear, [
      {key: "bank", label: "Bank"},
      {key: "state", label: `Status in ${year}`},
      {key: "vote", label: "Vote share", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(2)}%`)},
      {key: "capital", label: "Capital share", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(2)}%`)},
      {key: "n_operations", label: "Operations", num: true, format: (v, row) => (row.covered ? count(v ?? 0) : "not covered")},
      {key: "detail", label: "Tests", format: (v) => v.join("; ")}
    ], {caption: `${info.name}: eligibility in ${year}`})}
  ],
  source: `${CREDIT.eligibility}, and lending-category histories (see Sources & licences).`,
  notes: [
    shownNote || null,
    "‘Lent to, though not eligible by the rules’ marks bank-years with lending that the five tests do not explain. The thesis keeps these in its eligible sample as revealed eligibility.",
    html`<a href=${`./country?iso3=${country.iso3}&year=${year}`}>Open the country page for ${info.name} →</a>`
  ]
}));
```

## Across the system

```js
const counts = new Map();
for (const d of dyad) {
  if (d.year !== year || !banksOn.has(d)) continue;
  counts.set(d.iso3, (counts.get(d.iso3) ?? 0) + (d.eligible === 1 ? 1 : 0));
}
display(grapher({
  title: `How many banks each country could borrow from in ${year}`,
  subtitle: "Number of the selected banks for which the country passed all five tests. Click a country to select it above.",
  filename: `eligible-banks-${year}`,
  rows: [...counts].map(([iso3, n]) => ({iso3, country: countries.find((c) => c.iso3 === iso3)?.name ?? iso3, year, eligible_banks: n})).sort((a, b) => b.eligible_banks - a.eligible_banks),
  tabs: [
    {id: "map", label: "Map", render: () => resize((width) => choropleth(counts, {
      world, countries, width,
      format: (v) => `${v} bank${v === 1 ? "" : "s"}`,
      legendLabel: `Eligible banks, ${year}`,
      cuts: [2, 3, 4, 5, 6, 7, 8],
      binLabels: ["1", "2", "3", "4", "5", "6", "7", "8 or more"],
      colorRange: ["#dcefe2", "#1b5e3a"],
      onSelect: (iso3) => {
        const pick = pickable.find((c) => c.iso3 === iso3);
        if (pick) {
          countryEl.value = pick;
          countryEl.dispatchEvent(new Event("input", {bubbles: true}));
        }
      }
    }))},
    {id: "table", label: "Table", render: () => dataTable([...counts].map(([iso3, n]) => ({iso3, name: countries.find((c) => c.iso3 === iso3)?.name ?? iso3, n})).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)), [
      {key: "name", label: "Country"},
      {key: "n", label: `Eligible banks, ${year}`, num: true}
    ])}
  ],
  source: `${CREDIT.eligibility}.`,
  notes: [shownNote || null, "‘Zero’ means the country is in the data but passed no bank’s tests that year, for instance a high-income shareholder of the World Bank."]
}));
```

```js
const yearly = d3.rollups(
  dyad.filter((d) => banksOn.has(d)),
  (v) => {
    const eligible = v.filter((d) => d.eligible === 1);
    const covered = eligible.filter((d) => d.in_coverage);
    return {
      eligible: eligible.length,
      revealed: v.filter((d) => d.eligibility_basis === "revealed").length,
      covered: covered.length,
      lending: covered.filter((d) => d.n_records > 0).length
    };
  },
  (d) => banksOn.key(d),
  (d) => d.year
).flatMap(([bank, ys]) => ys.map(([y, s]) => ({bank, year: y, ...s, incidence: s.covered ? (100 * s.lending) / s.covered : null})));
const lineSeries = series.map((s) => ({key: s.key, label: s.label, color: s.color}));
display(grapher({
  title: "Eligible countries and lending incidence by bank",
  subtitle: "Countries passing all five tests each year, and the share of them that received at least one operation.",
  filename: "eligible-countries-by-bank",
  rows: yearly,
  tabs: [
    {id: "eligible", label: "Eligible countries", render: () => resize((width) => lineChart(yearly.map((d) => ({x: d.year, key: d.bank, value: d.eligible})), {series: lineSeries, width, yFormat: (v) => count(v)}))},
    {id: "incidence", label: "Lending incidence", render: () => resize((width) => lineChart(yearly.filter((d) => d.year <= 2025).map((d) => ({x: d.year, key: d.bank, value: d.incidence})), {series: lineSeries, width, yFormat: (v) => `${Math.round(v)}%`, yDomain: [0, 100]}))},
    {id: "table", label: "Table", render: () => dataTable(yearly.filter((d) => d.year === year).sort((a, b) => b.eligible - a.eligible), [
      {key: "bank", label: "Bank"},
      {key: "eligible", label: "Eligible countries", num: true, format: count},
      {key: "revealed", label: "Lent to outside the rules", num: true, format: count},
      {key: "lending", label: "Eligible and lent to", num: true, format: count},
      {key: "incidence", label: "Lending incidence", num: true, format: (v) => pct(v, 0)}
    ], {caption: `By bank, ${year}`})}
  ],
  source: `${CREDIT.both}.`,
  notes: [
    shownNote || null,
    "Lending incidence counts only years inside each bank’s data coverage; 2026 is a partial year and is left out of that tab.",
    "This is the margin on which the thesis finds geopolitical alignment matters most: in its Bayesian hurdle model, effects on whether an eligible country receives any lending in a year are larger and more credible than effects on how much it receives."
  ]
}));
```

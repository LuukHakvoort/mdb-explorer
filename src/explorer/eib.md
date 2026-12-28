---
title: EIB and EIB Global
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getWorld, getSectors, bankSeries, inEligibleView, EIB_EU, EIB_GLOBAL} from "../components/data.js";
import {BASES, money, count, pct, basisNote} from "../components/format.js";
import {basisInput, viewInput, yearRangeInput, yearsBetween, controlRow} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {stackedArea, choropleth, rankBars, shareBars} from "../components/charts.js";
import {lendingRows} from "../components/views.js";
import {sectorSeries} from "../components/sectors.js";
```

# The EIB inside and outside the European Union

<p class="prose">The European Investment Bank is by far the largest lender in this data, and most of its lending stays inside the EU. Since January 2022 its lending outside the EU has been run by a separate branch, <strong>EIB Global</strong>. This page splits the EIB into those two parts for every year, so that its lending to developing countries can be compared with the other banks. The same split is available on every explorer page through the <em>Split EIB</em> switch.</p>

```js
const [banks, countries, world, sectors, dyad, unallocated, sectorCy] = await Promise.all([
  getBanks(), getCountries(), getWorld(), getSectors(), load("dyad"), load("unallocated"), load("sector_cy")
]);
const eibOnly = banks.filter((b) => b.bank === "EIB");
const names = new Map(countries.map((c) => [c.iso3, c.name]));
```

```js
const viewEl = viewInput();
const basisEl = basisInput();
const rangeEl = yearRangeInput();
display(controlRow(viewEl, basisEl, rangeEl));
```

```js
const viewMode = Generators.input(viewEl);
const basis = Generators.input(basisEl);
const range = Generators.input(rangeEl);
```

```js
const years = yearsBetween(range).filter((y) => y <= BASES[basis].lastYear);
const yearSet = new Set(years);
const series = bankSeries(eibOnly, {splitEib: true});
const rows = lendingRows({dyad, unallocated, iso3: "", basis, banks: eibOnly, set: "all", splitEib: true, view: viewMode, years});
const euTotal = d3.sum(rows.filter((d) => d.key === EIB_EU), (d) => d.value);
const globalTotal = d3.sum(rows.filter((d) => d.key === EIB_GLOBAL), (d) => d.value);
const eibDyad = dyad.filter((d) => d.bank === "EIB" && yearSet.has(d.year) && d.n_operations != null && (viewMode === "loans" || inEligibleView(d)));
const inside = new Map();
const outside = new Map();
for (const d of eibDyad) {
  const total = d[basis] ?? 0;
  const eu = d[`${basis}_eib_eu`] ?? 0;
  inside.set(d.iso3, (inside.get(d.iso3) ?? 0) + eu);
  outside.set(d.iso3, (outside.get(d.iso3) ?? 0) + total - eu);
}
const tableRows = years.map((y) => ({
  year: y,
  [EIB_EU]: d3.sum(rows.filter((d) => d.year === y && d.key === EIB_EU), (d) => d.value),
  [EIB_GLOBAL]: d3.sum(rows.filter((d) => d.year === y && d.key === EIB_GLOBAL), (d) => d.value)
}));
```

<div class="counters">
  <div class="counter"><div class="value">${money(euTotal + globalTotal, basis)}</div><div class="label">EIB lending ${years[0]}–${years.at(-1)}${viewMode === "eligible" ? " to eligible countries" : ""}</div></div>
  <div class="counter"><div class="value">${money(euTotal, basis)}</div><div class="label">inside the EU (${pct((100 * euTotal) / (euTotal + globalTotal || 1), 0)})</div></div>
  <div class="counter"><div class="value">${money(globalTotal, basis)}</div><div class="label">outside the EU, EIB Global from 2022 (${pct((100 * globalTotal) / (euTotal + globalTotal || 1), 0)})</div></div>
</div>

${basisNote(basis, yearsBetween(range)) ? html`<p class="note-inline">${basisNote(basis, yearsBetween(range))}</p>` : ""}

```js
display(grapher({
  title: `EIB lending inside and outside the EU, ${years[0]}–${years.at(-1)}`,
  subtitle: `Approved lending per year, ${BASES[basis].long}.`,
  filename: `eib-split-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => stackedArea(rows, {series, basis, width, years, toggle: false}))},
    {id: "share", label: "Shares", render: () => resize((width) => stackedArea(rows, {series, basis, width, years, percent: true, toggle: false}))},
    {id: "map-eu", label: "Map: inside the EU", render: () => resize((width) => choropleth(inside, {world, countries, basis, width, legendLabel: `Inside the EU, ${years[0]}–${years.at(-1)}`}))},
    {id: "map-global", label: "Map: outside the EU", render: () => resize((width) => choropleth(outside, {world, countries, basis, width, legendLabel: `Outside the EU, ${years[0]}–${years.at(-1)}`}))},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [{key: "year", label: "Year"}, {key: EIB_EU, label: "Inside the EU", num: true, format: (v) => money(v, basis)}, {key: EIB_GLOBAL, label: "Outside the EU (EIB Global)", num: true, format: (v) => money(v, basis)}])}
  ],
  source: `${CREDIT.lending}, with EU membership by year.`,
  notes: [
    "An operation counts as inside the EU when its recipient country was an EU member state in the approval year, or when the EIB books it to an EU-wide grouping. Everything else is outside the EU. Before 2022 that lending ran under the EIB’s external mandates; it is shown with EIB Global for comparison.",
    viewMode === "loans" ? "Includes regional operations that name no single country; the maps show country-allocated lending only." : "Eligible view: only lending to countries eligible to borrow from the EIB that year."
  ]
}));
```

```js
const top = (map, n = 15) => [...map].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([iso3, value]) => ({label: names.get(iso3) ?? iso3, value, iso3}));
const topEu = top(inside);
const topGlobal = top(outside);
display(grapher({
  title: `Largest EIB recipients, ${years[0]}–${years.at(-1)}`,
  subtitle: "Top fifteen countries on each side of the EU border.",
  filename: `eib-top-recipients-${basis}`,
  rows: [...topEu.map((d) => ({arm: "Inside the EU", ...d})), ...topGlobal.map((d) => ({arm: "Outside the EU", ...d}))],
  tabs: [
    {id: "global", label: "Outside the EU", render: () => resize((width) => rankBars(topGlobal, {width, format: (v) => money(v, basis), color: "#7d93f2"}))},
    {id: "eu", label: "Inside the EU", render: () => resize((width) => rankBars(topEu, {width, format: (v) => money(v, basis), color: banks.find((b) => b.bank === "EIB").color}))}
  ],
  source: `${CREDIT.lending}.`,
  notes: ["Country pages show each recipient’s full lending history: click a country on the maps above, or use the country search."]
}));
```

```js
const sectorList = sectorSeries(sectors);
const eibSectors = sectorCy.filter((d) => d.bank === "EIB" && yearSet.has(d.year) && (viewMode === "loans" || d.iso3));
const sectorRows = eibSectors.map((d) => ({group: d.eib_arm === "EU" ? "Inside the EU" : "Outside the EU", key: d.sector_group, value: d[basis] ?? 0}));
const usedSectors = sectorList.filter((s) => sectorRows.some((d) => d.key === s.key && d.value > 0));
display(grapher({
  title: "What the EIB finances on each side of the border",
  subtitle: `Lending by OECD DAC sector group, ${years[0]}–${years.at(-1)}, as shares or amounts; click a sector in the legend to hide or show it, or double-click it or click a segment to show it alone.`,
  filename: `eib-sectors-${basis}`,
  rows: () => d3.rollups(sectorRows, (v) => d3.sum(v, (d) => d.value), (d) => d.group, (d) => d.key).flatMap(([arm, ks]) => ks.map(([sector, value]) => ({arm, sector, value}))),
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => shareBars(sectorRows, {series: usedSectors, groups: ["Inside the EU", "Outside the EU"], width, format: (v) => money(v, basis)}))}
  ],
  source: `${CREDIT.sectors}.`,
  notes: [viewMode === "eligible" ? "The sector split covers country-allocated operations; the eligibility filter is not applied to it." : null]
}));
```

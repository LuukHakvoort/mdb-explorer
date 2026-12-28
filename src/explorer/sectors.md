---
title: Sectors
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getSectors, bankFilter, bankNote, splitActive, inSplit, splitNote, unlabelledBanks, unlabelledNote} from "../components/data.js";
import {BASES, money, share, basisNote} from "../components/format.js";
import {basisInput, bankInput, splitEibInput, yearRangeInput, yearsBetween, lendingInput, controlRow, param, setParam, sync} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {connectedBars, shareBars} from "../components/charts.js";
import {REGION_NOTE} from "../components/views.js";
import {sectorSeries, INSTRUMENTS} from "../components/sectors.js";
```

# What MDB lending is for

<p class="prose">Every operation is mapped to an OECD DAC purpose code and grouped into thirteen sector groups, plus “unallocated” where neither the bank nor the operation’s text names a sector. The bars show each year’s total; the bands between them let you follow one sector across years. Filter by bank, recipient region or country, and type of instrument.</p>

```js
const [banks, countries, sectors, sectorCy] = await Promise.all([getBanks(), getCountries(), getSectors(), load("sector_cy")]);
const sectorList = sectorSeries(sectors);
const regions = [...new Set(countries.map((c) => c.region).filter(Boolean))].sort();
```

```js
const basisEl = basisInput();
const setEl = bankInput(banks);
const eibEl = splitEibInput();
const rangeEl = yearRangeInput();
const showEl = sync(Inputs.radio(["amount", "share"], {label: "Show", value: param("show") === "share" ? "share" : "amount", format: (k) => (k === "amount" ? "Amounts" : "Shares of each year (%)")}), "show", (v) => (v === "amount" ? null : v));
display(controlRow(basisEl, eibEl, rangeEl, showEl, setEl));
```

```js
const basis = Generators.input(basisEl);
const set = Generators.input(setEl);
const splitEib = Generators.input(eibEl);
const range = Generators.input(rangeEl);
const show = Generators.input(showEl);
```

```js
const regionEl = sync(Inputs.select(["all", ...regions], {label: "Recipient region", value: regions.includes(param("region")) ? param("region") : "all", format: (r) => (r === "all" ? "All regions" : r)}), "region", (v) => (v === "all" ? null : v));
const instrumentEl = sync(Inputs.select(["all", ...Object.keys(INSTRUMENTS)], {label: "Instrument", value: INSTRUMENTS[param("instrument")] ? param("instrument") : "all", format: (k) => (k === "all" ? "All instruments" : INSTRUMENTS[k])}), "instrument", (v) => (v === "all" ? null : v));
const splitEl = lendingInput();
display(controlRow(regionEl, instrumentEl, splitEl));
```

```js
const region = Generators.input(regionEl);
const instrument = Generators.input(instrumentEl);
const split = Generators.input(splitEl);
```

```js
const withData = new Set(sectorCy.map((d) => d.iso3).filter(Boolean));
const countryOptions = countries.filter((c) => withData.has(c.iso3) && (region === "all" || c.region === region)).sort((a, b) => a.name.localeCompare(b.name, "en"));
const wanted = new Set((param("countries") ?? "").split(",").filter(Boolean));
const countriesEl = Inputs.select(countryOptions, {label: "Countries", multiple: true, size: 6, format: (c) => c.name, value: countryOptions.filter((c) => wanted.has(c.iso3))});
countriesEl.addEventListener("input", () => setParam("countries", countriesEl.value.map((c) => c.iso3).join(",") || null));
display(html`<div class="controls">${countriesEl}<p class="note-inline" style="max-width:28rem">Pick one or more countries (hold Ctrl or ⌘ to pick several). With none picked, the chart covers ${region === "all" ? "every country plus regional operations" : `every country in ${region}`}.</p></div>`);
```

```js
const picked = Generators.input(countriesEl);
```

```js
const years = yearsBetween(range).filter((y) => y <= BASES[basis].lastYear);
const yearSet = new Set(years);
const banksOn = bankFilter(banks, set, {splitEib});
const bankList = banksOn.series;
const shownNote = bankNote(banks, set);
const regionOf = new Map(countries.map((c) => [c.iso3, c.region]));
const countrySet = picked.length ? new Set(picked.map((c) => c.iso3)) : null;
const inScope = (d) => yearSet.has(d.year) && banksOn.has(d) &&
  (instrument === "all" || d.instrument === instrument) &&
  (countrySet ? countrySet.has(d.iso3) : region === "all" ? true : regionOf.get(d.iso3) === region);
const splitText = splitNote(sectorCy, split, {has: inScope, basis});
const unlabelled = unlabelledBanks(sectorCy, split, {has: inScope});
const unlabelledText = unlabelledNote(unlabelled, split, banks);
const filtered = sectorCy.filter((d) =>
  yearSet.has(d.year) && banksOn.has(d) && (!splitActive(split) || inSplit(d, split)) &&
  (instrument === "all" || d.instrument === instrument) &&
  (countrySet ? countrySet.has(d.iso3) : region === "all" ? true : regionOf.get(d.iso3) === region)
);
const rows = filtered.map((d) => ({year: d.year, key: d.sector_group, value: d[basis] ?? 0}));
const used = sectorList.filter((s) => rows.some((d) => d.key === s.key && d.value > 0));
const total = d3.sum(rows, (d) => d.value);
const inferred = d3.sum(filtered, (d) => d[`${basis}_inferred`] ?? 0);
const regional = countrySet || region !== "all" ? 0 : d3.sum(filtered.filter((d) => !d.iso3), (d) => d[basis] ?? 0);
const scope = countrySet ? (picked.length <= 3 ? picked.map((c) => c.name).join(", ") : `${picked.length} countries`) : region === "all" ? "all recipients" : region;
const tableRows = years.map((y) => Object.fromEntries([["year", y], ...used.map((s) => [s.label, d3.sum(rows.filter((d) => d.year === y && d.key === s.key), (d) => d.value)]), ["total", d3.sum(rows.filter((d) => d.year === y), (d) => d.value)]]));
const percent = show === "share";
```

${basisNote(basis, yearsBetween(range)) ? html`<p class="note-inline">${basisNote(basis, yearsBetween(range))}</p>` : ""}

```js
display(grapher({
  title: `MDB lending by sector, ${scope}, ${years[0]}–${years.at(-1)}`,
  subtitle: `${instrument === "all" ? "All instruments" : INSTRUMENTS[instrument]}, ${shownNote ? "selected banks" : "all banks"}; ${percent ? "share of each year’s total" : BASES[basis].long}. Total ${money(total, basis)}.`,
  filename: `sectors-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => used.length ? connectedBars(rows, {series: used, basis, width, years, percent}) : html`<p class="note-inline">No lending matches these filters.</p>`)},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [{key: "year", label: "Year"}, ...used.map((s) => ({key: s.label, label: s.label, num: true, format: (v) => money(v, basis)})), {key: "total", label: "Total", num: true, format: (v) => money(v, basis)}])}
  ],
  source: `${CREDIT.sectors}.`,
  notes: [
    shownNote || null,
    splitText || null,
    total && inferred ? `${inferred / total < 0.01 ? "Under 1%" : share(inferred / total, 0)} of this lending has its sector inferred from the operation’s name or description, because the bank publishes no sector for it. These rows are flagged in the downloads.` : null,
    regional ? `Includes ${money(regional, basis)} of regional and multi-country operations, which have no single recipient; filtering by region or country leaves them out.` : null,
    "‘Unallocated / unspecified’ is lending the bank gives no sector for and whose text names none either (DAC code 998)."
  ]
}));
```

```js
const bankRows = filtered.map((d) => ({group: banksOn.key(d), key: d.sector_group, value: d[basis] ?? 0}));
const regionRows = filtered.map((d) => ({group: d.iso3 ? regionOf.get(d.iso3) ?? "Other" : "Regional / multi-country", key: d.sector_group, value: d[basis] ?? 0}));
const labels = new Map(bankList.map((s) => [s.key, s.label]));
display(grapher({
  title: `Sector mix by bank and by region, ${years[0]}–${years.at(-1)}`,
  subtitle: "Shares of each bar’s lending, or amounts; click a sector in the legend to hide or show it, double-click it or click a bar segment to show that sector alone, and hover a segment for its amount.",
  filename: `sector-mix-${basis}`,
  rows: () => d3.rollups(bankRows, (v) => d3.sum(v, (d) => d.value), (d) => d.group, (d) => d.key).flatMap(([bank, ks]) => ks.map(([sector, value]) => ({bank, sector, value}))),
  tabs: [
    {id: "bank", label: "By bank", render: () => resize((width) => shareBars(bankRows, {id: "sector-mix-bank", series: used, groups: bankList.filter((s) => !unlabelled.has(s.bank)).map((s) => s.key), keepEmpty: true, width, format: (v) => money(v, basis), groupLabel: (g) => labels.get(g) ?? g}))},
    {id: "region", label: "By recipient region", render: () => resize((width) => shareBars(regionRows, {id: "sector-mix-region", series: used, groups: [...regions, "Regional / multi-country"], width, format: (v) => money(v, basis)}))}
  ],
  source: `${CREDIT.sectors}; regions: World Bank country classification.`,
  notes: [shownNote || null, splitText || null, unlabelledText || null, REGION_NOTE]
}));
```

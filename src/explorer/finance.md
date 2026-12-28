---
title: Sources of finance
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getWorld, getWorldLow, bankFilter, bankNote, inEligibleView, lending, splitNote} from "../components/data.js";
import {BASES, money, basisNote, andList} from "../components/format.js";
import {basisInput, bankInput, splitEibInput, viewInput, countryInput, yearRangeInput, yearsBetween, lendingInput, controlRow, yearInput, param, sync} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {stackedArea, choropleth, shareBars} from "../components/charts.js";
import {lendingRows, eligibleWithoutLending, yearTable, coverageNote, REGION_SERIES, REGIONAL, NOT_SPLIT, REGION_NOTE} from "../components/views.js";
import {topLenders, topLenderMap, topLenderPanels} from "../components/toplender.js";
```

# Sources of Multilateral Development Bank  financing

<p class="prose">How much each multilateral development bank approved, for one country or for all of them together. Choose <em>All countries</em> for the system total and a world map; pick a country to see who finances it. Further down: each country’s biggest lender, and each region’s lenders.</p>

```js
const [banks, countries, world, worldLow, dyad, unallocated, sectorCy] = await Promise.all([getBanks(), getCountries(), getWorld(), getWorldLow(), load("dyad"), load("unallocated"), load("sector_cy")]);
const withData = new Set(dyad.map((d) => d.iso3));
```

```js
const countryEl = countryInput(countries.filter((c) => withData.has(c.iso3)), {label: "Country", allowWorld: true});
const viewEl = viewInput();
const basisEl = basisInput();
const setEl = bankInput(banks);
const eibEl = splitEibInput();
const rangeEl = yearRangeInput();
const splitEl = lendingInput();
display(controlRow(countryEl, viewEl, basisEl, splitEl, eibEl, rangeEl, setEl));
```

```js
const country = Generators.input(countryEl);
const viewMode = Generators.input(viewEl);
const basis = Generators.input(basisEl);
const set = Generators.input(setEl);
const splitEib = Generators.input(eibEl);
const range = Generators.input(rangeEl);
const split = Generators.input(splitEl);
```

```js
const years = yearsBetween(range).filter((y) => y <= BASES[basis].lastYear);
const yearSet = new Set(years);
const banksOn = bankFilter(banks, set, {splitEib});
const series = banksOn.series;
const banksShown = banks.filter((b) => banksOn.banks.has(b.bank));
const lenderName = (key) => series.find((s) => s.key === key)?.label ?? key;
const lenderColor = (key) => series.find((s) => s.key === key)?.color ?? "#8a96a1";
// Lending under the guarantee and recipient filter (the full tables when both are All).
const lent = lending({dyad, unallocated, cube: sectorCy, split});
// The filter note for all countries, for the charts below that ignore the chosen country.
const worldSplitText = splitNote(sectorCy, split, {has: banksOn.has, years, basis});
```

```js
const rows = lendingRows({dyad: lent.dyad, unallocated: lent.unallocated, iso3: country.iso3, basis, banks, set, splitEib, view: viewMode, years});
const splitText = splitNote(sectorCy, split, {has: banksOn.has, years, iso3: country.iso3 || undefined, basis});
const used = series.filter((s) => rows.some((d) => d.key === s.key));
const place = country.iso3 ? country.name : "all countries";
// Map: total per country over the chosen years.
const totals = new Map();
for (const d of lent.dyad) {
  if (!banksOn.has(d) || d.year < years[0] || d.year > years.at(-1)) continue;
  if (viewMode === "eligible" && !inEligibleView(d)) continue;
  if (d.n_operations == null) continue;
  totals.set(d.iso3, (totals.get(d.iso3) ?? 0) + (d[basis] ?? 0));
}
// Country figures only for one country or the eligible view; "–" where a bank's data do not cover the year.
const byCountry = Boolean(country.iso3) || viewMode === "eligible";
const tableRows = yearTable(rows, {years, series: used, banks, byCountry});
const coverText = coverageNote(banksShown, {byCountry, table: tableRows.some((r) => used.some((s) => r[s.label] == null))});
const idle = country.iso3 && viewMode === "eligible" ? eligibleWithoutLending({dyad: lent.dyad, iso3: country.iso3, banks, set, splitEib, years}) : [];
```

${basisNote(basis, yearsBetween(range)) ? html`<p class="note-inline">${basisNote(basis, yearsBetween(range))}</p>` : ""}

```js
display(grapher({
  title: `MDB lending to ${place}, ${years[0]}–${years.at(-1)}`,
  subtitle: `${viewMode === "loans" ? "All approved operations" : "Lending while the country was eligible"}, by bank, ${BASES[basis].long}.`,
  filename: `sources-of-finance-${country.iso3 || "world"}-${basis}`,
  rows: tableRows,
  initial: "chart",
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => used.length ? stackedArea(rows, {series: used, basis, width, years, toggle: false}) : html`<p class="note-inline">No lending in these years.</p>`)},
    {id: "share", label: "Shares", render: () => resize((width) => used.length ? stackedArea(rows, {series: used, basis, width, years, percent: true, toggle: false}) : html`<p></p>`)},
    {id: "map", label: "Map", render: () => resize((width) => choropleth(totals, {world, countries, basis, width, legendLabel: `${years[0]}–${years.at(-1)} total`, onSelect: (iso3) => {
      const pick = countries.find((c) => c.iso3 === iso3);
      if (pick) {
        countryEl.value = pick;
        countryEl.dispatchEvent(new Event("input", {bubbles: true}));
      }
    }}))},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [{key: "year", label: "Year"}, ...used.map((s) => ({key: s.label, label: s.label, num: true, format: (v) => money(v, basis)}))])}
  ],
  source: `${CREDIT.both}.`,
  notes: [
    bankNote(banks, set) || null,
    splitText || null,
    coverText || null,
    country.iso3 ? html`<a href=${`./country?iso3=${country.iso3}`}>Open the full country page for ${country.name} →</a>` : (viewMode === "loans" ? "The total includes regional operations that name no single country; the map shows country-allocated lending only." : null),
    idle.length ? `Eligible but received nothing in some years: ${idle.map((d) => `${d.bank} (${d.years.length} of ${d.total} eligible years)`).join("; ")}.` : null,
    "Click a country on the map to select it."
  ]
}));
```

## Each country’s biggest lender

<p class="prose">Which bank approved the most for each country, over the years chosen above or in one year, each country in its lender’s colour. Zoom in to read every country’s biggest lender by name; small states are dots.</p>

```js
const topModeEl = sync(Inputs.radio(["range", "year"], {label: "Biggest lender", value: param("top") === "year" ? "year" : "range",
  format: (k) => (k === "range" ? "Over the years chosen above" : "In one year")}), "top", (v) => (v === "range" ? null : v));
const topYearEl = yearInput({label: "Year", value: 2025, key: "topyear"});
display(controlRow(topModeEl, topYearEl));
```

```js
const topMode = Generators.input(topModeEl);
const topYear = Generators.input(topYearEl);
```

```js
topYearEl.style.display = topMode === "year" ? "" : "none";
const topYears = new Set(topMode === "year" ? [topYear] : years);
const topPeriod = topMode === "year" ? `in ${topYear}` : `${years[0]}–${years.at(-1)}`;
const unpricedYear = topMode === "year" && topYear > BASES[basis].lastYear;
// Per country, each bank's lending in the period: country rows inside the bank's coverage only.
const lentTo = new Map();
for (const d of lent.dyad) {
  if (d.n_operations == null || !topYears.has(d.year) || !banksOn.has(d)) continue;
  if (viewMode === "eligible" && !inEligibleView(d)) continue;
  for (const [key, value] of banksOn.values(d, basis)) {
    if (!(value > 0)) continue;
    if (!lentTo.has(d.iso3)) lentTo.set(d.iso3, new Map());
    lentTo.get(d.iso3).set(key, (lentTo.get(d.iso3).get(key) ?? 0) + value);
  }
}
const order = series.map((s) => s.key);
const top = topLenders(lentTo, order);
const countryName = new Map(countries.map((c) => [c.iso3, c.name]));
const topRows = [...top].filter(([, d]) => d.top).map(([iso3, d]) => ({
  iso3, country: countryName.get(iso3) ?? iso3, lender: lenderName(d.top.key), amount: d.top.value, share: d.top.value / d.total,
  next: d.next ? lenderName(d.next.key) : "", next_amount: d.next?.value ?? null, total: d.total, n_banks: d.n, tie: d.tie
})).sort((a, b) => a.country.localeCompare(b.country));
const ties = topRows.filter((r) => r.tie);
const topCover = coverageNote(banksShown, {byCountry: true, table: false});
```

```js
display(grapher({
  title: `Each country’s biggest MDB lender, ${topPeriod}`,
  level: 3,
  subtitle: `${viewMode === "loans" ? "All approved operations" : "Lending while the country was eligible"}, ${BASES[basis].long}. Each country in its biggest lender’s colour; click a bank in the key to pick out its countries.`,
  filename: `biggest-lender-${topMode === "year" ? topYear : `${years[0]}-${years.at(-1)}`}-${basis}`,
  rows: topRows.map((r) => ({iso3: r.iso3, country: r.country, biggest_lender: r.lender, amount: r.amount, share_of_mdb_lending_pct: Math.round(1000 * r.share) / 10,
    next_lender: r.next || null, next_amount: r.next_amount, all_mdb_lending: r.total, n_banks: r.n_banks})),
  initial: "map",
  tabs: [
    {id: "map", label: "Map", render: () => resize((width) => topRows.length
      ? topLenderMap(top, {world, countries, width, label: lenderName, color: lenderColor, format: (v) => money(v, basis), order, period: topPeriod})
      : html`<p class="note-inline">No lending from the banks shown ${topPeriod}.</p>`)},
    {id: "banks", label: "By bank", render: () => resize((width) => topRows.length
      ? topLenderPanels(top, {world, worldLow, countries, width, label: lenderName, color: lenderColor, order})
      : html`<p class="note-inline">No lending from the banks shown ${topPeriod}.</p>`)},
    {id: "table", label: "Table", render: () => dataTable(topRows, [
      {key: "country", label: "Country"}, {key: "lender", label: "Biggest lender"},
      {key: "amount", label: "Amount", num: true, format: (v) => money(v, basis)},
      {key: "share", label: "Share of its MDB lending", num: true, format: (v) => `${Math.round(100 * v)}%`},
      {key: "next", label: "Next biggest"},
      {key: "next_amount", label: "Next amount", num: true, format: (v) => (v == null ? "" : money(v, basis))},
      {key: "n_banks", label: "Banks lending", num: true}
    ])}
  ],
  source: `${CREDIT.both}.`,
  notes: [
    unpricedYear ? `${topYear} has no constant-2025 or PPP value yet: choose current US$ under Prices to see it.` : null,
    bankNote(banks, set) || null,
    worldSplitText || null,
    topCover || null,
    "The colours are the banks’ colours across the site. Some are hard to tell apart, for colour-blind readers above all: zoom in to read each country’s lender by name, click a bank in the key, or use the By bank maps and the table.",
    viewMode === "loans" ? "Counts lending to single countries; regional operations have no one recipient." : null,
    ties.length ? `${ties.map((r) => r.country).join(", ")}: two banks lent exactly the same; the bank listed first is shown.` : null
  ]
}));
```

## Lending by recipient region

<p class="prose">Each region’s lenders, or each bank’s regions, as shares or amounts, for the banks, years and filters chosen above (all countries, whichever country is picked).</p>

```js
// Lending by recipient region. Lending with no single recipient is kept apart:
// regional and multi-country operations, and bank-wide totals from annual
// reports (and approvals missing from the banks' lists) that name no country.
const regionOf = new Map(countries.map((c) => [c.iso3, c.region]));
const regionRows = [];
for (const d of lent.dyad) {
  if (d.n_operations == null || !yearSet.has(d.year) || !banksOn.has(d)) continue;
  if (viewMode === "eligible" && !inEligibleView(d)) continue;
  const group = regionOf.get(d.iso3) ?? NOT_SPLIT;
  for (const [key, value] of banksOn.values(d, basis)) if (value > 0) regionRows.push({group, key, value});
}
const unsplitBanks = {total: new Set(), unlisted: new Set()};
if (viewMode === "loans") for (const u of lent.unallocated) {
  if (!yearSet.has(u.year) || !banksOn.has(u)) continue;
  const bankTotal = u[`${basis}_bank_total`] ?? 0;
  const unlisted = u[`${basis}_unlisted`] ?? 0;
  if (bankTotal > 0) unsplitBanks.total.add(u.bank);
  if (unlisted > 0) unsplitBanks.unlisted.add(u.bank);
  let unsplit = bankTotal + unlisted;
  for (const [key, value] of banksOn.values(u, basis)) {
    if (!(value > 0)) continue;
    const off = Math.min(value, unsplit);
    unsplit -= off;
    if (value - off > 0) regionRows.push({group: REGIONAL, key, value: value - off});
    if (off > 0) regionRows.push({group: NOT_SPLIT, key, value: off});
  }
}
const regionBanks = series.filter((s) => regionRows.some((d) => d.key === s.key));
const regionsUsed = REGION_SERIES.filter((r) => regionRows.some((d) => d.group === r.key));
const bankRegionRows = regionRows.map((d) => ({group: d.key, key: d.group, value: d.value}));
const regionTable = regionBanks.map((s) => Object.fromEntries([["bank", s.label],
  ...regionsUsed.map((r) => [r.key, d3.sum(regionRows.filter((d) => d.key === s.key && d.group === r.key), (d) => d.value)]),
  ["total", d3.sum(regionRows.filter((d) => d.key === s.key), (d) => d.value)]]));
```

```js
display(grapher({
  title: `MDB lending by recipient region, ${years[0]}–${years.at(-1)}`,
  level: 3,
  subtitle: `${viewMode === "loans" ? "All approved operations" : "Lending while the country was eligible"}, ${BASES[basis].long}. Shares of each bar’s lending, or amounts; click a name in the legend to hide or show it.`,
  filename: `lending-by-region-${basis}`,
  rows: () => regionRows.length ? d3.rollups(regionRows, (v) => d3.sum(v, (d) => d.value), (d) => d.group, (d) => d.key)
    .flatMap(([region, ks]) => ks.map(([key, value]) => ({region, bank: lenderName(key), amount: value}))) : [],
  tabs: [
    {id: "region", label: "By region", render: () => resize((width) => shareBars(regionRows, {id: "region-by-bank", series: regionBanks, groups: REGION_SERIES.map((r) => r.key), width, format: (v) => money(v, basis)}))},
    {id: "bank", label: "By bank", render: () => resize((width) => shareBars(bankRegionRows, {id: "bank-by-region", series: regionsUsed, groups: regionBanks.map((s) => s.key), width, format: (v) => money(v, basis), groupLabel: lenderName}))},
    {id: "table", label: "Table", render: () => dataTable(regionTable, [{key: "bank", label: "Bank"}, ...regionsUsed.map((r) => ({key: r.key, label: r.label, num: true, format: (v) => money(v, basis)})), {key: "total", label: "Total", num: true, format: (v) => money(v, basis)}])}
  ],
  source: `${CREDIT.both}; regions: World Bank country classification.`,
  notes: [
    bankNote(banks, set) || null,
    worldSplitText || null,
    REGION_NOTE,
    viewMode === "loans" ? "‘Regional / multi-country’ is lending to several countries, or a whole region, at once." : "The eligible view counts lending to single countries only.",
    unsplitBanks.total.size || unsplitBanks.unlisted.size ? `‘Not split by country’ is lending the banks’ annual reports give ${[
      unsplitBanks.total.size ? `only as a bank-wide total (${andList([...unsplitBanks.total])})` : null,
      unsplitBanks.unlisted.size ? `as approvals missing from their lists of operations, without a country (${andList([...unsplitBanks.unlisted])})` : null
    ].filter(Boolean).join(", or ")}; see Methodology.` : null,
    basis === "ppp_2025" && viewMode === "loans" ? "In PPP dollars, lending with no single recipient has no value: PPP needs one country’s prices." : null
  ]
}));
```

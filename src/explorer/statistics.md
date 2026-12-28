---
title: Bank statistics
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, bankFilter, bankNote} from "../components/data.js";
import {money, count, pct, andList} from "../components/format.js";
import {bankInput, yearRangeInput, yearsBetween, controlRow, param, sync} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {lineChart, rankBars} from "../components/charts.js";
```

# Bank statistics

<p class="prose">How concentrated each bank’s ownership is, who holds the votes, and how widely it lends, year by year. Pick an indicator; banks without data for it are left out of the chart.</p>

```js
const [banks, stats] = await Promise.all([getBanks(), load("bank_stats")]);
// Banks whose annual reports give no country split: no country-based lending indicators.
const totalsOnly = banks.filter((b) => b.coverage_start_year == null && b.totals_start_year != null).map((b) => b.bank);
const fix3 = (v) => v.toFixed(3);
const INDICATORS = [
  {key: "gini", group: "Ownership", label: "Gini of vote shares", unit: "0 = equal votes, 1 = all votes with one shareholder", format: fix3, domain: [0, 1], tick: (v) => v.toFixed(1)},
  {key: "gini_adj", group: "Ownership", label: "Adjusted Gini of vote shares", unit: "Gini × n/(n−1), comparable across banks with few shareholders", format: fix3, domain: [0, 1], tick: (v) => v.toFixed(1)},
  {key: "top_share_pct", group: "Ownership", label: "Largest shareholder’s vote share", unit: "% of votes", format: (v) => pct(v, 1), domain: [0, 100]},
  {key: "borrower_vote_pct", group: "Ownership", label: "Votes held by borrowing members", unit: "% of votes held by members the bank can lend to", format: (v) => pct(v, 1), domain: [0, 100]},
  {key: "g7_vote_pct", group: "Ownership", label: "G7 vote share", unit: "% of votes held by Canada, France, Germany, Italy, Japan, the UK and the US", format: (v) => pct(v, 1), domain: [0, 100]},
  {key: "advanced_vote_pct", group: "Ownership", label: "Advanced economies’ vote share", unit: "% of votes, IMF country groups", format: (v) => pct(v, 1), domain: [0, 100]},
  {key: "emde_vote_pct", group: "Ownership", label: "Emerging and developing economies’ vote share", unit: "% of votes, IMF country groups", format: (v) => pct(v, 1), domain: [0, 100]},
  {key: "n_shareholders", group: "Ownership", label: "Number of shareholders", unit: "voting units with a positive share", format: (v) => count(v)},
  {key: "unga_coalition_ip", group: "Geopolitics", label: "UNGA ideal point of the shareholders", unit: "vote-weighted mean of the shareholders’ UN General Assembly ideal points (higher = closer to the US)", format: (v) => v.toFixed(2)},
  {key: "unga_hegemon_ip", group: "Geopolitics", label: "UNGA ideal point of the largest shareholder", unit: "UN General Assembly ideal point of the bank’s largest shareholder", format: (v) => v.toFixed(2)},
  {key: "usd_2025", group: "Lending", label: "Lending to eligible countries", unit: "constant 2025 US$", format: (v) => money(v, "usd_2025"), tick: (v) => money(v, "usd_2025", {digits: 0})},
  {key: "concessional_pct", group: "Lending", label: "Concessional share of lending", unit: "% of lending on concessional terms", format: (v) => pct(v, 1), domain: [0, 100]},
  {key: "n_eligible", group: "Lending", label: "Eligible countries", unit: "countries passing all five eligibility tests", format: (v) => count(v)},
  {key: "n_recipients", group: "Lending", label: "Countries lent to", unit: "countries with any lending that year (an operation, or a total from an annual report)", format: (v) => count(v)},
  {key: "lending_incidence_pct", group: "Lending", label: "Lending incidence", unit: "% of eligible countries with any lending that year", format: (v) => pct(v, 0), domain: [0, 100]}
];
const byKey = new Map(INDICATORS.map((d) => [d.key, d]));
```

```js
const indicatorEl = sync(Inputs.select(INDICATORS.map((d) => d.key), {label: "Indicator", value: byKey.has(param("indicator")) ? param("indicator") : "gini", format: (k) => `${byKey.get(k).group}: ${byKey.get(k).label}`}), "indicator", (v) => (v === "gini" ? null : v));
// Bank statistics are kept per bank, the EIB as a whole: one EIB switch.
const setEl = bankInput(banks, {eibArms: false});
const rangeEl = yearRangeInput();
display(controlRow(indicatorEl, rangeEl, setEl));
```

```js
const indicatorKey = Generators.input(indicatorEl);
const set = Generators.input(setEl);
const range = Generators.input(rangeEl);
```

```js
const banksOn = bankFilter(banks, set);
const bankList = banksOn.perBank.map((s) => ({key: s.bank, label: s.label, color: s.color}));
const keep = banksOn.banks;
const shownNote = bankNote(banks, set, {eibArms: false});
```

```js
const ind = byKey.get(indicatorKey);
const years = yearsBetween(range).filter((y) => y <= 2025);
const points = stats.filter((s) => keep.has(s.bank) && years.includes(s.year) && s[ind.key] != null && Number.isFinite(s[ind.key]));
const lineRows = points.map((s) => ({x: s.year, key: s.bank, value: s[ind.key]}));
const used = bankList.filter((b) => lineRows.some((d) => d.key === b.key));
const missing = bankList.filter((b) => keep.has(b.key) && !used.includes(b));
const lastYear = d3.max(points, (s) => s.year);
const latest = d3.rollups(points, (v) => d3.greatest(v, (s) => s.year), (s) => s.bank).map(([bank, s]) => ({label: s.year === lastYear ? bank : `${bank} (${s.year})`, value: s[ind.key], color: bankList.find((b) => b.key === bank)?.color})).sort((a, b) => b.value - a.value);
const tableRows = points.map((s) => ({bank: s.bank, year: s.year, value: s[ind.key], basis: s.basis, flagged: s.data_error_year}));
```

```js
display(grapher({
  title: `${ind.label}, ${years[0]}–${years.at(-1)}`,
  subtitle: `${ind.unit[0].toUpperCase()}${ind.unit.slice(1)}.`,
  filename: `bank-stats-${ind.key}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => used.length ? lineChart(lineRows, {series: used, width, yFormat: ind.tick ?? ind.format, yDomain: ind.domain}) : html`<p class="note-inline">No bank has this indicator in these years.</p>`)},
    {id: "rank", label: "Latest year", render: () => resize((width) => rankBars(latest, {width, format: ind.format, max: ind.domain?.[1]}))},
    {id: "table", label: "Table", render: () => dataTable(tableRows.sort((a, b) => a.bank.localeCompare(b.bank) || a.year - b.year), [
      {key: "bank", label: "Bank"},
      {key: "year", label: "Year"},
      {key: "value", label: ind.label, num: true, format: ind.format},
      {key: "basis", label: "Share basis"},
      {key: "flagged", label: "Known data issue", format: (v) => (v ? "yes" : "")}
    ])}
  ],
  source: ind.group === "Geopolitics"
    ? html`${CREDIT.by}, weighting Erik Voeten’s <a href="https://doi.org/10.7910/DVN/LEJUQZ">United Nations General Assembly Ideal Points</a> (Harvard Dataverse) by shareholdings from the banks’ annual reports.`
    : ind.group === "Ownership" ? `${CREDIT.shares}.` : `${CREDIT.both}.`,
  notes: [
    shownNote || null,
    missing.length ? `No data for this indicator: ${andList(missing.map((b) => b.label))}.` : null,
    ind.group === "Ownership" ? "Vote shares are voting power where published. CAF and the EIB publish no vote shares, so their capital shares are used; AIIB years without published votes use votes computed from its Articles (Art. 28). The EBRD’s two institutional shareholders, the EU and the EIB, are left out." : null,
    ind.key === "borrower_vote_pct" ? "A member counts as a borrower when it is inside the bank’s mandate area and its lending window is open, whether or not it borrowed that year, as in the thesis’s Table 4. Members whose status is unknown count as non-borrowers." : null,
    ind.group === "Lending" ? `Lending figures cover the years of each bank’s figures by country, and count totals from annual reports as well as operations; eligible countries are counted in every year the bank existed. “Lending to eligible countries” includes lending the rules do not explain (revealed eligibility).${totalsOnly.length ? ` ${andList(totalsOnly)} publish only bank-wide totals, not lending by country, so their lending figures are blank.` : ""}` : null
  ]
}));
```

## Governance typology and vote concentration

<p class="prose">The thesis groups the banks by Rebecca Ray’s (2021) governance typology: <strong>creditor-led</strong> banks, where votes are concentrated and borrowers have little say; <strong>core borrower-led</strong> banks, with concentrated votes but more borrowers on the board; and <strong>mutual aid-oriented</strong> banks, with more equal votes and borrower-centred governance. This table recomputes the thesis’s Table 4 from the current data.</p>

```js
const summary = d3.rollups(stats.filter((s) => keep.has(s.bank) && s.year <= 2025 && s.gini != null), (v) => {
  const sorted = v.sort((a, b) => a.year - b.year);
  const first = sorted[0];
  const last = sorted.at(-1);
  const recip = v.filter((s) => s.borrower_vote_pct != null && !s.data_error_year);
  return {
    typology: first.typology,
    source: first.typology_source,
    mean: d3.mean(v, (s) => s.gini),
    adj: d3.mean(v, (s) => s.gini_adj),
    first: `${first.gini.toFixed(3)} (${first.year})`,
    last: `${last.gini.toFixed(3)} (${last.year})`,
    n: last.n_shareholders,
    recipient: recip.length ? d3.mean(recip, (s) => s.borrower_vote_pct) : null
  };
}, (s) => s.bank).map(([bank, s]) => ({bank, ...s})).sort((a, b) => a.mean - b.mean);
display(grapher({
  title: "Concentration of vote power by bank, 2002–2025",
  subtitle: "Mean Gini of vote shares over the years with data, as in the thesis’s Table 4.",
  filename: "vote-concentration-by-bank",
  rows: summary,
  tabs: [
    {id: "table", label: "Table", render: () => dataTable(summary, [
      {key: "bank", label: "Bank"},
      {key: "typology", label: "Typology", format: (v, row) => (v ? `${v}${row.source === "assigned in the thesis" ? " (assigned)" : ""}` : "not classified")},
      {key: "mean", label: "Mean Gini", num: true, format: fix3},
      {key: "adj", label: "Adjusted Gini", num: true, format: fix3},
      {key: "first", label: "First year"},
      {key: "last", label: "Last year"},
      {key: "n", label: "Shareholders", num: true, format: count},
      {key: "recipient", label: "Borrower votes (%)", num: true, format: (v) => pct(v, 1)}
    ])},
    {id: "chart", label: "Chart", render: () => resize((width) => rankBars(summary.map((s) => ({label: `${s.bank} · ${s.typology ?? "not classified"}`, value: s.mean, color: s.typology === "creditor-led" ? "#12355b" : s.typology === "core borrower-led" ? "#e3a31c" : s.typology ? "#578145" : "#9aa5b1"})), {width, format: fix3, max: 1}))}
  ],
  source: `${CREDIT.shares}; typology: Rebecca Ray, “Who Controls Multilateral Development Finance?”, Global Governance 27, no. 1 (2021): 118–143.`,
  notes: [
    shownNote || null,
    "Ray does not classify the NDB or BADEA; the thesis assigns the NDB to mutual aid-oriented (high borrower representation and equal founding vote shares) and BADEA to creditor-led (none of its borrowers are shareholders). The CEB is not part of the thesis and is left unclassified.",
    "Borrower votes: mean share of votes held by members the bank can lend to, leaving out five bank-years with known data errors. Small differences from the printed table come from data updated since the thesis."
  ]
}));
```

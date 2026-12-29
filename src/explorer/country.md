---
title: Country profile
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getMeta, getSectors, bankFilter, bankNote, inEligibleView, withheldNote, lending, splitActive, inSplit, splitNote} from "../components/data.js";
import {BASES, flowBasisLong, money, count, share, andList, basisNote} from "../components/format.js";
import {basisInput, bankInput, splitEibInput, viewInput, measureInput, countryInput, yearInput, lendingInput, controlRow, YEARS, param, sync} from "../components/controls.js";
import {grapher, dataTable, downloadCsv} from "../components/grapher.js";
import {stackedArea, connectedBars} from "../components/charts.js";
import {lendingRows, eligibleWithoutLending, eligibilityCells, eligibilityHeatmap, yearTable, coverageNote, disbursementRows, disbursedCover, notDisbursed} from "../components/views.js";
import {sectorSeries, INSTRUMENTS} from "../components/sectors.js";
```

```js
const [banks, countries, sectors, meta, dyad, unallocated, membership, sectorCy, disbursements, disbursementCoverage] = await Promise.all([
  getBanks(), getCountries(), getSectors(), getMeta(), load("dyad"), load("unallocated"), load("membership"), load("sector_cy"),
  load("disbursements"), load("disbursement_coverage")
]);
const withData = new Set(dyad.map((d) => d.iso3));
const pickable = countries.filter((c) => withData.has(c.iso3));
```

```js
const countryEl = countryInput(pickable, {label: "Country", value: "KEN"});
const measureEl = measureInput();
// One year's figures, or the whole series (period=all in the URL).
const periodEl = sync(Inputs.radio(["year", "all"], {label: "Figures for", value: param("period") === "all" ? "all" : "year",
  format: (k) => (k === "year" ? "One year" : "All time")}), "period", (v) => (v === "all" ? "all" : null));
const yearEl = yearInput({label: "Year", value: 2025});
const viewEl = viewInput();
const basisEl = basisInput();
const setEl = bankInput(banks);
const eibEl = splitEibInput();
const splitEl = lendingInput();
display(controlRow(countryEl, measureEl, periodEl, yearEl, viewEl, basisEl, splitEl, eibEl, setEl));
```

```js
const country = Generators.input(countryEl);
const measure = Generators.input(measureEl);
const period = Generators.input(periodEl);
const year = Generators.input(yearEl);
const viewMode = Generators.input(viewEl);
const basis = Generators.input(basisEl);
const set = Generators.input(setEl);
const splitEib = Generators.input(eibEl);
const split = Generators.input(splitEl);
```

```js
const info = countries.find((c) => c.iso3 === country.iso3) ?? country;
const banksOn = bankFilter(banks, set, {splitEib});
const series = banksOn.series;
const priced = YEARS.filter((y) => y <= BASES[basis].lastYear);
// Approved: lending under the guarantee and recipient filter (the full tables
// when both are All). Disbursed: what the banks reported paying out, for the
// years of the CRS files; eligibility and that filter apply to approvals only.
const disbursed = measure === "disbursed";
viewEl.style.display = disbursed ? "none" : "";
const [flowFrom, flowTo] = meta.flows.years;
const shownYears = disbursed ? priced.filter((y) => y >= flowFrom && y <= flowTo) : priced;
const covered = disbursedCover(disbursementCoverage);
const lent = lending({dyad, unallocated, cube: sectorCy, split});
const rows = disbursed
  ? disbursementRows({disbursements, iso3: country.iso3, basis, banks, set, splitEib, years: shownYears})
  : lendingRows({dyad: lent.dyad, unallocated: lent.unallocated, iso3: country.iso3, basis, banks, set, splitEib, view: viewMode, years: priced});
const total = d3.sum(rows, (d) => d.value);
const inYear = d3.sum(rows.filter((d) => d.year === year), (d) => d.value);
const myDyad = lent.dyad.filter((d) => d.iso3 === country.iso3 && banksOn.has(d));
const splitText = splitNote(sectorCy, split, {has: banksOn.has, years: priced, iso3: country.iso3, basis});
const ops = d3.sum(myDyad, (d) => d.n_operations ?? 0);
const lenders = new Set(myDyad.filter((d) => d.n_records > 0).map((d) => d.bank));
const eligibleNow = myDyad.filter((d) => d.year === year && d.eligible === 1).map((d) => d.bank);
// All time: the biggest year, and every bank it could borrow from in some year.
const allTime = period === "all";
yearEl.style.display = allTime ? "none" : "";
const peak = d3.greatest(d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.year), ([, v]) => v);
const eligibleEver = [...new Set(myDyad.filter((d) => d.eligible === 1).map((d) => d.bank))];
const used = series.filter((s) => rows.some((d) => d.key === s.key));
const drawn = disbursed ? used.map((s) => ({...s, hatch: true})) : used;
const shownNote = bankNote(banks, set);
const verb = disbursed ? "disbursed" : "approved";
```

# ${info.name}

<p class="note-inline">${[info.region, info.income_group ? `${info.income_group} (World Bank, ${info.income_year})` : null, info.eu ? "EU member" : null].filter(Boolean).join(" · ")}</p>

<div class="counters">
  <div class="counter"><div class="value">${money(total, basis)}</div><div class="label">${disbursed ? "disbursed" : viewMode === "loans" ? "approved" : "approved while eligible"}, ${shownYears[0]}–${shownYears.at(-1)}, ${BASES[basis].label}</div></div>
  <div class="counter"><div class="value">${allTime ? (peak ? money(peak[1], basis) : "–") : disbursed && year > flowTo ? "–" : money(inYear, basis)}</div><div class="label">${allTime ? (peak ? `${verb} in its biggest year, ${peak[0]}` : `nothing ${verb} recorded`) : disbursed && year > flowTo ? `disbursed in ${year}: the CRS data end in ${flowTo}` : `${verb} in ${year}${year > BASES[basis].lastYear ? " (switch to nominal US$ for this year)" : ""}`}</div></div>
  <div class="counter"><div class="value">${disbursed ? new Set(used.map((s) => s.bank)).size : count(ops)}</div><div class="label">${disbursed ? `of the ${banksOn.banks.size} banks reported disbursements here` : `operations from ${lenders.size} of the ${banksOn.banks.size} banks`}</div></div>
  <div class="counter"><div class="value">${allTime ? eligibleEver.length : eligibleNow.length}</div><div class="label">${allTime
    ? `banks it could borrow from at some time in ${YEARS[0]}–${YEARS.at(-1)}${eligibleEver.length ? `: ${eligibleEver.join(", ")}` : ""}`
    : `banks it could borrow from in ${year}${eligibleNow.length ? `: ${eligibleNow.join(", ")}` : ""}`}</div></div>
</div>

${basisNote(basis, disbursed ? [] : allTime ? YEARS : [year]) ? html`<p class="note-inline">${basisNote(basis, allTime ? YEARS : [year])}</p>` : ""}

```js
const idle = !disbursed && viewMode === "eligible" ? eligibleWithoutLending({dyad: lent.dyad, iso3: country.iso3, banks, set, splitEib, years: priced}) : [];
const tableRows = yearTable(rows, {years: shownYears, series: used, banks, byCountry: true, covered: disbursed ? covered : undefined});
const coverText = disbursed ? "" : coverageNote(banks.filter((b) => banksOn.banks.has(b.bank)), {byCountry: true, table: tableRows.some((r) => used.some((s) => r[s.label] == null))});
// Disbursed: the banks that approved anything here in these years but have no
// disbursements for some of them.
const approvedKeys = disbursed ? new Set(lendingRows({dyad, unallocated, iso3: country.iso3, basis: "usd_nominal", banks, set, splitEib, view: "loans", years: shownYears}).map((d) => d.key)) : null;
const gaps = disbursed ? notDisbursed(series, shownYears, {covered, approvedKeys}) : [];
display(grapher({
  title: `Where ${info.name}’s MDB finance comes from`,
  subtitle: disbursed ? `Disbursements (gross) per year by bank, hatched, in ${flowBasisLong(basis)}.` : `Approved lending per year by bank, ${BASES[basis].long}.`,
  filename: `${country.iso3}-sources-of-finance-${disbursed ? "disbursed-" : ""}${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => used.length ? stackedArea(rows, {series: drawn, basis, width, years: shownYears, toggle: false}) : html`<p class="note-inline">${disbursed ? `No disbursements to ${info.name} are recorded in the CRS.` : "No lending recorded."}</p>`)},
    {id: "share", label: "Shares", render: () => resize((width) => used.length ? stackedArea(rows, {series: drawn, basis, width, years: shownYears, percent: true, toggle: false}) : html`<p></p>`)},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [{key: "year", label: "Year"}, ...used.map((s) => ({key: s.label, label: s.label, num: true, format: (v) => money(v, basis)}))])}
  ],
  source: disbursed ? `${CREDIT.lending}; disbursements: OECD, Creditor Reporting System (CC BY 4.0), the banks’ own reports to it.` : `${CREDIT.both}.`,
  notes: disbursed ? [
    shownNote || null,
    "Disbursed: the money each bank paid out in the year, before repayments (gross), as it reported it to the OECD’s Creditor Reporting System (CRS). The CRS covers only the countries on the DAC List of ODA Recipients. Eligibility and the guarantee and recipient filter apply to approvals only.",
    gaps.length ? `No disbursements reported for ${andList(gaps)}, though ${gaps.length > 1 ? "these banks" : "the bank"} approved lending here in those years. In the table, – marks such years; $0 means the bank reported disbursements that year, but none here.` : null,
    "Debt relief is left out: the CRS records a debt forgiven as money disbursed, though nothing is paid out. See Approved and disbursed for every country together."
  ] : [
    shownNote || null,
    splitText || null,
    coverText || null,
    idle.length ? `Eligible but received nothing in some years: ${idle.map((d) => `${d.bank} (${d.years.length} of ${d.total} eligible years)`).join("; ")}.` : null,
    "Regional operations that name several countries are not attributed to any one of them."
  ]
}));
```

```js
const cells = eligibilityCells({dyad, membership, iso3: country.iso3, banks, set, splitEib});
// All time: one row per bank over the whole series.
const ELIGIBLE = new Set(["eligible member", "eligible non-member"]);
const byBank = d3.group(cells, (c) => c.bank);
const summary = series.filter((s) => byBank.has(s.key)).map((s) => {
  const list = byBank.get(s.key);
  const yearsEligible = list.filter((c) => ELIGIBLE.has(c.state)).map((c) => c.year).sort((a, b) => a - b);
  const voted = list.filter((c) => c.vote != null).sort((a, b) => a.year - b.year).at(-1);
  return {bank: s.label, eligible_years: yearsEligible.length, span: yearsEligible.length ? `${yearsEligible[0]}–${yearsEligible.at(-1)}` : "–",
    revealed_years: list.filter((c) => c.state === "revealed").length, n_operations: d3.sum(list, (c) => c.n_operations ?? 0),
    vote: voted?.vote ?? null, vote_year: voted?.year ?? null};
});
display(grapher({
  title: `Which banks ${info.name} could borrow from`,
  subtitle: "Eligibility and membership per bank and year. Hover a cell for the five eligibility tests and their sources.",
  filename: `${country.iso3}-eligibility`,
  rows: cells.map(({detail, ...c}) => ({...c, detail: detail.join(" | ")})),
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => eligibilityHeatmap(cells, {banks: series.map((s) => ({bank: s.key})), width, years: YEARS}))},
    {id: "table", label: "Table", render: () => allTime ? dataTable(summary, [
      {key: "bank", label: "Bank"},
      {key: "eligible_years", label: "Years eligible", num: true},
      {key: "span", label: "First and last eligible year"},
      {key: "revealed_years", label: "Years lent to though not eligible", num: true},
      {key: "n_operations", label: "Operations", num: true, format: count},
      {key: "vote", label: "Latest vote share", num: true, format: (v, row) => (v == null ? "–" : `${v.toFixed(2)}% (${row.vote_year})`)}
    ], {caption: `Eligibility, ${YEARS[0]}–${YEARS.at(-1)}`}) : dataTable(cells.filter((c) => c.year === year), [
      {key: "bank", label: "Bank"},
      {key: "state", label: `Status in ${year}`},
      {key: "vote", label: "Vote share", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(2)}%`)},
      {key: "n_operations", label: "Operations", num: true, format: count},
      {key: "detail", label: "Tests", format: (v) => v.join("; ")}
    ], {caption: `Eligibility in ${year}`})}
  ],
  source: `${CREDIT.eligibility} (see Sources & licences).`,
  notes: [shownNote || null, "Eligible = the bank existed, the country was a borrowing member (where the bank requires one), inside the bank’s mandate area, its lending window was open, and it was not barred. ‘Lent to though not eligible’ marks lending the rules do not explain, which the thesis counts as revealed eligibility."]
}));
```

```js
const sectorList = sectorSeries(sectors);
const sec = sectorCy.filter((d) => d.iso3 === country.iso3 && banksOn.has(d) && d.year <= BASES[basis].lastYear && (!splitActive(split) || inSplit(d, split)));
const secRows = sec.map((d) => ({year: d.year, key: d.sector_group, value: d[basis] ?? 0}));
const inferred = d3.sum(sec, (d) => d[`${basis}_inferred`] ?? 0) / Math.max(1, d3.sum(sec, (d) => d[basis] ?? 0));
const secUsed = sectorList.filter((s) => secRows.some((d) => d.key === s.key && d.value > 0));
const secTable = priced.map((y) => Object.fromEntries([["year", y], ...secUsed.map((s) => [s.label, d3.sum(secRows.filter((d) => d.year === y && d.key === s.key), (d) => d.value)])]));
display(grapher({
  title: `What the money is for: ${info.name}’s sectors`,
  subtitle: `Approved lending by OECD DAC sector group per year, ${BASES[basis].label}.`,
  filename: `${country.iso3}-sectors-${basis}`,
  rows: secTable,
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => secUsed.length ? connectedBars(secRows, {series: secUsed, basis, width, years: priced}) : html`<p class="note-inline">No lending recorded.</p>`)},
    {id: "share", label: "Shares", render: () => resize((width) => secUsed.length ? connectedBars(secRows, {series: secUsed, basis, width, years: priced, percent: true}) : html`<p></p>`)},
    {id: "table", label: "Table", render: () => dataTable(secTable, [{key: "year", label: "Year"}, ...secUsed.map((s) => ({key: s.label, label: s.label, num: true, format: (v) => money(v, basis)}))])}
  ],
  source: `${CREDIT.sectors}.`,
  notes: [shownNote || null, splitText || null, inferred > 0 ? `${inferred < 0.01 ? "Under 1%" : share(inferred, 0)} of this lending has its sector inferred from the operation’s own name or description, because the bank publishes none.` : null, "Includes all operation types (loans, grants, guarantees, equity, trade finance, technical assistance)."]
}));
```

## Operations

```js
const projects = await load("projects");
```

```js
const mine = projects.filter((p) => p.iso3 === country.iso3 && banksOn.has(p) && (!splitActive(split) || inSplit(p, split))).sort((a, b) => b.year - a.year || (b.usd_nominal ?? 0) - (a.usd_nominal ?? 0));
const query = Inputs.search(mine, {placeholder: `Search ${mine.length} operations…`, columns: ["project_name", "bank", "dac_name", "status", "project_id"]});
// Name only the withheld banks that lent to this country.
const withheld = withheldNote(meta, lenders);
if (withheld) display(html`<p class="note-inline">${withheld}</p>`);
display(query);
```

```js
const found = Generators.input(query);
```

```js
display(Inputs.table(found, {
  columns: ["year", "bank", "project_name", "sector_group", "instrument", "guarantee", "recipient_sector", basis, "amount_original", "currency", "status"],
  header: {year: "Year", bank: "Bank", project_name: "Operation", sector_group: "Sector", instrument: "Instrument", guarantee: "Guarantee", recipient_sector: "Recipient", [basis]: BASES[basis].label, amount_original: "Amount as reported", currency: "Currency", status: "Status"},
  format: {
    project_name: (v, i, data) => (data[i].url ? html`<a href=${data[i].url} target="_blank" rel="noopener noreferrer">${v ?? data[i].project_id}</a>` : v ?? data[i].project_id),
    sector_group: (v, i, data) => html`<span>${sectorList.find((s) => s.key === v)?.label ?? v}${data[i].dac_inferred ? html` <span class="badge" title="Sector inferred from the operation’s own text">inferred</span>` : ""}</span>`,
    instrument: (v) => INSTRUMENTS[v] ?? v,
    guarantee: (v) => v ?? "–",
    recipient_sector: (v) => v ?? "–",
    [basis]: (v) => money(v, basis),
    amount_original: (v) => (v == null ? "–" : d3.format(",.0f")(v)),
    year: (v) => String(v)
  },
  align: {[basis]: "right", amount_original: "right"},
  rows: 18,
  select: false,
  layout: "auto"
}));
```

```js
const dyadRows = dyad.filter((d) => d.iso3 === country.iso3);
display(html`<div class="controls">
  <strong>Download ${info.name}:</strong>
  <button type="button" class="button button-plain" onclick=${() => downloadCsv(mine, `${country.iso3}-operations`)}>⤓ Operations (${count(mine.length)} rows, CSV)</button>
  <button type="button" class="button button-plain" onclick=${() => downloadCsv(dyadRows, `${country.iso3}-country-year-bank`)}>⤓ Country × year × bank (${count(dyadRows.length)} rows, CSV)</button>
  <a href="../data/downloads">All downloads, codebook and licence →</a>
</div>`);
```

<p class="note-inline">Links in the operations table go to each bank’s own project page. Amounts are approvals (commitments), not disbursements; “as reported” is in the currency the bank publishes, which is not always the loan’s contract currency.</p>

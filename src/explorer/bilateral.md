---
title: MDBs and bilateral donors
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getMeta, getDonors, getSectors, bankFilter} from "../components/data.js";
import {BASES, flowBasisLong, money, count, pct, andList, yearSpan} from "../components/format.js";
import {basisInput, measureInput, MEASURES, yearRangeInput, yearsBetween, countryInput, controlRow} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {connectedBars, rankBars, shareBars} from "../components/charts.js";
import {sectorSeries} from "../components/sectors.js";
```

# MDB lending next to bilateral aid

<p class="prose">How much the multilateral development banks lend to a country, compared with what governments give or lend to it directly as official development assistance (ODA). Donors are split into members of the OECD’s Development Assistance Committee (DAC) and other countries that report their aid to the OECD. Approved means commitments, disbursed means money paid out in the year; the two are never added together.</p>

```js
const [banks, countriesAll, meta, donors, sectors, bilateral, bilateralSectors, disbAll, coverage, dyad, sectorCy, odaRows] = await Promise.all([
  getBanks(), getCountries(), getMeta(), getDonors(), getSectors(), load("bilateral"), load("bilateral_sectors"), load("disbursements"),
  load("disbursement_coverage"), load("dyad"), load("sector_cy"), load("oda_recipients")
]);
```

```js
const flowYears = meta.flows.years;
const odaCountries = new Set(odaRows.map((d) => d.iso3));
const measureEl = measureInput();
const basisEl = basisInput();
const rangeEl = yearRangeInput({value: flowYears});
const countryEl = countryInput(countriesAll.filter((c) => odaCountries.has(c.iso3)), {allowWorld: true});
display(controlRow(measureEl, basisEl, rangeEl, countryEl));
```

```js
const measure = Generators.input(measureEl);
const basis = Generators.input(basisEl);
const range = Generators.input(rangeEl);
const country = Generators.input(countryEl);
```

```js
// Three groups, validated in this order with the dataviz palette script
// (lightness, chroma, colour-blind and normal-vision separation, all pairs);
// the sand is below 3:1 against the page, so the table and labels carry it too.
// Disbursed amounts are hatched, approved ones solid.
const GROUPS = [
  {key: "mdb", label: "MDBs", color: "#07519d"},
  {key: "DAC", label: "DAC donors", color: "#6c93d2"},
  {key: "non-DAC", label: "Non-DAC donors", color: "#ceb162"}
];
const hatch = measure === "disbursed";
const series = GROUPS.map((g) => ({...g, hatch}));
const color = Object.fromEntries(GROUPS.map((g) => [g.key, g.color]));
const mdbs = bankFilter(banks, "mdb");
const years = yearsBetween(range).filter((y) => y >= flowYears[0] && y <= flowYears[1]);
const yearSet = new Set(years);
const odaSet = new Set(odaRows.map((d) => `${d.iso3} ${d.year}`));
const inPlace = (d) => d.iso3 != null && (!country.iso3 || d.iso3 === country.iso3);
const field = `${measure}_${basis}`;
const donorName = new Map(donors.map((d) => [d.donor_code, d.name]));
const bankName = new Map(banks.map((b) => [b.bank, b.name]));

// MDBs: approvals to the countries on the DAC list that year, or the
// disbursements the banks reported to the CRS (only bank-years it covers).
const mdbRows = measure === "approved"
  ? dyad.filter((d) => yearSet.has(d.year) && inPlace(d) && mdbs.has(d) && odaSet.has(`${d.iso3} ${d.year}`))
  : disbAll.filter((d) => yearSet.has(d.year) && inPlace(d) && mdbs.has(d));
const donorRows = bilateral.filter((d) => yearSet.has(d.year) && inPlace(d));
const rows = [
  ...mdbRows.map((d) => ({year: d.year, key: "mdb", value: mdbs.value(d, basis) ?? 0})),
  ...donorRows.map((d) => ({year: d.year, key: d.dac_status, value: d[field] ?? 0}))
];
const fmt = (v) => money(v, basis);
const sums = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.year, (d) => d.key);
const byYear = years.map((year) => {
  const of = (key) => sums.get(year)?.get(key) ?? 0;
  const row = {year, mdb: of("mdb"), DAC: of("DAC"), "non-DAC": of("non-DAC")};
  row.total = row.mdb + row.DAC + row["non-DAC"];
  return row;
});
const totals = Object.fromEntries(GROUPS.map((g) => [g.key, d3.sum(byYear, (d) => d[g.key])]));
const grand = d3.sum(GROUPS, (g) => totals[g.key]);

// The largest donors and banks over the years chosen; colour is the group.
const lastStatus = d3.rollup(donorRows, (v) => d3.greatest(v, (d) => d.year).dac_status, (d) => d.donor_code);
const ranking = [
  ...d3.rollups(donorRows, (v) => d3.sum(v, (d) => d[field] ?? 0), (d) => d.donor_code).map(([code, value]) => {
    const st = lastStatus.get(code);
    return {label: donorName.get(code) ?? `Donor ${code}`, value, color: color[st], hatch, note: st === "DAC" ? "DAC donor" : "Non-DAC donor"};
  }),
  ...d3.rollups(mdbRows, (v) => d3.sum(v, (d) => mdbs.value(d, basis) ?? 0), (d) => mdbs.key(d)).map(([bank, value]) => (
    {label: bank, value, color: color.mdb, hatch, note: `MDB: ${bankName.get(bank) ?? bank}`}
  ))
].filter((d) => d.value > 0).sort((a, b) => b.value - a.value).slice(0, 25);

// For the notes.
const coveredBanks = (year) => new Set(coverage.filter((c) => c.year === year && ["covered", "partial"].includes(c.status) && mdbs.has({bank: c.bank})).map((c) => c.bank)).size;
const nMdbs = banks.filter((b) => (b.group ?? "MDB") === "MDB").length;
const unallocated = country.iso3 ? 0 : d3.sum(bilateral.filter((d) => yearSet.has(d.year) && d.iso3 == null), (d) => d[field] ?? 0);
const debt = country.iso3 ? 0 : d3.sum(meta.flows.debt_relief_left_out.bilateral.filter((d) => yearSet.has(d.year)), (d) => d[`${measure}_usd_nominal`]);
const nonDacNames = [...new Set(donorRows.filter((d) => d.dac_status === "non-DAC" && (d[field] ?? 0) > 0).map((d) => donorName.get(d.donor_code) ?? d.donor_code))].sort();
const nonDacYears = new Set(bilateral.filter((d) => d.dac_status === "non-DAC").map((d) => d.year));
const noNonDac = years.filter((y) => !nonDacYears.has(y));
const where = country.iso3 ? country.name : "the countries on the DAC list";
```

```js
display(grapher({
  title: `${MEASURES[measure]}: MDBs and bilateral donors, ${country.iso3 ? `in ${country.name}, ` : ""}${yearSpan(years[0], years.at(-1))}`,
  subtitle: `${measure === "disbursed" ? "Gross disbursements (hatched)" : "Commitments (solid)"}, in ${flowBasisLong(basis)}.`,
  filename: `mdbs-bilateral-${measure}-${country.iso3 || "all"}-${basis}`,
  rows: byYear.map((d) => ({year: d.year, measure, mdbs: d.mdb, dac_donors: d.DAC, non_dac_donors: d["non-DAC"]})),
  tabs: [
    {id: "years", label: "Per year", render: () => resize((width) => connectedBars(rows, {series, basis, width, years, format: fmt, empty: "Nothing for this selection."}))},
    {id: "shares", label: "Shares", render: () => resize((width) => connectedBars(rows, {series, basis, width, years, percent: true, empty: "Nothing for this selection."}))},
    {id: "donors", label: "Largest donors", render: () => resize((width) => ranking.length ? rankBars(ranking, {width, format: (v) => `${fmt(v)} (${pct((100 * v) / grand, 1)})`}) : html`<p class="note-inline">Nothing for this selection.</p>`)},
    {id: "table", label: "Table", render: () => dataTable(byYear, [
      {key: "year", label: "Year"},
      {key: "mdb", label: "MDBs", num: true, format: fmt},
      {key: "DAC", label: "DAC donors", num: true, format: fmt},
      {key: "non-DAC", label: "Non-DAC donors", num: true, format: fmt},
      {key: "mdb", label: "MDBs’ share", num: true, format: (v, row) => (row.total ? pct((100 * v) / row.total, 1) : "–")}
    ], {caption: `${MEASURES[measure]}, ${where}, ${BASES[basis].label}`})}
  ],
  source: `${CREDIT.lending}; bilateral ODA${measure === "disbursed" ? " and MDB disbursements" : ""}: OECD, Creditor Reporting System (CC BY 4.0).`,
  notes: [
    `Bilateral ODA is what a government gives or lends to the country itself, as the OECD’s Creditor Reporting System (CRS) records it: grants, concessional loans and equity. Its contributions to multilateral agencies are left out, since what those agencies lend is their own flow; the MDBs’ part of it is shown as MDBs.`,
    measure === "approved"
      ? `MDBs: the approvals of the ${nMdbs} development banks on this site, to the countries on the DAC List of ODA Recipients in each year (the only countries the CRS covers).`
      : `MDBs: the disbursements the banks reported to the CRS, which has them for ${coveredBanks(years[0])} of the ${nMdbs} banks in ${years[0]} and ${coveredBanks(years.at(-1))} in ${years.at(-1)}; a bank-year without them is left out, not counted as zero (see Approved and disbursed).`,
    `A donor counts as a DAC donor from the year it joined the committee: Korea in 2010; Czechia, Iceland, Poland, the Slovak Republic and Slovenia in 2013; Hungary in 2016; Lithuania in 2022; Estonia in 2023.`,
    nonDacNames.length ? `Non-DAC donors here: ${andList(nonDacNames)}.` : null,
    !country.iso3 && noNonDac.length ? `No non-DAC country reported to the CRS for ${andList(noNonDac.map(String))}.` : null,
    unallocated ? `Not counted: ${fmt(unallocated)} of bilateral ODA not allocated to a country (regional programmes, and donors’ own costs such as refugees in the donor country and administration).` : null,
    debt ? `Debt relief is left out (${money(debt, "usd_nominal")} of bilateral ODA in these years, in current dollars): the CRS records a debt forgiven as money disbursed, though nothing is paid out.` : null,
    "Not yet included: China’s development finance (AidData’s Global Chinese Development Finance data), and the OECD’s estimates for countries that do not report to it, such as India, Brazil and South Africa."
  ]
}));
```

```js
// The sector mix of each group: the banks' approvals by the sector groups of
// their operations, the donors' aid by its CRS purpose codes, grouped the same
// way. The banks' disbursements have no sector here.
const sectorList = sectorSeries(sectors).map((s) => ({...s, hatch}));
const groupLabel = new Map(GROUPS.map((g) => [g.key, g.label]));
const sectorRows = [
  ...(measure === "approved"
    ? sectorCy.filter((d) => yearSet.has(d.year) && inPlace(d) && mdbs.has(d) && odaSet.has(`${d.iso3} ${d.year}`))
        .map((d) => ({group: "mdb", key: d.sector_group, value: mdbs.value(d, basis) ?? 0}))
    : []),
  ...bilateralSectors.filter((d) => yearSet.has(d.year) && inPlace(d)).map((d) => ({group: d.dac_status, key: d.sector_group, value: d[field] ?? 0}))
];
const sectorsUsed = sectorList.filter((s) => sectorRows.some((d) => d.key === s.key && d.value > 0));
const sectorTable = GROUPS.flatMap((g) => sectorsUsed.map((s) => ({
  group: g.label,
  sector: s.label,
  value: d3.sum(sectorRows, (d) => (d.group === g.key && d.key === s.key ? d.value : 0))
}))).filter((d) => d.value !== 0);
display(grapher({
  title: `${MEASURES[measure]} by sector: MDBs and bilateral donors, ${country.iso3 ? `in ${country.name}, ` : ""}${yearSpan(years[0], years.at(-1))}`,
  subtitle: `Shares of each group’s ${measure === "disbursed" ? "disbursements" : "commitments"}, or amounts, in ${flowBasisLong(basis)}. Click a sector in the legend to hide or show it, or double-click it to show it alone.`,
  filename: `mdbs-bilateral-sectors-${measure}-${country.iso3 || "all"}-${basis}`,
  rows: sectorTable,
  tabs: [
    {id: "mix", label: "Sector mix", render: () => resize((width) => shareBars(sectorRows, {
      id: `bilateral-sectors-${measure}`, series: sectorsUsed, groups: GROUPS.map((g) => g.key), width, format: fmt,
      groupLabel: (g) => groupLabel.get(g) ?? g, emptyText: "nothing for this selection"
    }))},
    {id: "table", label: "Table", render: () => dataTable(sectorTable, [
      {key: "group", label: "Group"},
      {key: "sector", label: "Sector"},
      {key: "value", label: `${MEASURES[measure]}, ${BASES[basis].label}`, num: true, format: fmt}
    ], {caption: `${MEASURES[measure]} by sector, ${where}, ${BASES[basis].label}`})}
  ],
  source: `${CREDIT.sectors}; bilateral ODA: OECD, Creditor Reporting System (CC BY 4.0).`,
  notes: [
    measure === "disbursed"
      ? "The site does not yet split the banks’ disbursements by sector, so the MDBs appear under Approved only."
      : "MDBs: the sector groups of their approved operations, as on the Sectors page, for the countries on the DAC List of ODA Recipients in each year.",
    "Donors: their CRS purpose codes, grouped as the banks’ operations are. Their debt relief is left out, so ‘Budget support, commodities & debt’ holds none of it for them.",
    "‘Administrative, NGOs & refugees’ holds what donors book to a country for these purposes; their costs at home are not allocated to a country and are left out here. ‘Unallocated / unspecified’ is aid the CRS gives no purpose for (code 998)."
  ]
}));
```

## Reading the comparison

- **Donors.** The DAC donors are the members of the OECD’s Development Assistance Committee, the main group of traditional donors; a country counts as one from the year it joined. Non-DAC donors are the other countries that report their aid to the OECD with the same definitions, such as Türkiye, the United Arab Emirates and Saudi Arabia.
- **Approved and disbursed.** For donors, approved means the commitments in the CRS and disbursed the money paid out in the year; for MDBs, approved means the banks’ own approvals data, and disbursed their reports to the CRS. Prices are the site’s own: current dollars, constant 2025 dollars and PPP, as for the MDBs.
- **What is not compared.** Only the countries on the DAC List of ODA Recipients appear, since the CRS records no other recipients. Other official flows that are not aid, such as export credits and non-concessional loans from governments, are left out, as is debt relief.
- **More.** The [Methodology](../data/methodology#disbursements-and-bilateral-aid) sets out the rules, and the full tables, donor by donor, are on the [Downloads](../data/downloads) page.

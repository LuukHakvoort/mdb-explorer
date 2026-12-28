---
title: Shareholders
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, getCountries, getWorld, bankFilter, bankNote, inEligibleView} from "../components/data.js";
import {BASES, money, count, pct, basisNote, andList} from "../components/format.js";
import {basisInput, bankInput, viewInput, countryInput, yearInput, yearRangeInput, yearsBetween, controlRow, param, sync} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {rankBars, stackedRank, choropleth, lineChart} from "../components/charts.js";
```

# Who owns the banks

<p class="prose">Each bank is owned by its member countries. Votes follow capital subscriptions, plus equal basic votes at most banks. Pick a bank and a year to see its largest shareholders by voting power and by capital. Further down, <em>influence</em> weighs every dollar a bank lends by each shareholder’s vote, to show whose votes stand behind the most lending.</p>

```js
const [banks, countries, world, membership, stats, dyad, unallocated] = await Promise.all([
  getBanks(), getCountries(), getWorld(), load("membership"), load("bank_stats"), load("dyad"), load("unallocated")
]);
const names = new Map(countries.map((c) => [c.iso3, c.name]));
const nameOf = (iso3) => names.get(iso3) ?? iso3;
// The first year a bank's sanctions or suspension of a shareholder apply.
const sanctionStart = d3.rollup(membership.filter((m) => m.sanctioned), (v) => d3.min(v, (m) => m.year), (m) => `${m.bank}|${m.iso3}`);
const bankCodes = banks.map((b) => b.bank);
```

```js
const bankEl = sync(Inputs.select(bankCodes, {label: "Bank", value: bankCodes.includes(param("bank")) ? param("bank") : "IBRD", format: (b) => `${b}: ${banks.find((x) => x.bank === b).name}`}), "bank", (v) => (v === "IBRD" ? null : v));
const yearEl = yearInput({label: "Year", value: 2025});
const topEl = sync(Inputs.select([10, 15, 20, 30], {label: "Show top", value: [10, 15, 20, 30].includes(Number(param("top"))) ? Number(param("top")) : 15}), "top", (v) => (v === 15 ? null : String(v)));
display(controlRow(bankEl, yearEl, topEl));
```

```js
const bank = Generators.input(bankEl);
const year = Generators.input(yearEl);
const topN = Generators.input(topEl);
```

```js
const bankInfo = banks.find((b) => b.bank === bank);
const members = membership.filter((m) => m.bank === bank && m.year === year && m.member === 1);
const stat = stats.find((s) => s.bank === bank && s.year === year);
const ranking = (key) => {
  const withShare = members.filter((m) => m[key] != null && m[key] > 0).sort((a, b) => b[key] - a[key]);
  const shown = withShare.slice(0, topN).map((m) => ({label: nameOf(m.iso3), value: m[key], color: bankInfo.color, note: m.accession_date ? `Member since ${m.accession_date.slice(0, 4)}` : null}));
  const rest = withShare.slice(topN);
  if (rest.length) shown.push({label: `${rest.length} other members`, value: d3.sum(rest, (m) => m[key]), color: "#9aa5b1"});
  const total = d3.sum(withShare, (m) => m[key]);
  return {shown, total, n: withShare.length};
};
const votes = ranking("voting_power_pct");
const capital = ranking("capital_share_pct");
const weights = ranking("weight_pct");
const carried = members.find((m) => m.weight_pct != null)?.weight_basis?.endsWith("carried_forward") ? members.find((m) => m.weight_pct != null) : null;
const BANK_NOTES = {
  EBRD: "The European Union and the European Investment Bank each hold about 3% of EBRD capital. They are not countries and are not in this panel, so the country shares here sum to about 94%.",
  CDB: "The CDB’s five UK overseas territories vote as one member; their joint votes are shown on the British Virgin Islands row.",
  CAF: "CAF publishes no vote shares (its one ‘voting’ figure is a share of Board seats), so capital shares are used for its statistics.",
  EIB: "The EIB’s shareholders are the EU member states. It publishes their capital subscriptions but no vote shares, so capital is used.",
  AIIB: "The AIIB publishes vote shares for 2022–24 only. For other years the statistics below use votes computed from its Articles of Agreement (Art. 28), as in the thesis.",
  BADEA: "BADEA’s shareholders are Arab League states and it lends only to non-Arab African countries, so none of its borrowers holds a vote."
};
const fmtShare = (v) => pct(v, v < 1 ? 2 : 1);
```

<div class="counters">
  <div class="counter"><div class="value">${count(members.length)}</div><div class="label">member countries of the ${bank} in ${year}</div></div>
  <div class="counter"><div class="value">${stat?.gini != null ? stat.gini.toFixed(3) : "–"}</div><div class="label">Gini of ${stat?.basis?.startsWith("voting") ? "vote" : "capital"} shares (0 = equal, 1 = one holder)</div></div>
  <div class="counter"><div class="value">${stat?.top_share_pct != null ? fmtShare(stat.top_share_pct) : "–"}</div><div class="label">held by the largest shareholder${stat?.top_shareholder ? `, ${nameOf(stat.top_shareholder)}` : ""}</div></div>
  <div class="counter"><div class="value">${stat?.borrower_vote_pct != null ? fmtShare(stat.borrower_vote_pct) : "–"}</div><div class="label">held by members it can lend to</div></div>
</div>

```js
const panel = (title, r, key) => r.n
  ? html`<div><h3>${title}</h3>${resize((width) => rankBars(r.shown, {width, format: fmtShare}))}<p class="note-inline">${r.n} members with a share; shares sum to ${pct(r.total, 1)}.</p></div>`
  : html`<div><h3>${title}</h3><p class="note-inline">Not published for ${year}.${key === "voting_power_pct" && carried ? ` The panel carries forward ${carried.weight_basis.replace("_carried_forward", "")} shares from ${carried.weight_source_year}.` : ""}</p></div>`;
const memberRows = members.map((m) => ({country: nameOf(m.iso3), iso3: m.iso3, vote: m.voting_power_pct, capital: m.capital_share_pct, weight: m.weight_pct, weight_basis: m.weight_basis, borrower: m.recipient_status === 1 ? "yes" : m.recipient_status === 0 ? "no" : "–", since: m.accession_date?.slice(0, 4) ?? "–"})).sort((a, b) => (b.weight ?? b.vote ?? b.capital ?? 0) - (a.weight ?? a.vote ?? a.capital ?? 0));
display(grapher({
  title: `Largest shareholders of the ${bank}, ${year}`,
  subtitle: bankInfo.name,
  filename: `shareholders-${bank}-${year}`,
  rows: memberRows,
  tabs: [
    {id: "chart", label: "Chart", render: () => html`<div class="grid grid-cols-2">${panel("Voting power", votes, "voting_power_pct")}${panel("Capital subscribed", capital, "capital_share_pct")}</div>${!votes.n && !capital.n && weights.n ? html`<div><h3>Weights used in the panel</h3>${resize((width) => rankBars(weights.shown, {width, format: fmtShare}))}</div>` : ""}`},
    {id: "table", label: "Table", render: () => dataTable(memberRows, [
      {key: "country", label: "Member"},
      {key: "vote", label: "Voting power", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(3)}%`)},
      {key: "capital", label: "Capital", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(3)}%`)},
      {key: "weight", label: "Weight used", num: true, format: (v, row) => (v == null ? "–" : `${v.toFixed(3)}% (${row.weight_basis?.replace(/_/g, " ")})`)},
      {key: "borrower", label: "Borrowing member"},
      {key: "since", label: "Member since"}
    ], {caption: `${bank} members in ${year}`})}
  ],
  source: `${CREDIT.shares}.`,
  notes: [BANK_NOTES[bank] ?? null, "‘Weight used’ is the share the thesis weights each member by: voting power where the bank publishes it, else capital, carried forward from the latest year with data where a year is missing."]
}));
```

## Influence: whose votes stand behind the lending

```js
const viewEl = viewInput();
const basisEl = basisInput();
const setEl = bankInput(banks);
const rangeEl = yearRangeInput();
display(controlRow(viewEl, basisEl, rangeEl, setEl));
```

```js
const viewMode = Generators.input(viewEl);
const basis = Generators.input(basisEl);
const set = Generators.input(setEl);
const range = Generators.input(rangeEl);
```

```js
const years = yearsBetween(range).filter((y) => y <= BASES[basis].lastYear);
const yearSet = new Set(years);
const banksOn = bankFilter(banks, set);
// Lending per bank-year in the chosen view.
const lent = new Map();
const add = (b, y, v) => lent.set(`${b}|${y}`, (lent.get(`${b}|${y}`) ?? 0) + (v ?? 0));
for (const d of dyad) {
  if (!banksOn.has(d) || !yearSet.has(d.year)) continue;
  if (viewMode === "eligible" && !inEligibleView(d)) continue;
  add(d.bank, d.year, d[basis]);
}
if (viewMode === "loans") for (const u of unallocated) if (banksOn.has(u) && yearSet.has(u.year)) add(u.bank, u.year, banksOn.value(u, basis));
const influenceRows = [];
for (const m of membership) {
  if (m.member !== 1 || !(m.weight_pct > 0) || !banksOn.banks.has(m.bank) || !yearSet.has(m.year)) continue;
  const l = lent.get(`${m.bank}|${m.year}`);
  // A shareholder its bank has sanctioned or suspended has no influence while the measure lasts.
  if (l) influenceRows.push({iso3: m.iso3, bank: m.bank, year: m.year, weight: m.weight_pct, value: m.sanctioned ? 0 : (m.weight_pct / 100) * l, sanctioned: m.sanctioned});
}
// "Russia: EBRD from 2014, IBRD, IDA and NDB from 2022": the sanctions in view, by country.
const sanctionText = d3.rollups(influenceRows.filter((d) => d.sanctioned), (v) => [...new Set(v.map((d) => d.bank))], (d) => d.iso3)
  .sort((a, b) => d3.ascending(nameOf(a[0]), nameOf(b[0])))
  .map(([iso3, list]) => {
    const byYear = d3.groups(list.map((bank) => [bank, sanctionStart.get(`${bank}|${iso3}`)]).sort((a, b) => a[1] - b[1]), (d) => d[1]);
    return `${nameOf(iso3)}: ${byYear.map(([y, xs]) => `${andList(xs.map((d) => d[0]))} from ${y}`).join(", ")}`;
  });
const byCountry = d3.rollup(influenceRows, (v) => d3.sum(v, (d) => d.value), (d) => d.iso3);
const worldTotal = d3.sum(byCountry.values());
const ranked = [...byCountry].sort((a, b) => b[1] - a[1]);
const top20 = ranked.slice(0, 20).map(([iso3]) => iso3);
const stackRows = d3.rollups(influenceRows.filter((d) => top20.includes(d.iso3)), (v) => d3.sum(v, (d) => d.value), (d) => d.iso3, (d) => d.bank)
  .flatMap(([iso3, bs]) => bs.map(([bank, value]) => ({label: nameOf(iso3), key: bank, value})));
// Shares are the EIB's as a whole; with one arm on, only that arm's lending counts.
const oneArm = banksOn.euOn !== banksOn.globalOn ? banksOn.series.find((s) => s.bank === "EIB") : null;
const series = banksOn.perBank.map((s) => (s.bank === "EIB" && oneArm ? {key: "EIB", label: oneArm.label, color: oneArm.color} : {key: s.bank, label: s.label, color: s.color}));
const topBank = d3.rollup(influenceRows, (v) => d3.greatest(d3.rollups(v, (w) => d3.sum(w, (d) => d.value), (d) => d.bank), (d) => d[1])?.[0], (d) => d.iso3);
const tableRows = ranked.map(([iso3, value], i) => ({rank: i + 1, country: nameOf(iso3), iso3, influence: value, share: (100 * value) / worldTotal, largest_via: topBank.get(iso3)}));
```

${basisNote(basis, yearsBetween(range)) ? html`<p class="note-inline">${basisNote(basis, yearsBetween(range))}</p>` : ""}

```js
display(grapher({
  title: `Influence over MDB lending, ${years[0]}–${years.at(-1)}`,
  subtitle: `Each country’s vote share in a bank times what that bank lent in the year, summed over banks and years; ${BASES[basis].long}.`,
  filename: `influence-${viewMode}-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Top 20, by bank", render: () => resize((width) => stackedRank(stackRows, {series, labels: top20.map(nameOf), width, format: (v) => money(v, basis), toggle: false}))},
    {id: "map", label: "Map", render: () => resize((width) => choropleth(byCountry, {world, countries, basis, width, legendLabel: "Influence"}))},
    {id: "table", label: "Table", render: () => dataTable(tableRows, [
      {key: "rank", label: "#"},
      {key: "country", label: "Country", header: false},
      {key: "influence", label: "Influence", num: true, format: (v) => money(v, basis)},
      {key: "share", label: "Share of all lending", num: true, format: (v) => pct(v, v < 1 ? 2 : 1)},
      {key: "largest_via", label: "Mostly through"}
    ])}
  ],
  source: `${CREDIT.sharesAndLending}.`,
  notes: [
    bankNote(banks, set) || null,
    `The ${count(byCountry.size)} countries’ influence adds up to ${money(worldTotal, basis)}, ${pct((100 * worldTotal) / d3.sum(lent.values()), 1)} of the lending counted; the rest sits behind the votes of non-country shareholders (the EU and EIB at the EBRD)${sanctionText.length ? " and of sanctioned shareholders" : ""}, and in bank-years without published shares.`,
    viewMode === "loans" ? "All loans, including regional operations." : "Eligible view: only lending to countries eligible to borrow from each bank.",
    sanctionText.length ? `A shareholder its bank has sanctioned or suspended counts for no influence while the measure lasts, though it still holds its shares (${sanctionText.join("; ")}). Its weight is not passed on to the other shareholders.` : null
  ]
}));
```

## A country’s votes across the banks

```js
const shareholderIso = new Set(membership.filter((m) => m.member === 1 && m.weight_pct > 0).map((m) => m.iso3));
const whoEl = countryInput(countries.filter((c) => shareholderIso.has(c.iso3)), {label: "Country", value: "CHN", key: "who"});
const whoBanksEl = bankInput(banks, {label: "Banks in this chart", key: "vbanks", eibArms: false});
display(controlRow(whoEl, whoBanksEl));
```

```js
const who = Generators.input(whoEl);
const whoBanks = Generators.input(whoBanksEl);
```

```js
const whoOn = bankFilter(banks, whoBanks);
const mine = membership.filter((m) => m.iso3 === who.iso3 && m.member === 1 && m.weight_pct > 0 && m.year <= 2025 && whoOn.banks.has(m.bank));
const lineRows = mine.map((m) => ({x: m.year, key: m.bank, value: m.weight_pct}));
const lineSeries = whoOn.perBank.map((s) => ({key: s.bank, label: s.label, color: s.color})).filter((s) => lineRows.some((d) => d.key === s.key));
display(grapher({
  title: `${who.name}’s vote weight in each bank, 2002–2025`,
  subtitle: "Share of votes (or capital, where votes are not published) held by the country.",
  filename: `${who.iso3}-vote-weights`,
  rows: mine.map((m) => ({bank: m.bank, year: m.year, weight_pct: m.weight_pct, basis: m.weight_basis})),
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => lineRows.length ? lineChart(lineRows, {series: lineSeries, width, yFormat: (v) => `${v.toFixed(v < 10 ? 1 : 0)}%`}) : html`<p class="note-inline">${whoBanks.length ? "No shareholdings recorded in the banks shown." : "No bank is selected."}</p>`)},
    {id: "table", label: "Table (2025)", render: () => dataTable(mine.filter((m) => m.year === 2025).sort((a, b) => b.weight_pct - a.weight_pct), [
      {key: "bank", label: "Bank"},
      {key: "weight_pct", label: "Weight", num: true, format: (v) => `${v.toFixed(3)}%`},
      {key: "voting_power_pct", label: "Voting power", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(3)}%`)},
      {key: "capital_share_pct", label: "Capital", num: true, format: (v) => (v == null ? "–" : `${v.toFixed(3)}%`)}
    ])}
  ],
  source: `${CREDIT.shares}.`,
  notes: [bankNote(banks, whoBanks, {eibArms: false}) || null, html`<a href=${`./country?iso3=${who.iso3}`}>Lending received by ${who.name} →</a>`]
}));
```

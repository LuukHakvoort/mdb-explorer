---
title: Currencies
toc: false
---

```js
import {CREDIT} from "../components/site.js";
import {load, getBanks, bankFilter, bankNote} from "../components/data.js";
import {BASES, money, count, pct, basisNote} from "../components/format.js";
import {basisInput, bankInput, yearRangeInput, yearsBetween, controlRow, param, sync} from "../components/controls.js";
import {grapher, dataTable} from "../components/grapher.js";
import {connectedBars, shareBars, rankBars} from "../components/charts.js";
```

# Which currencies MDB lending is reported in

<p class="prose">The value and number of operations per year, by the currency each bank reports the amount in. Amounts are converted to US dollars at the IMF’s annual average exchange rate for the approval year before they are compared.</p>

```js
const [banks, rowsAll] = await Promise.all([getBanks(), load("currency_year")]);
```

```js
const measureEl = sync(Inputs.radio(["value", "count"], {label: "Measure", value: param("measure") === "count" ? "count" : "value", format: (k) => (k === "value" ? "Value" : "Number of operations")}), "measure", (v) => (v === "value" ? null : v));
const basisEl = basisInput();
const setEl = bankInput(banks);
const rangeEl = yearRangeInput();
const showEl = sync(Inputs.radio(["amount", "share"], {label: "Show", value: param("show") === "share" ? "share" : "amount", format: (k) => (k === "amount" ? "Totals" : "Shares (%)")}), "show", (v) => (v === "amount" ? null : v));
display(controlRow(measureEl, basisEl, rangeEl, showEl, setEl));
```

```js
const measure = Generators.input(measureEl);
const basis = Generators.input(basisEl);
const set = Generators.input(setEl);
const range = Generators.input(rangeEl);
const show = Generators.input(showEl);
```

```js
const banksOn = bankFilter(banks, set);
const bankList = banksOn.series;
```

```js
// Seven named groups, validated in this order with the dataviz palette script
// (lightness, chroma, CVD and normal-vision separation of neighbours), then
// Other and Not reported in neutral greys. The two CFA francs share a colour:
// both are pegged to the euro at the same rate.
const PALETTE = {USD: "#2f6db5", EUR: "#e3a31c", CFA: "#6d3e91", XDR: "#d36ba6", CNY: "#c91d2b", INR: "#38aaba", ZAR: "#4f9a3a"};
const NAMES = {USD: "US dollar", EUR: "Euro", CFA: "CFA franc (XOF, XAF)", XDR: "SDR", CNY: "Chinese renminbi", INR: "Indian rupee", ZAR: "South African rand", other: "Other currencies", "not reported": "Not reported"};
const GROUP = {XOF: "CFA", XAF: "CFA"};
const CURRENCY_NAMES = {USD: "US dollar", EUR: "euro", XOF: "West African CFA franc", XAF: "Central African CFA franc", XDR: "SDR", CNY: "Chinese renminbi", INR: "Indian rupee", ZAR: "South African rand", CHF: "Swiss franc", KZT: "Kazakh tenge", THB: "Thai baht", PHP: "Philippine peso", UZS: "Uzbek sum", GEL: "Georgian lari", IDR: "Indonesian rupiah", LKR: "Sri Lankan rupee", AZN: "Azerbaijani manat", MNT: "Mongolian tögrög", KGS: "Kyrgyz som"};
const colorOf = (key) => PALETTE[key] ?? (key === "not reported" ? "#cfcfcf" : "#8c8c8c");
const valueOf = (d) => (measure === "count" ? d.n_operations : d[basis] ?? 0);
const years = yearsBetween(range).filter((y) => measure === "count" || y <= BASES[basis].lastYear);
const yearSet = new Set(years);
const chosen = rowsAll.filter((d) => banksOn.has(d) && yearSet.has(d.year));
const keyOf = (c) => (c === "not reported" ? "not reported" : PALETTE[GROUP[c] ?? c] ? GROUP[c] ?? c : "other");
const series = [...Object.keys(PALETTE), "other", "not reported"].map((key) => ({key, label: NAMES[key], color: colorOf(key)}));
const rows = chosen.map((d) => ({year: d.year, key: keyOf(d.currency), value: valueOf(d)}));
const used = series.filter((s) => rows.some((d) => d.key === s.key && d.value > 0));
const fmt = measure === "count" ? (v) => count(v) : (v) => money(v, basis);
const byCurrency = d3.rollups(chosen, (v) => ({value: d3.sum(v, valueOf), n: d3.sum(v, (d) => d.n_operations), original: d3.sum(v, (d) => d.amount_original ?? 0), banks: [...new Set(v.map((d) => banksOn.key(d)))].join(", ")}), (d) => d.currency)
  .map(([currency, s]) => ({currency, ...s})).sort((a, b) => b.value - a.value);
const grand = d3.sum(byCurrency, (d) => d.value);
const tableRows = years.map((y) => Object.fromEntries([["year", y], ...used.map((s) => [s.label, d3.sum(rows.filter((d) => d.year === y && d.key === s.key), (d) => d.value)])]));
const notPriced = d3.sum(chosen, (d) => d.n_not_priced ?? 0);
// The currencies folded into "Other currencies" in this selection, with the banks that report them.
const otherCurrencies = d3.rollups(chosen.filter((d) => keyOf(d.currency) === "other" && valueOf(d) > 0), (v) => [...new Set(v.map((d) => d.currency))].sort().map((code) => CURRENCY_NAMES[code] ?? code).join(", "), (d) => banksOn.key(d))
  .sort((a, b) => d3.ascending(a[0], b[0]))
  .map(([bank, names]) => `${bank}, ${names}`);
```

${measure === "value" && basisNote(basis, yearsBetween(range)) ? html`<p class="note-inline">${basisNote(basis, yearsBetween(range))}</p>` : ""}

```js
const footnotes = [
  bankNote(banks, set) || null,
  "This is the currency each bank’s source reports the amount in, which is not always the loan’s own currency: most banks publish only US-dollar figures. Banks known only from their annual reports appear in the unit of those reports (see below the chart).",
  measure === "count" ? "Totals from annual reports are not operations, so banks known only from their reports do not appear in this count." : null,
  otherCurrencies.length ? `Other currencies here: ${otherCurrencies.join("; ")}.` : null,
  notPriced ? `${count(notPriced)} operations in this selection have an amount that could not be converted (an unknown or suspect currency code); they are counted but carry no value.` : null
];
display(grapher({
  title: `MDB lending by reported currency, ${years[0]}–${years.at(-1)}`,
  subtitle: `${measure === "count" ? "Number of operations" : `Value, ${BASES[basis].long}`}${show === "share" ? ", as a share of each year" : ""}.`,
  filename: `currencies-${measure}-${basis}`,
  rows: tableRows,
  tabs: [
    {id: "chart", label: "Per year", render: () => resize((width) => used.length ? connectedBars(rows, {series: used, basis, width, years, percent: show === "share", format: fmt, tickFormat: measure === "count" ? (v) => count(v) : undefined}) : html`<p class="note-inline">No operations match.</p>`)},
    {id: "overall", label: "Overall", render: () => resize((width) => rankBars(byCurrency.map((d) => ({label: d.currency === "not reported" ? "Not reported" : `${d.currency}${CURRENCY_NAMES[d.currency] ? ` (${CURRENCY_NAMES[d.currency]})` : ""}`, value: d.value, color: colorOf(keyOf(d.currency)), note: `${pct((100 * d.value) / grand, 1)} of the total; ${count(d.n)} operations; ${d.banks}`})), {width, format: (v) => `${fmt(v)} (${pct((100 * v) / grand, v / grand < 0.01 ? 2 : 1)})`}))},
    {id: "bank", label: "By bank", render: () => resize((width) => shareBars(chosen.map((d) => ({group: banksOn.key(d), key: keyOf(d.currency), value: valueOf(d)})), {series: used, groups: bankList.map((s) => s.key), keepEmpty: true, emptyText: "no operations in these years", width, format: fmt}))},
    {id: "table", label: "Table", render: () => dataTable(byCurrency, [
      {key: "currency", label: "Currency"},
      {key: "value", label: measure === "count" ? "Operations" : BASES[basis].label, num: true, format: fmt},
      {key: "value", label: "Share", num: true, format: (v) => pct((100 * v) / grand, 2)},
      {key: "n", label: "Operations", num: true, format: count},
      {key: "original", label: "Amount in the currency itself", num: true, format: (v, row) => (row.currency === "not reported" || !v ? "–" : `${d3.format(",.0f")(v / 1e6)}m ${row.currency}`)},
      {key: "banks", label: "Banks"}
    ], {caption: "All years selected, by currency"})}
  ],
  source: `${CREDIT.lending}; exchange rates: IMF exchange rate statistics, annual averages.`,
  notes: footnotes
}));
```

## Reading the currencies

- **Reported, not lent.** The currency is the one in which a bank’s source reports the amount. Most banks publish only US-dollar figures, even for loans in euros or local currency. IDB Invest’s file, for one, names a local currency for about 250 loans but gives their amounts in dollars, so they count as dollars here. The EBRD, the EIB, the CEB and the NIB publish euros, and the ADB, the AIIB and the NDB report some operations in other currencies, local ones included.
- **Banks known from their annual reports** appear in the unit their reports use, so each shows a single currency. BOAD reports in West African CFA francs (XOF) and BDEAC in Central African CFA francs (XAF), both pegged to the euro at 655.957 francs. EBID and ETDB report in their unit of account, which equals one SDR: the IMF’s Special Drawing Right, a basket of the US dollar, euro, renminbi, yen and pound sterling. BSTDB reported in US dollars in 2002, in SDR from 2003 to 2009 and in euros since 2010. These amounts are converted to US dollars like any other.
- **Approvals not listed individually**, which CAF, the CDB, BADEA and FONPLATA report beyond their lists of operations, are in US dollars, the unit of those reports.

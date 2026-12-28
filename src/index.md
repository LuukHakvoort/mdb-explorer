---
title: The State of MDB Financing in the 21st Century
toc: false
sidebar: false
---

```js
import {getMeta, getThesis, getBanks, getCountries, getWorld, getWorldLow, load, bankNote, bankFilter, inSet} from "./components/data.js";
import {bankInput, controlRow} from "./components/controls.js";
import {money, count, pct, dateLong} from "./components/format.js";
import {grapher, dataTable} from "./components/grapher.js";
import {rankBars, lineChart, sparkline, thresholds, worldFeatures} from "./components/charts.js";
import {globe} from "./components/globe.js";
import {reveal, countUp} from "./components/motion.js";
import {THESIS, SITE, COVERAGE, CREDIT, CONTACT, NAV} from "./components/site.js";
import {citePanel} from "./components/cite.js";
import {intro} from "./components/intro.js";
import {siteMenu} from "./components/menu.js";
import {logoUrls} from "./components/logos.js";
import {findingsLegend, bankEffects, selectionVsAmount, betweenWithin, westernShare} from "./components/findings.js";
```

```js
// The small files first, so the introduction shows at once.
const meta = await getMeta();
const banks = await getBanks();
// The wheel shows only the banks with a logo to show, in both editions: a bank
// whose logo is not cleared, or of which the site keeps no logo, is left off.
const logos = await logoUrls({omit: meta.build?.logos_withheld ?? []});
const pdf = FileAttachment("./assets/thesis.pdf");
const pdfUrl = await pdf.url();
const coverUrl = await FileAttachment("./assets/thesis-cover.jpg").url();
const pdfSize = `${(pdf.size / 1e6).toFixed(1)} MB`;
const pdfName = THESIS.pdfFile;
const heroActions = html`<div class="actions">
  <a class="button button-primary" href="./explorer/">Explore the data →</a>
  <a class="button button-secondary" href=${pdfUrl}>Read the thesis</a>
</div>`;
```

```js
// The introduction, and the menu that leads past it (this page has no sidebar).
display(intro({meta, banks, logos, pdfUrl, siteName: SITE.name, invalidation}));
siteMenu({nav: NAV, pdfUrl, invalidation});
```

```js
const thesis = await getThesis();
const stats = await load("bank_stats");
```

<section class="hero" id="start" aria-labelledby="hero-title">
<div class="hero-grid">
<div class="hero-text">
<p class="kicker">Open data · 2002–2026</p>
<h1 id="hero-title">${SITE.name}</h1>
<p class="byline">${THESIS.authorShort}</p>
<p class="hero-lede">${meta.headline.n_banks} multilateral development banks, ${count(meta.headline.n_operations)} approved operations since 2002, and for ${banks.filter((b) => inSet(b, "mdb") && b.has_eligibility !== false).length} of them the countries eligible to borrow from each.</p>
${heroActions}
</div>
<figure class="hero-globe">
<div class="globe-slot">${heroGlobe}</div>
<figcaption>${heroCaption}</figcaption>
</figure>
</div>
</section>

```js
const [countries, world, worldLow, dyad] = await Promise.all([getCountries(), getWorld(), getWorldLow(), load("dyad")]);
```

```js
// The globe page's shading for its default view (the multilateral development
// banks, constant 2025 US$), so that a click on the hero globe lands on the
// same picture.
const HERO_YEAR = 2025;
const mdbBanks = new Set(banks.filter((b) => inSet(b, "mdb")).map((b) => b.bank));
const countryYear = d3.rollup(
  dyad.filter((d) => d.n_operations != null && mdbBanks.has(d.bank)),
  (v) => d3.sum(v, (d) => d.usd_2025 ?? 0),
  (d) => d.iso3,
  (d) => d.year
);
const positive = [];
for (const years of countryYear.values()) for (const v of years.values()) if (v > 0) positive.push(v);
const cuts = thresholds(positive);
const ramp = d3.quantize(d3.interpolateRgb("#d6e6f4", "#08306b"), cuts.length + 1);
const shade = d3.scaleThreshold(cuts, ramp);
const names = new Map(countries.map((c) => [c.iso3, c.name]));
function heroFill(iso3) {
  const v = countryYear.get(iso3)?.get(HERO_YEAR);
  if (v == null) return "#e9ecef";
  return v > 0 ? shade(v) : "#cfd6dd";
}
function heroLabel(iso3, fallback) {
  const v = countryYear.get(iso3)?.get(HERO_YEAR);
  const name = names.get(iso3) ?? fallback ?? iso3;
  if (v == null) return `${name}: not in any bank’s data in ${HERO_YEAR}`;
  return v > 0 ? `${name}, ${HERO_YEAR}: ${money(v)}` : `${name}: no lending in ${HERO_YEAR}`;
}

// The globe follows the width of its column; each new width gets a new globe.
let heroInstance = null;
const heroGlobe = resize((w) => {
  heroInstance?.destroy();
  heroInstance = globe({
    world,
    worldLow,
    countries,
    width: Math.floor(w),
    fill: heroFill,
    label: heroLabel,
    onSelect: (iso3) => iso3 && location.assign(`./explorer/globe?iso3=${iso3}&year=${HERO_YEAR}`),
    autoRotate: 5,
    controls: false,
    ariaLabel: `A slowly turning globe, each country shaded by the lending the multilateral development banks approved for it in ${HERO_YEAR}. The link “open the globe” below leads to the interactive version.`
  });
  return heroInstance.node;
});
invalidation.then(() => heroInstance?.destroy());

const cutLabel = (v) => money(v).replace(/\.0+(?=[a-z])/, "");
const heroCaption = html`<span class="hero-caption"><span class="hero-legend" role="img" aria-label=${`Colour key: lighter is less and darker is more, from under ${cutLabel(cuts[0])} to ${cutLabel(cuts.at(-1))} or more; grey is no lending.`}>
  <span aria-hidden="true">&lt; ${cutLabel(cuts[0])}</span>
  <span class="ramp" aria-hidden="true">${ramp.map((c) => html`<span style=${`background:${c}`}></span>`)}</span>
  <span aria-hidden="true">≥ ${cutLabel(cuts.at(-1))}</span>
  <span class="none" aria-hidden="true"></span><span aria-hidden="true">none</span>
</span>
<span class="hero-caption-text">Approved lending in ${HERO_YEAR}. Click a country to explore it, or <a href="./explorer/globe">open the globe</a>.</span></span>`;
```

```js
const thesisCard = display(html`<section class="thesis-card" aria-labelledby="thesis-card-title">
  <a class="thesis-cover" href=${pdfUrl} tabindex="-1" aria-hidden="true">
    <img src=${coverUrl} alt="" width="172" height="243" decoding="async">
  </a>
  <div class="thesis-text">
    <p class="eyebrow">${THESIS.type} · ${THESIS.institution} · ${THESIS.year}</p>
    <h2 id="thesis-card-title">${THESIS.title}</h2>
    <p class="thesis-question">${THESIS.question}</p>
    <p>The thesis maps the lending of fourteen multilateral development banks (MDBs) from 2002 to 2025 onto the countries eligible to borrow from each. This website is its companion: the same data, kept up to date, extended to more banks and other multilateral lenders, and open to explore and download.</p>
    <div class="actions">
      <a class="button button-plain" href=${pdfUrl}>Read the thesis (PDF)</a>
      <a class="button button-ghost" href=${pdfUrl} download=${pdfName}>⤓ Download (${pdfSize})</a>
      <a class="button button-ghost" href="#cite">Cite</a>
    </div>
  </div>
</section>`);
reveal([thesisCard], {invalidation});
```

```js
// Headline numbers as stat tiles: the thesis's frozen figures and today's data
// in separate groups, so the two vintages are never read as one.
const thesisYears = Object.entries(thesis.usd_2025_by_year).map(([year, value]) => ({x: +year, y: value}));
const firstPoint = thesisYears[0];
const lastPoint = thesisYears.at(-1);
const peakPoint = d3.greatest(thesisYears, (d) => d.y);
const latestApproval = d3.max(Object.values(meta.vintage), (v) => v.latest_approval_date);
const counters = [];
function tile({label, to, final, format, note, hero = false, extra = ""}) {
  const shown = html`<span class="tile-count" aria-hidden="true">${final}</span>`;
  counters.push([shown, {to, format, final}]);
  return html`<div class=${hero ? "tile tile-hero" : "tile"}>
    <p class="tile-label">${label}</p>
    <p class="tile-value"><span class="sr-only">${final}</span>${shown}</p>
    ${note ? html`<p class="tile-note">${note}</p>` : ""}
    ${extra}
  </div>`;
}
const trend = html`<div class="tile-trend">
  ${sparkline(thesisYears, {
    format: (v) => money(v),
    label: `Annual totals in the thesis panel: ${money(firstPoint.y)} in ${firstPoint.x}, a peak of ${money(peakPoint.y)} in ${peakPoint.x}, and ${money(lastPoint.y)} in ${lastPoint.x}. The table under these figures lists every year.`
  })}
  <p class="tile-axis" aria-hidden="true"><span>${firstPoint.x}</span><span>${lastPoint.x}</span></p>
</div>`;
const numbers = display(html`<section class="numbers-section" aria-labelledby="numbers-title">
  <h2 id="numbers-title">The data in numbers</h2>
  <div class="numbers">
    <div class="tile-group">
      <h3>In the thesis, ${thesis.years[0]}–${thesis.years[1]}</h3>
      <div class="tiles tiles-thesis">
        ${tile({
          label: "Approved to eligible countries",
          to: thesis.total.usd_2025,
          final: money(thesis.total.usd_2025, "usd_2025", {digits: 1}),
          format: (v) => `$${(v / 1e12).toFixed(1)}tn`,
          note: `by the 14 thesis banks, in constant 2025 US$ (at purchasing power parity: ${(thesis.total.ppp_2025 / 1e12).toFixed(1)} trillion international dollars)`,
          hero: true,
          extra: trend
        })}
        ${tile({
          label: "Observations",
          to: thesis.thesis_tables.table1_observations["All banks"],
          final: count(thesis.thesis_tables.table1_observations["All banks"]),
          format: (v) => count(Math.round(v)),
          note: "bank × country × year rows in the thesis panel"
        })}
      </div>
    </div>
    <div class="tile-group">
      <h3>In today’s data</h3>
      <div class="tiles">
        ${tile({
          label: "Approved operations",
          to: meta.headline.n_operations,
          final: count(meta.headline.n_operations),
          format: (v) => count(Math.round(v)),
          note: `from ${meta.headline.n_banks} development banks, 2002–2026; latest approval ${dateLong(latestApproval)}`
        })}
        ${tile({
          label: "Countries and territories",
          to: meta.headline.n_countries,
          final: count(meta.headline.n_countries),
          format: (v) => count(Math.round(v)),
          note: "with at least one approved operation since 2002"
        })}
      </div>
    </div>
  </div>
  <p class="note-inline numbers-note">The thesis figures are frozen as published (Tables 1–2, p. 22). Today’s data are refreshed from the banks’ own portals: of the ${count(meta.counts.collected)} records collected for 2002–2026, the site shows the ${count(meta.headline.n_operations)} approved operations of the multilateral development banks, ${count(meta.headline.n_operations_country)} of them with a single recipient country, and the approvals that some banks give only as totals in their annual reports. <a href="./data/methodology">What changed since the thesis, and why</a>.</p>
  <details class="numbers-table">
    <summary>Annual totals in the thesis panel, ${firstPoint.x}–${lastPoint.x}</summary>
    ${dataTable(thesisYears.map((d) => ({year: d.x, usd_2025: d.y})), [
      {key: "year", label: "Year"},
      {key: "usd_2025", label: "Approved to eligible countries, constant 2025 US$", num: true, format: (v) => money(v)}
    ])}
  </details>
</section>`);
for (const [el, options] of counters) countUp(el, {...options, invalidation});
reveal([numbers], {invalidation});
```

<div class="note" label="Not every MDB">${COVERAGE.text} <a href="./data/methodology#banks-not-covered">Why these two are missing</a>.</div>

## Main findings

```js
// The thesis's own estimates behind the four findings (not the live data).
const findings = await FileAttachment("./data/thesis_findings.json").json();
const bankNames = Object.fromEntries(banks.map((b) => [b.bank, b.name]));
```

<div class="findings-intro"><p>Each chart shows the thesis's estimates of how a recipient's distance from a bank's shareholders in UN General Assembly votes goes with the lending it gets. Hover over a mark for its numbers.</p>${findingsLegend()}</div>

<ol class="findings home-reveal">
<li class="finding"><span class="finding-no" aria-hidden="true">01</span><h3>No single MDB model</h3><p>The effect of geopolitical proximity on lending differs from bank to bank. It does not line up with ownership type: the World Bank is not a template for the others.</p>${resize((width) => bankEffects(findings, {width, names: bankNames}))}</li>
<li class="finding"><span class="finding-no" aria-hidden="true">02</span><h3>Selection, not size</h3><p>A Bayesian hurdle re-estimation shows that alignment matters more for <em>whether</em> a country gets a loan than for <em>how much</em> it gets.</p>${resize((width) => selectionVsAmount(findings, {width, names: bankNames}))}</li>
<li class="finding"><span class="finding-no" aria-hidden="true">03</span><h3>Structural favouritism</h3><p>For the EIB, IDA and EBRD, differences <em>between</em> countries outweigh changes <em>within</em> a country over time: favour is persistent rather than responsive. The AfDB and CAF show the reverse.</p>${resize((width) => betweenWithin(findings, {width, names: bankNames}))}</li>
<li class="finding"><span class="finding-no" aria-hidden="true">04</span><h3>Western shareholders, not all shareholders</h3><p>Persistent proximity to the US, Japan, Germany and the G10 goes with more lending. The pattern does not extend consistently to MDBs led by emerging and developing economies.</p>${resize((width) => westernShare(findings, {width, names: bankNames}))}</li>
</ol>

<h2 id="explore">Explore the data</h2>

```js
// Card previews: decorative (the card's text says where it leads), one hue.
function previewGlobe(size = 136) {
  const projection = d3.geoOrthographic().rotate([-78, -12]).fitExtent([[3, 3], [size - 3, size - 3]], {type: "Sphere"});
  const path = d3.geoPath(projection);
  const features = worldFeatures(worldLow, countries).filter((f) => f.properties.name !== "Antarctica");
  return svg`<svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
    <path d=${path({type: "Sphere"})} fill="#eef4f9" stroke="#9fb1c2"></path>
    ${features.map((f) => svg`<path d=${path(f)} fill=${heroFill(f.properties.iso3)} stroke="#fff" stroke-width="0.4"></path>`)}
  </svg>`;
}
function previewColumns(points, caption, {width = 240, height = 110} = {}) {
  const x = d3.scaleBand(points.map((d) => d.x), [4, width - 4]).paddingInner(0.25);
  const y = d3.scaleLinear([0, d3.max(points, (d) => d.y) || 1], [height - 22, 6]);
  return svg`<svg width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
    ${points.map((d) => svg`<rect x=${x(d.x)} y=${y(d.y)} width=${x.bandwidth()} height=${Math.max(0, y(0) - y(d.y))} rx="1.5" fill="#12355b"></rect>`)}
    <line x1="4" x2=${width - 4} y1=${y(0)} y2=${y(0)} stroke="#c2c2c2"></line>
    <text x="4" y=${height - 6} class="preview-label">${caption}</text>
  </svg>`;
}
function previewBars(rows, caption, {width = 240, height = 110} = {}) {
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.value) || 1], [0, width - 56]);
  return svg`<svg width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
    ${rows.map((d, i) => svg`<text x="0" y=${i * 17 + 12} class="preview-label">${d.label}</text>
      <rect x="52" y=${i * 17 + 3} width=${Math.max(2, x(d.value))} height="10" rx="2" fill="#12355b"></rect>`)}
    <text x="0" y=${height - 6} class="preview-label">${caption}</text>
  </svg>`;
}
const indiaYears = d3.range(2002, 2026).map((year) => ({x: year, y: countryYear.get("IND")?.get(year) ?? 0}));
const bankTotals = d3.rollups(dyad.filter((d) => d.year <= 2025), (v) => d3.sum(v, (d) => d.usd_2025 ?? 0), (d) => d.bank)
  .map(([label, value]) => ({label, value}))
  .sort((a, b) => b.value - a.value)
  .slice(0, 5);
const features = display(html`<div class="feature-cards">
  <a class="feature-card" href="./explorer/globe">
    <span class="feature-preview" aria-hidden="true">${previewGlobe()}</span>
    <span class="feature-body"><strong>Globe</strong><span>Spin the globe, pick a year and a country: totals, sectors and lenders at a glance.</span></span>
  </a>
  <a class="feature-card" href="./explorer/country?iso3=IND">
    <span class="feature-preview" aria-hidden="true">${previewColumns(indiaYears, "India, 2002–2025")}</span>
    <span class="feature-body"><strong>Country profile</strong><span>Everything about one country: who lends, how much, for what, and from which banks it may borrow.</span></span>
  </a>
  <a class="feature-card" href="./explorer/finance">
    <span class="feature-preview" aria-hidden="true">${previewBars(bankTotals, "Largest lenders, 2002–2025")}</span>
    <span class="feature-body"><strong>Sources of finance</strong><span>Lending received by country and bank over time, with a world map.</span></span>
  </a>
</div>`);
reveal([features], {invalidation});
```

<div class="cards cards-compact home-reveal">
  <a class="card-link" href="./explorer/eligibility"><strong>Eligibility &amp; membership</strong><span>Which banks a country could borrow from, year by year, and why.</span></a>
  <a class="card-link" href="./explorer/sectors"><strong>Sectors</strong><span>OECD DAC sectors per year, by bank, region and country.</span></a>
  <a class="card-link" href="./explorer/currencies"><strong>Currencies</strong><span>Lending by the currency the banks report it in.</span></a>
  <a class="card-link" href="./explorer/eib"><strong>EIB and EIB Global</strong><span>The EU’s bank inside and outside the Union.</span></a>
  <a class="card-link" href="./explorer/shareholders"><strong>Shareholders &amp; influence</strong><span>Vote and capital shares per bank, and an influence ranking weighted by lending.</span></a>
  <a class="card-link" href="./explorer/statistics"><strong>Bank statistics</strong><span>Vote concentration (Gini), borrower voice, G7 and EMDE shares and more.</span></a>
</div>

```js
// Fade the static blocks in as they scroll into view (never with reduced motion).
reveal(document.querySelectorAll("#observablehq-main .home-reveal"), {invalidation});
```

## From the thesis

<p class="prose">Two views of the data as the thesis used them: the sample bank by bank (Tables 1 and 2), and where each bank’s shareholders stand at the UN General Assembly. Switch banks on or off to compare a few of them.</p>

```js
// The thesis tables are per bank, so the EIB is one chip here.
const thesisBanksEl = bankInput(banks, {thesisOnly: true, key: "tbanks", eibArms: false});
display(controlRow(thesisBanksEl));
```

```js
const thesisBanks = Generators.input(thesisBanksEl);
```

```js
const thesisShown = bankFilter(banks, thesisBanks).banks;
const thesisNote = bankNote(banks, thesisBanks, {of: banks.filter((b) => b.thesis_sample), eibArms: false});
const t1 = thesis.thesis_tables.table1_observations;
const t2 = thesis.thesis_tables.table2_usd_2025_millions;
const thesisRows = Object.entries(thesis.banks).map(([bank, v]) => ({
  bank,
  color: banks.find((b) => b.bank === bank)?.color,
  n_obs: v.n_obs,
  n_obs_table: t1[bank],
  incidence: (100 * v.n_lending) / v.n_obs,
  usd_2025: v.usd_2025,
  ppp_2025: v.ppp_2025
})).filter((r) => thesisShown.has(r.bank)).sort((a, b) => b.usd_2025 - a.usd_2025);
```

```js
display(grapher({
  title: "Lending by MDB in the thesis panel, 2002–2025",
  subtitle: "Approved lending to eligible countries, constant 2025 US$ (thesis Table 2), and the share of eligible country-years with any lending (Table 1).",
  filename: "thesis-table-1-2",
  level: 3,
  rows: thesisRows.map(({color, ...r}) => r),
  tabs: [
    {id: "chart", label: "Chart", render: () => resize((width) => thesisRows.length ? rankBars(thesisRows.map((r) => ({label: r.bank, value: r.usd_2025, color: r.color})), {width, format: (v) => money(v)}) : html`<p class="note-inline">No bank is selected.</p>`)},
    {id: "table", label: "Table", render: () => dataTable(thesisRows, [
      {key: "bank", label: "Bank"},
      {key: "n_obs", label: "Observations", num: true, format: count},
      {key: "incidence", label: "Lending incidence", num: true, format: (v) => pct(v)},
      {key: "usd_2025", label: "Constant 2025 US$", num: true, format: (v) => money(v)},
      {key: "ppp_2025", label: "PPP int-$", num: true, format: (v) => money(v, "ppp_2025")}
    ])}
  ],
  source: html`${CREDIT.by}, the thesis panel (<code>mdb_panel.csv</code>, commit ${thesis.source_commit}), which reproduces Table 2 to the dollar.`,
  notes: [thesisNote || null, thesis.reconciliation?.[0] ? `Observations: ${thesis.reconciliation[0].item}. ${thesis.reconciliation[0].explanation}` : null]
}));
```

```js
const ipBanks = banks.filter((b) => b.thesis_sample && thesisShown.has(b.bank) && stats.some((s) => s.bank === b.bank && s.unga_coalition_ip != null));
display(grapher({
  title: "Where each bank’s shareholders stand at the UN General Assembly",
  subtitle: "Shareholder-weighted UNGA ideal point per bank and year (higher = closer to the United States’ voting record). The thesis measures each recipient’s distance to this point (cf. Figure 3).",
  filename: "unga-bank-ideal-points",
  level: 3,
  rows: stats.filter((s) => s.unga_coalition_ip != null && ipBanks.some((b) => b.bank === s.bank)).map((s) => ({bank: s.bank, year: s.year, unga_coalition_ip: s.unga_coalition_ip, unga_hegemon_ip: s.unga_hegemon_ip})),
  tabs: [{id: "chart", label: "Chart", render: () => resize((width) => ipBanks.length ? lineChart(
    stats.filter((s) => s.unga_coalition_ip != null && ipBanks.some((b) => b.bank === s.bank)).map((s) => ({x: s.year, key: s.bank, value: s.unga_coalition_ip})),
    {series: ipBanks.map((b) => ({key: b.bank, label: b.bank, color: b.color})), width, yFormat: (v) => v.toFixed(2), dots: false}
  ) : html`<p class="note-inline">No bank with this measure is selected.</p>`)}],
  source: html`${CREDIT.by}, weighting Erik Voeten’s <a href="https://doi.org/10.7910/DVN/LEJUQZ">United Nations General Assembly Ideal Points</a> (Harvard Dataverse; Bailey, Strezhnev and Voeten 2017) by voting shares from the banks’ annual reports.`,
  notes: [thesisNote || null, "The weighted point is the coalition model of the thesis; the hegemon model uses the largest shareholder’s point instead (in the CSV)."]
}));
```

<h2 id="read">Read the thesis</h2>

```js
display(html`<div class="actions" style="display:flex;gap:.75rem;flex-wrap:wrap;margin:.5rem 0 1rem">
  <a class="button button-plain" href=${pdfUrl} download=${pdfName}>⤓ Download the PDF (${pdfSize})</a>
  <a class="button button-plain" href=${pdfUrl} target="_blank" rel="noopener">Open in a new tab</a>
</div>`);
display(html`<iframe src=${pdfUrl} title=${`${THESIS.title} (PDF)`} style="width:100%;height:85vh;border:1px solid var(--rule);border-radius:8px" loading="lazy"></iframe>`);
```

<h3 id="cite">How to cite</h3>

```js
display(await citePanel({lead: "thesis"}));
```

## Open data and code

- **Explorer and downloads:** every chart on this site has a table view and a CSV download; the full loan-level and country-year-bank files are on the [Downloads](./data/downloads) page. My own work in them is licensed under CC BY 4.0; the banks’ records keep their publishers’ terms (see [Sources & licences](./data/sources)).
- **Collection code,** written by ${THESIS.authorShort} for the thesis: the scrapers for every bank are at [LuukHakvoort/mdbs_scraper_corrected-public](https://github.com/LuukHakvoort/mdbs_scraper_corrected-public); eligibility, membership and shareholder data at [LuukHakvoort/mdb_eligibility-public](https://github.com/LuukHakvoort/mdb_eligibility-public).
- **This site:** [LuukHakvoort/mdb-explorer](https://github.com/LuukHakvoort/mdb-explorer). It sets no cookies, runs no analytics and loads nothing from third parties ([privacy notice](./about/privacy)).

<h2 id="contact">Support my research</h2>

I built this website alongside my thesis and maintain it myself. I would be glad to hear from you if you

- use the data or the thesis in your own research, teaching or reporting;
- find an error, or know of lending data that should be added;
- would like to collaborate, or to support further work on the thesis and this site.

```js
display(html`<p>Please write to me at <a href=${CONTACT.href}>${CONTACT.email}</a>, or get in touch on <a href=${CONTACT.linkedin}>LinkedIn</a> or <a href=${CONTACT.github}>GitHub</a>.</p>
<div class="actions" style="display:flex;gap:.75rem;flex-wrap:wrap;margin:.5rem 0 1rem">
  <a class="button button-plain" href=${CONTACT.href}>✉ Email ${THESIS.authorShort}</a>
  <a class="button button-plain" href=${CONTACT.linkedin}>LinkedIn profile ↗</a>
  <a class="button button-plain" href=${CONTACT.github}>GitHub profile ↗</a>
</div>`);
```

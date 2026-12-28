---
title: Downloads
toc: false
---

```js
import {load, getBanks, getCountries, getMeta, inEligibleView, bankFilter, bankNote, lenders, withheldNote, EIB_EU, EIB_GLOBAL} from "../components/data.js";
import {TABLE_BY_NAME, TABLES, toCsv, bankYear} from "../components/codebook.js";
import {CONTACT, COVERAGE, CREDIT, LICENCE, REPOS, THESIS} from "../components/site.js";
import {citePanel} from "../components/cite.js";
import {count, dateLong} from "../components/format.js";
import {yearRangeInput, yearsBetween, bankInput, countryInput, controlRow, param, sync} from "../components/controls.js";
import {download, dataTable} from "../components/grapher.js";
```

# Download the thesis and the data

<p class="prose">The thesis and all the data on this site can be downloaded free of charge. For the data, build your own selection below, or take the complete files with their codebook, checksums and machine-readable description. My own work in them is licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>; the banks’ records keep their publishers’ terms (see <a href="#licence-citation-and-provenance">Licence</a> below). Please cite them as ${CREDIT.by}; the full reference is under <a href="#how-to-cite">How to cite</a>.</p>

<div class="note" label="Not every MDB">${COVERAGE.text} <a href="./methodology#banks-not-covered">Why these two are missing</a>.</div>

```js
const [banks, countries, meta] = await Promise.all([getBanks(), getCountries(), getMeta()]);
```

## The thesis

```js
const thesisPdf = FileAttachment("../assets/thesis.pdf");
const thesisUrl = await thesisPdf.url();
const coverUrl = await FileAttachment("../assets/thesis-cover.jpg").url();
const thesisSize = `${(thesisPdf.size / 1e6).toFixed(1)} MB`;
// The permanent copy and its checksum exist only in the built site (npm run build).
const sums = await fetch(new URL("../downloads/SHA256SUMS", location.href)).then((r) => (r.ok ? r.text() : "")).catch(() => "");
const thesisHash = sums.split("\n").find((line) => line.endsWith(`  ${THESIS.pdfFile}`))?.split(" ")[0] ?? null;
const permanent = new URL(`../${THESIS.pdfPath}`, location.href).href;
display(html`<section class="thesis-card thesis-download" aria-labelledby="thesis-download-title">
  <a class="thesis-cover" href=${thesisUrl} tabindex="-1" aria-hidden="true">
    <img src=${coverUrl} alt="" width="172" height="243" decoding="async">
  </a>
  <div class="thesis-text">
    <p class="eyebrow">${THESIS.type} · ${THESIS.institution} · ${THESIS.year}</p>
    <h3 id="thesis-download-title">${THESIS.title}</h3>
    <p class="thesis-question">${THESIS.question}</p>
    <p>By ${THESIS.author}. PDF, ${THESIS.pages} pages, ${thesisSize}. ${THESIS.edition}</p>
    <div class="actions">
      <a class="button button-plain" href=${thesisUrl} download=${THESIS.pdfFile}>⤓ Download the thesis (PDF, ${thesisSize})</a>
      <a class="button button-ghost" href=${thesisUrl} target="_blank" rel="noopener">Read it in your browser</a>
      <a class="button button-ghost" href="#how-to-cite">Cite</a>
    </div>
    ${thesisHash ? html`<p class="note-inline">Permanent address: <a href=${permanent}>${permanent}</a><br>SHA-256 <code class="hash">${thesisHash}</code>; it is also in <a href=${new URL("../downloads/SHA256SUMS", location.href).href}>SHA256SUMS</a> with the data files.<br>The cover and title page were appended to the submitted file as an update, so the first ${THESIS.submitted.bytes.toLocaleString("en-GB")} bytes of this PDF are that file, unchanged: SHA-256 <code class="hash">${THESIS.submitted.sha256}</code>.</p>` : html`<p class="note-inline">The permanent address and checksum are added when the site is built (<code>npm run build</code>).</p>`}
  </div>
</section>`);
```

## Build a selection

```js
const LEVELS = {
  "mdb-operations": "Loan level: one row per operation",
  "mdb-country-year-bank": "Country × year × bank, with eligibility",
  "mdb-bank-year": "Bank × year totals"
};
const levelEl = sync(Inputs.radio(Object.keys(LEVELS), {label: "Level", value: LEVELS[param("level")] ? param("level") : "mdb-operations", format: (k) => LEVELS[k]}), "level", (v) => (v === "mdb-operations" ? null : v));
const rangeEl = yearRangeInput({value: [2002, 2026]});
const rowsEl = sync(Inputs.radio(["all", "eligible"], {label: "Rows", value: param("rows") === "eligible" ? "eligible" : "all", format: (k) => (k === "all" ? "All" : "Eligible country-years only (the thesis view)")}), "rows", (v) => (v === "all" ? null : v));
display(controlRow(levelEl, rangeEl, rowsEl));
```

```js
const level = Generators.input(levelEl);
const range = Generators.input(rangeEl);
const rowsMode = Generators.input(rowsEl);
```

```js
const banksEl = bankInput(banks);
const withData = new Set((await load("dyad")).map((d) => d.iso3));
const countryEl = countryInput(countries.filter((c) => withData.has(c.iso3)), {label: "Country", allowWorld: true});
display(controlRow(level === "mdb-bank-year" ? html`<p class="note-inline">Bank × year totals cover all countries.</p>` : countryEl, banksEl));
```

```js
const bankPick = Generators.input(banksEl);
const country = Generators.input(countryEl);
```

```js
const table = TABLE_BY_NAME.get(level);
const years = new Set(yearsBetween(range));
const banksOn = bankFilter(banks, bankPick);
// With one EIB arm on, an EIB regional row keeps only that arm's part, and the
// bank-year row is labelled by the arm, so the file says what it holds.
const oneArm = banksOn.euOn === banksOn.globalOn ? null : banksOn.euOn ? EIB_EU : EIB_GLOBAL;
const armPart = (u) => (u.bank !== "EIB" || !oneArm ? u : {
  ...u,
  n_operations: banksOn.count(u),
  n_not_priced: banksOn.count(u, "n_not_priced"),
  usd_nominal: banksOn.value(u, "usd_nominal"),
  usd_2025: banksOn.value(u, "usd_2025"),
  ppp_2025: banksOn.value(u, "ppp_2025")
});
const iso3 = level === "mdb-bank-year" ? "" : country.iso3;
let selection;
if (level === "mdb-operations") {
  const projects = await load("projects");
  let eligibleKeys = null;
  if (rowsMode === "eligible") {
    const dyad = await load("dyad");
    eligibleKeys = new Set(dyad.filter(inEligibleView).map((d) => `${d.bank}|${d.iso3}|${d.year}`));
  }
  selection = projects.filter((p) => banksOn.has(p) && years.has(p.year) && (!iso3 || p.iso3 === iso3) && (!eligibleKeys || eligibleKeys.has(`${p.bank}|${p.iso3}|${p.year}`)));
} else if (level === "mdb-country-year-bank") {
  const dyad = await load("dyad");
  selection = dyad.filter((d) => banksOn.has(d) && years.has(d.year) && (!iso3 || d.iso3 === iso3) && (rowsMode === "all" || inEligibleView(d)));
} else {
  const [dyad, unallocated] = await Promise.all([load("dyad"), load("unallocated")]);
  const scoped = dyad.filter((d) => banksOn.has(d) && (rowsMode === "all" || inEligibleView(d)));
  const regional = rowsMode === "eligible" ? [] : unallocated.filter(banksOn.has).map(armPart);
  selection = bankYear(scoped, regional, banks)
    .filter((r) => banksOn.banks.has(r.bank) && years.has(r.year))
    .map((r) => (oneArm && r.bank === "EIB" ? {...r, bank: oneArm} : r));
}
const [y0, y1] = [d3.min(years), d3.max(years)];
const slug = (key) => (key === EIB_EU ? "EIB-EU" : key === EIB_GLOBAL ? "EIB-Global" : key);
const allKeys = lenders(banks).map((l) => l.key);
const onKeys = allKeys.filter((k) => banksOn.keys.has(k));
const bankPart = onKeys.length === allKeys.length ? null
  : onKeys.length <= 3 ? onKeys.map(slug).join("-")
  : `${banksOn.banks.size}-banks${oneArm ? `_${slug(oneArm)}-only` : ""}`;
const shownNote = bankNote(banks, bankPick);
const parts = [
  level,
  bankPart,
  y0 === y1 ? String(y0) : `${y0}-${y1}`,
  iso3 || null,
  rowsMode === "eligible" ? "eligible" : null
].filter(Boolean);
const filename = `${parts.join("_")}.csv`;
const button = html`<button type="button" class="button button-plain" disabled=${selection.length === 0}>⤓ Download ${filename} (${count(selection.length)} rows)</button>`;
button.onclick = () => download(new Blob([toCsv(table, selection)], {type: "text/csv;charset=utf-8"}), filename);
display(html`<div class="download-box">
  <p><strong>${table.title}.</strong> ${table.description}</p>
  <p>${count(selection.length)} rows × ${table.fields.length} columns${level === "mdb-operations" && rowsMode === "eligible" ? "; operations in country-years where the country was eligible" : ""}${rowsMode === "eligible" && level === "mdb-bank-year" ? "; regional operations are left out of eligible totals" : ""}.</p>
  ${shownNote ? html`<p>${shownNote}${oneArm && level === "mdb-bank-year" ? ` The EIB’s rows hold its lending ${oneArm === EIB_EU ? "inside the EU" : "outside the EU"} only and are labelled ${oneArm}.` : ""}</p>` : ""}
  ${level === "mdb-operations" && withheldNote(meta, banksOn.banks) ? html`<p>${withheldNote(meta, banksOn.banks)}</p>` : ""}
  ${button}
  <p class="note-inline">The file is built in your browser from the data this site already loaded: nothing is sent anywhere. Columns are described in the codebook below.</p>
</div>`);
```

## Complete files

```js
const pkg = await fetch(new URL("../downloads/datapackage.json", location.href)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
```

```js
const fileUrl = (name) => new URL(`../downloads/${name}`, location.href).href;
const mb = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} kB`);
if (!pkg) {
  display(html`<p class="note-inline">The complete files are written when the site is built (<code>npm run build</code>); they are not available in the preview server.</p>`);
} else {
  const byTable = d3.group(pkg.resources, (r) => r.name.replace(/-parquet$/, ""));
  const rows = TABLES.map((t) => ({table: t, csv: byTable.get(t.name)?.find((r) => r.format === "csv"), parquet: byTable.get(t.name)?.find((r) => r.format === "parquet")})).filter((d) => d.csv);
  display(html`<div style="overflow-x:auto"><table class="data">
    <thead><tr><th scope="col">Table</th><th scope="col">Description</th><th scope="col" class="num">Rows</th><th scope="col">Files</th><th scope="col">SHA-256 (CSV)</th></tr></thead>
    <tbody>${rows.map((d) => html`<tr>
      <th scope="row"><code>${d.table.name}</code></th>
      <td>${d.table.title}</td>
      <td class="num">${count(d.csv.rows)}</td>
      <td><a href=${fileUrl(d.csv.path)} download>CSV, ${mb(d.csv.bytes)}</a>${d.parquet ? html` · <a href=${fileUrl(d.parquet.path)} download>Parquet, ${mb(d.parquet.bytes)}</a>` : ""}</td>
      <td><code title=${d.csv.hash.replace("sha256:", "")}>${d.csv.hash.replace("sha256:", "").slice(0, 12)}…</code></td>
    </tr>`)}</tbody>
  </table></div>
  <p>With every version: <a href=${fileUrl("README.md")}>README.md</a> (citation, licence and codebook) · <a href=${fileUrl("datapackage.json")}>datapackage.json</a> (<a href="https://specs.frictionlessdata.io/data-package/">Frictionless Data Package</a>) · <a href=${fileUrl("dcat.jsonld")}>dcat.jsonld</a> (<a href="https://semiceu.github.io/DCAT-AP/">DCAT-AP</a>) · <a href=${fileUrl("SHA256SUMS")}>SHA256SUMS</a> · <a href=${fileUrl("LICENSE.txt")}>LICENSE.txt</a></p>
  <p class="note-inline">Version ${pkg.version}, built ${dateLong(meta.built_at)}. These addresses stay the same from version to version, so scripts can fetch them directly, for example <code>${fileUrl("mdb-operations.csv")}</code>. Check a download with <code>sha256sum -c SHA256SUMS</code>.</p>`);
}
```

## Codebook

```js
display(html`${TABLES.map((t) => html`<details>
  <summary><code>${t.name}</code>: ${t.title}</summary>
  <p>${t.description}</p>
  ${dataTable(t.fields, [{key: "name", label: "Field", format: (v) => html`<code>${v}</code>`}, {key: "type", label: "Type"}, {key: "description", label: "Description"}], {caption: `${t.name}: ${t.fields.length} fields`})}
</details>`)}`);
```

## Licence, citation and provenance

<div class="grid grid-cols-2">
<div>

**Licence.** My own work in these tables, that is ${LICENCE.covers}, is licensed under ${LICENCE.name}: you may share and adapt it for any purpose, including commercially, as long as you credit the source and say if you changed anything. The records themselves are published by the banks and keep their publishers’ terms, which are set out under [Sources & licences](./sources). Some publishers allow personal or non-commercial use only, so check their terms before you republish loan-level records.

```js
display(html`<p><strong>Provenance.</strong> Every version records the code it was built with: collection code at commit <code>${meta.sources.scraper.commit}</code> and eligibility code at commit <code>${meta.sources.eligibility.commit}</code>, both by ${THESIS.authorShort}. The code is public at <a href=${REPOS.scraper}>mdbs_scraper_corrected-public</a> and <a href=${REPOS.eligibility}>mdb_eligibility-public</a>; these public copies are updated separately and may not yet include the commits named here. The <a href="./methodology">Methodology</a> page explains every rule applied and how the data differ from the thesis.</p>`);
```

</div>
<div>

```js
display(html`<p><strong>Changes between versions.</strong> Each refresh replaces the files above at the same addresses. Earlier versions remain in the <a href=${`${REPOS.site}/commits/main`}>site’s Git history</a>, and the Methodology page lists what changed in the data since the thesis.</p>`);
```

```js
display(html`<p><strong>Questions and corrections.</strong> Write to ${THESIS.authorShort} at <a href=${CONTACT.href}>${CONTACT.email}</a>.</p>`);
```

</div>
</div>

<h3 id="how-to-cite">How to cite</h3>

```js
display(await citePanel());
```

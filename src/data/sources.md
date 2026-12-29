---
title: Sources & licences
---

```js
import {CONTACT, CREDIT, LICENCE} from "../components/site.js";
import {LOGO_CREDITS} from "../components/logos.js";
import {getBanks, getMeta} from "../components/data.js";
```

# Sources and licences

The data on this site come from public sources: the banks’ own project data, and reference data from other public bodies. This page lists each source, the terms its publisher sets for reuse, and what those terms mean for the downloads. The terms below were read on 27 December 2026. Publishers change them, so check the source itself before you reuse its data.

## Lending data

<div class="table-scroll">

| Bank | Source used | Publisher’s terms |
|---|---|---|
| IBRD, IDA | The World Bank’s Projects API and its [World Bank Projects & Operations](https://datacatalog.worldbank.org/search/dataset/0037800) data set, with original loan amounts from World Bank Finances One | CC BY 4.0, as the data set page states. |
| AfDB | The [MapAfrica](https://mapafrica.afdb.org/) project list, which decides which operations are included and supplies most records; AfDB’s activity files in the IATI Registry fill blank fields and add operations approved after the list’s date | MapAfrica states no terms of its own; the AfDB’s [website terms](https://www.afdb.org/en/terms-and-conditions) allow personal, non-commercial use and ask for a request for anything more. IATI files: CC BY. |
| ADB | The [ADB Sovereign Projects](https://data.adb.org/dataset/adb-sovereign-projects) file from the ADB Data Library, which decides which sovereign operations are included and supplies most records, with its [Statement of Loans](https://data.adb.org/dataset/statement-loans) (to 2017) adding loans that file lacks; ADB’s activity files in the IATI Registry fill blank fields and add non-sovereign operations and those approved after the file’s date | [Data Library terms](https://data.adb.org/terms-use-data): CC BY 3.0 IGO unless a data set says otherwise; the two data sets’ own labels are not yet verified. IATI files: CC BY. |
| IDB | The [IDB Projects Dataset](https://data.iadb.org/dataset/idb-projects-dataset) (IDB Open Data, [doi:10.60966/ihisavwe](https://doi.org/10.60966/ihisavwe)) | CC BY 4.0, as the data set’s catalogue record states. |
| EBRD | The project workbook from the EBRD’s [project search](https://www.ebrd.com/home/what-we-do/projects.html) | [Terms and conditions](https://www.ebrd.com/home/terms-and-conditions.html): personal, non-commercial use, “without any right to resell, redistribute or create derivative works”. |
| EIB | The project database behind the EIB’s [projects pages](https://www.eib.org/en/projects/) | The EIB calls its project data [“openly available to the public”](https://www.eib.org/en/publications-research/eib-open-data) but names no licence. Its [terms of use](https://www.eib.org/en/terms-of-use.htm) forbid publishing the website’s content or creating derivative works without its prior written permission. |
| IsDB | The IsDB Group Approvals list from [isdb.org](https://www.isdb.org/), and the activity files of IsDB and ITFC in the IATI Registry | IATI files: CC BY. [Website terms](https://www.isdb.org/terms-conditions): personal, non-commercial use; short extracts may be quoted with credit to the IsDB, anything more needs its permission. |
| CAF | CAF’s activity file in the IATI Registry and, for the approvals that file leaves out, its [annual reports](https://scioteca.caf.com/) | IATI file: Open Data Commons Attribution Licence (ODC-BY). Annual reports: figures only; no reuse terms checked. |
| CDB | The CDB’s [project list](https://www.caribank.org/our-work/projects-map/list-projects) and, for the approvals that list leaves out, its annual reports | No reuse terms: the [legal notice](https://www.caribank.org/legal) has disclaimers only. |
| AIIB | The AIIB’s [project list](https://www.aiib.org/en/projects/list/index.html) | CC BY-NC-ND 3.0 IGO. Its [copyright page](https://www.aiib.org/en/general/copyright/index.html) allows personal, non-commercial use only, with no derivative works. |
| BADEA | The [interactive map](https://www.badea.org/interactive-map/) on badea.org and, for the commitments the map leaves out, its annual reports | “All rights reserved”; no reuse terms. |
| NDB | The NDB’s [project pages](https://www.ndb.int/projects/all-projects/) | “All Rights Reserved”; no reuse terms. |
| CABEI | CABEI’s open-data portal: its [IATI package](https://datosabiertos.bcie.org/dataset/iati) and its [loan approvals](https://datosabiertos.bcie.org/dataset/prestamos) | As the portal states: GNU Free Documentation License for the IATI package, Creative Commons Attribution for the loan approvals. |
| CEB | The CEB’s [list of approved projects](https://coebank.org/en/project-financing/projects-approved-administrative-council/) and, for 2002–2009, its [annual reports](https://coebank.org/en/news-and-publications/ceb-publications/) | [Terms and conditions](https://coebank.org/en/terms-and-conditions/): reproduction “exclusively for personal and non-commercial use, provided the source is acknowledged”. |
| IFC | World Bank [Finances One](https://financesone.worldbank.org/): IFC Investment Services Projects (DS00499) | CC BY 4.0. |
| IDB Invest | IDB Invest’s activity file in the IATI Registry | CC BY, the licence of the [data set](https://iatiregistry.org/dataset/idbinvest-projects). |
| FONPLATA | FONPLATA’s activity file in the IATI Registry and, for the approvals that file leaves out, its [annual reports](https://www.fonplata.org/en/institutional/annual-reports) | IATI file: CC BY, the licence of the [data set](https://iatiregistry.org/dataset/fonplata_act_trans). Annual reports: figures only; no reuse terms checked. |
| NIB | The NIB’s signed-loan pages on [nib.int](https://www.nib.int/) | [Terms and conditions](https://www.nib.int/terms-and-conditions): copying for personal, non-commercial use. |
| BSTDB | BSTDB’s [annual reports](https://www.bstdb.org/annual-reports) | Figures only; no reuse terms checked. |
| ETDB | ETDB’s [annual reports](https://www.etdb.org/annual-reports/) | Figures only; no reuse terms checked. |
| EADB | EADB’s [annual reports](https://eadb.org/publications/annual-reports/) | Figures only; no reuse terms checked. |
| BOAD | BOAD’s [annual reports](https://boad.org/en/our-publications/our-documents/annual-reports-and-leaflets/) | Figures only; no reuse terms checked. |
| EBID | EBID’s annual reports, from [bidc-ebid.org](https://www.bidc-ebid.org/en/) | Figures only; no reuse terms checked. |
| BDEAC | BDEAC’s [annual report](https://www.bdeac.org/jcms/spg_31936/tous-les-documents) for 2025 | Figures only; no reuse terms checked. |
| EDB | The EDB’s annual reports for 2014–2025 and its sustainability report for 2024, read from copies in the Internet Archive’s [Wayback Machine](https://web.archive.org/web/20261011095525/https://eabr.org/en/investors/annual-report/), as eabr.org does not answer | Figures only; no reuse terms checked. |
| ICD | The ICD’s [annual reports](https://icd-ps.org/en/publications) for 2019, 2024 and 2025 | Figures only; no reuse terms checked. |
| MIGA | World Bank [Finances One](https://financesone.worldbank.org/): MIGA Issued Projects (DS00988) | CC BY 4.0. |
| IFAD, OPEC Fund, Arab Fund | The OECD Creditor Reporting System: the lenders’ own reports to the OECD | CC BY 4.0, with the OECD credited ([OECD terms and conditions](https://www.oecd.org/en/about/terms-conditions.html)). |

</div>

IATI licences are the ones each bank chose for its files in the [IATI Registry](https://iatiregistry.org/). Where a bank publishes the same data in several places, the terms of the place the data were taken from apply.

## Disbursements and bilateral aid

<div class="table-scroll">

| Data | Source | Terms |
|---|---|---|
| What the banks disbursed | The [OECD Creditor Reporting System](https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_CRS%40DF_CRS&df[ag]=OECD.DCD.FSD) (CRS), bulk files for 2002–2024: the banks’ own reports to the OECD | CC BY 4.0, with the OECD credited ([OECD terms and conditions](https://www.oecd.org/en/about/terms-conditions.html)). |
| Bilateral aid (ODA) | The same CRS files: the reports of the DAC members and of the other countries that report to the OECD | As above. |
| DAC membership | The dates on which countries joined the OECD Development Assistance Committee, from the DAC’s announcements | Public record. |

</div>

## Reference data

<div class="table-scroll">

| Data | Source | Terms |
|---|---|---|
| Exchange rates | International Monetary Fund, Exchange Rates data set (annual averages), through the IMF’s data API | Published IMF statistical data may be reused free of charge, with the IMF named as the source; commercial reuse needs the IMF’s permission ([IMF Copyright and Usage](https://www.imf.org/en/About/copyright-and-terms)). The site publishes only amounts converted with the rates, not the rates themselves. |
| US GDP deflator | U.S. Bureau of Economic Analysis, Gross domestic product (implicit price deflator) [[A191RD3A086NBEA](https://fred.stlouisfed.org/series/A191RD3A086NBEA)], retrieved from FRED, Federal Reserve Bank of St. Louis | Public domain, citation requested. The site publishes only amounts computed with the series, not the series itself. |
| GDP and GDP at PPP | World Bank, World Development Indicators (NY.GDP.MKTP.CD and NY.GDP.MKTP.PP.CD) | CC BY 4.0, the World Bank’s default licence for its open data. |
| Income groups and regions | World Bank, historical classification by income, and World Bank regions | CC BY 4.0, as above. |
| Advanced and emerging economies | International Monetary Fund, World Economic Outlook (April 2023), country groups | As for the exchange rates ([IMF Copyright and Usage](https://www.imf.org/en/About/copyright-and-terms)). |
| UN General Assembly ideal points | Erik Voeten, [United Nations General Assembly Ideal Points](https://doi.org/10.7910/DVN/LEJUQZ), Harvard Dataverse, after Bailey, Strezhnev and Voeten (2017) | Not verified. |
| Sector codes | OECD, DAC and CRS code lists | Reuse for any purpose, with credit to the OECD ([OECD terms and conditions](https://www.oecd.org/en/about/terms-conditions.html); CC BY 4.0 for what the OECD has published since July 2024). |
| Country shapes | [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), through Mike Bostock’s [world-atlas](https://github.com/topojson/world-atlas) files | Natural Earth: public domain. world-atlas: ISC licence. |
| Bank typology | Rebecca Ray, “Who Controls Multilateral Development Finance?”, *Global Governance* 27, no. 1 (2021): 118–143 | Cited; only the class names are used. |
| Eligibility, membership and shareholdings | The banks’ Articles of Agreement, membership lists, annual reports and financial statements | Facts read from these documents and coded by me; the documents remain the banks’ own. |
| EU membership dates | The EU treaties | Public record. |

</div>

## The public edition: what is shown from each bank

```js
const [permissions, banksList, meta] = await Promise.all([FileAttachment("permissions.json").json(), getBanks(), getMeta()]);
const bankName = new Map(banksList.map((b) => [b.bank, b.name]));
const mdbs = new Set(banksList.filter((b) => (b.group ?? "MDB") === "MDB").map((b) => b.bank));
const RECORDS = {open: "Shown: its terms allow reuse", granted: "Shown, with the bank’s permission", pending: "Totals only, until its terms are confirmed or the bank agrees", refused: "Totals only: the bank declined"};
const LOGO = {free: "Shown", "cc-by": "Shown (CC BY 3.0)", "cc-by-sa": "Shown (CC BY-SA 4.0)", granted: "Shown, with the bank’s permission", "fair use": "Left off the logo wheel, until the bank agrees", refused: "Left off the logo wheel"};
const month = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {month: "long", year: "numeric", timeZone: "UTC"});
const nextStep = (p) => p.reply ? `Answered: ${p.reply}`
  : p.action === "letter" ? (p.asked ? `Permission asked in ${month(p.asked)}; no answer yet` : "Permission to be asked")
  : p.action === "label check" ? "The data sets’ licence labels to be checked"
  : "None needed";
// The wheel shows the World Bank Group and the IDB Group as one tile each.
const logoCode = (bank) => (["IBRD", "IDA", "IFC"].includes(bank) ? "WB" : bank === "IDB Invest" ? "IDB" : bank);
display(html`<p>${meta.build?.public
  ? "This is the public edition of the site."
  : "This copy of the site is built for private use and shows every record. The public edition, built with npm run build:public, shows the following."}
  Where a bank’s terms do not allow its records to be republished and it has not yet agreed, the public edition shows only totals computed from them, by country, year, sector and instrument: no operation names, identifiers, links or rows, and none in the downloads. Its logo is shown only if it is free to use or the bank has agreed. Terms checked on ${dateFmt(permissions.checked)}.</p>
<div class="table-scroll"><table>
  <thead><tr><th scope="col">Bank</th><th scope="col">Operation-level records</th><th scope="col">The source’s terms</th><th scope="col">Next step</th><th scope="col">Logo</th></tr></thead>
  <tbody>${Object.entries(permissions.banks).map(([bank, p]) => html`<tr>
    <th scope="row"><abbr title=${bankName.get(bank) ?? bank}>${bank}</abbr></th>
    <td>${RECORDS[p.records] ?? p.records}</td>
    <td><a href=${p.terms_url}>${p.terms}</a></td>
    <td>${nextStep(p)}</td>
    <td>${LOGO[permissions.logos[logoCode(bank)]?.status] ?? (mdbs.has(bank) ? "Left off the logo wheel: the site keeps no copy" : "–")}</td>
  </tr>`)}</tbody>
</table></div>`);
```

```js
function dateFmt(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"});
}
```

## The banks’ logos

The introduction on the home page shows the institutions’ logos, to name them; a bank whose logo the site may not show, or of which it keeps no copy, is left off. The logos are the banks’ trademarks, and showing them implies no endorsement. The site keeps its own copies of the versions on Wikimedia Commons and English Wikipedia, retrieved on 27 December 2026. Six are copyrighted, so they are not covered by this site’s licence.

```js
display(html`<div class="table-scroll"><table>
  <thead><tr><th scope="col">Institution</th><th scope="col">Logo file</th><th scope="col">Terms</th></tr></thead>
  <tbody>${LOGO_CREDITS.map((d) => html`<tr>
    <th scope="row">${d.institution}</th>
    <td><a href=${d.source}>${decodeURIComponent(d.source.split("File:")[1]).replaceAll("_", " ")}</a></td>
    <td>${d.licence ? html`${d.terms.split("CC BY 3.0")[0]}<a href=${d.licence}>CC BY 3.0</a>${d.terms.split("CC BY 3.0")[1]}` : d.terms}</td>
  </tr>`)}</tbody>
</table></div>`);
```

## What this means for reuse

```js
display(html`<ul>
  <li><strong>My own work is open.</strong> The compiled data sets, the eligibility coding, the sector mapping, the prices and other derived figures, and this site’s texts and charts are mine, licensed under <a href=${LICENCE.href}>${LICENCE.short}</a>. Please cite them as ${CREDIT.by}.</li>
  <li><strong>The banks’ records keep their publishers’ terms.</strong> The World Bank (for the IFC and MIGA too), the IDB, IDB Invest, CAF, FONPLATA and CABEI publish under open licences that allow reuse with credit, and so do the AfDB, the ADB and the IsDB for their IATI files, and the OECD for the reports of IFAD, the OPEC Fund and the Arab Fund and for the disbursements and bilateral aid. Most AfDB and ADB records here, though, come from the banks’ other files: MapAfrica, under the AfDB’s website terms, and the ADB Data Library, whose labels are not yet verified (see below). The EBRD, the CEB, the NIB, the AIIB and the websites of the AfDB and the IsDB allow personal or non-commercial use only, the EIB asks for permission, and the NDB, BADEA and the CDB state no terms beyond copyright. Check a bank’s terms before you republish its loan-level records.</li>
  <li><strong>Credit the banks too.</strong> When you use a bank’s records, name the bank and its source as well as this site, for example: World Bank Projects & Operations, via ${CREDIT.by}.</li>
  <li><strong>Corrections and removals.</strong> If you publish one of these sources and object to how your data are used here, or if you spot an error, write to me at <a href=${CONTACT.href}>${CONTACT.email}</a>. I will correct or remove the data concerned.</li>
</ul>`);
```

## Not verified

These terms could not be confirmed on 27 December 2026: the pages could not be read automatically, or state no terms. Until they are checked, treat them as unknown.

- [ADB Data Library: ADB Sovereign Projects](https://data.adb.org/dataset/adb-sovereign-projects) and [Statement of Loans](https://data.adb.org/dataset/statement-loans): the licence label of each data set (the Data Library’s default is CC BY 3.0 IGO)
- [Voeten, United Nations General Assembly Ideal Points](https://doi.org/10.7910/DVN/LEJUQZ), on Harvard Dataverse

## Software

The site is built with Observable Framework, Observable Plot, Observable Inputs and D3 (ISC licence), reads its data with hyparquet (MIT licence) and draws maps with topojson-client (ISC licence). All of it is served from this site itself.

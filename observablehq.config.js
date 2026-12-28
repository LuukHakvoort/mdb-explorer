// Observable Framework configuration. https://observablehq.com/framework/config
//
// Privacy by design: the default config loads Source Serif from Google Fonts,
// which would send every visitor's IP address to Google. globalStylesheets is
// therefore empty and the site uses system fonts; npm packages, DuckDB
// extensions and data files are all copied into dist/ at build time, so a
// visitor's browser talks to GitHub Pages and nothing else.

import {CONTACT, COVERAGE, CREDIT, DATASET_TITLE, LICENCE, NAV, REPOS, SITE, THESIS} from "./src/components/site.js";
import {TABLES} from "./src/components/codebook.js";

const repo = REPOS.site;

const escapeAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

// Google Scholar (Highwire Press) tags for the thesis, on the page that hosts it.
const scholarTags = [
  ["citation_title", THESIS.title],
  ["citation_author", THESIS.bibtexAuthor],
  ["citation_publication_date", String(THESIS.year)],
  ["citation_dissertation_institution", THESIS.institution],
  ["citation_pdf_url", `${REPOS.pages}${THESIS.pdfPath}`],
  ["citation_language", "en"]
].map(([name, content]) => `<meta name="${name}" content="${escapeAttr(content)}">`).join("\n");

// schema.org description of the data set, read by data set search engines.
const datasetLd = jsonLd({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: DATASET_TITLE,
  description: `${COVERAGE.text} Companion data to the thesis “${THESIS.title}” by ${THESIS.authorShort}: one row per lending operation, and country × year × bank panels with eligibility, membership and shareholder voting power.`,
  url: `${REPOS.pages}data/downloads`,
  creator: {"@type": "Person", name: THESIS.authorShort, url: REPOS.profile},
  license: LICENCE.href,
  usageInfo: `${REPOS.pages}${LICENCE.sourcesPath}`,
  isAccessibleForFree: true,
  temporalCoverage: "2002/2026",
  keywords: ["multilateral development banks", "development finance", "loans", "eligibility", "shareholders", "OECD DAC"],
  citation: `${THESIS.authorApa} (${THESIS.year}). ${THESIS.titleSentenceCase} [Master’s thesis, ${THESIS.institution}].`,
  distribution: TABLES.map((t) => ({"@type": "DataDownload", name: t.title, encodingFormat: "text/csv", contentUrl: `${REPOS.pages}downloads/${t.name}.csv`}))
});

const baseHead = `<meta name="description" content="${escapeAttr(SITE.name)}: lending by 25 multilateral development banks and four other multilateral lenders, 2002-2026. An open data explorer accompanying the thesis The Grand Bazaar of Development Finance.">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%2312355b'/%3E%3Cpath d='M7 23V9h3l6 8 6-8h3v14h-3v-9l-6 8-6-8v9z' fill='%23fff'/%3E%3C/svg%3E">`;

// A link from page `from` (such as "/explorer/globe") to page `to` that works
// under any base path, in preview and on GitHub Pages alike.
function relative(from, to) {
  const depth = from.split("/").length - 2;
  return (depth > 0 ? "../".repeat(depth) : "./") + to.replace(/^\//, "");
}

export default {
  title: SITE.name,
  root: "src",
  base: "/mdb-explorer/",
  style: "style.css",
  globalStylesheets: [],
  pages: NAV,
  head: ({path}) => [baseHead, path === "/index" || path === "/" ? scholarTags : "", path === "/data/downloads" ? datasetLd : ""].filter(Boolean).join("\n"),
  footer: ({path}) => {
    const to = (target) => relative(path, target);
    return `<div class="site-footer">
  <span>${CREDIT.project} <a href="${to("/")}#contact">Support my research</a> or write to <a href="${CONTACT.href}">${CONTACT.email}</a>.</span>
  <span>Licence: <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> for my own work; the banks’ records keep their publishers’ terms (<a href="${to("/data/sources")}">sources &amp; licences</a>).</span>
  <span><a href="${to("/about/privacy")}">Privacy</a> · <a href="${to("/about/legal")}">Legal notice</a> · <a href="${to("/about/accessibility")}">Accessibility</a> · <a href="${repo}">Source code</a></span>
  <span>Covers 26 of the 28 multilateral development banks that Ray (2021) counts, plus BADEA, and four other multilateral lenders (<a href="${to("/data/methodology")}#coverage-by-bank">coverage by bank</a>).</span>
  <span>No cookies, no tracking, no third-party requests.</span>
</div>`;
  },
  toc: false,
  pager: false,
  search: true,
  linkify: true,
  typographer: true
};

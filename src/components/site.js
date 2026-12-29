// Facts about the site and the thesis, kept in one place.

const PDF_FILE = "hakvoort-2026-grand-bazaar-of-development-finance.pdf";

export const THESIS = {
  title: "The Grand Bazaar of Development Finance",
  author: "Luuk Jan Rindert Hakvoort",
  authorShort: "Luuk Hakvoort",
  authorLast: "Hakvoort",
  authorApa: "Hakvoort, L. J. R.",
  bibtexAuthor: "Hakvoort, Luuk Jan Rindert",
  titleSentenceCase: "The grand bazaar of development finance",
  // The thesis (src/assets/thesis.pdf): the file as submitted, with a cover and
  // a title page on its first two pages, which were blank. They were added as an
  // incremental update, so the first `submitted.bytes` bytes of thesis.pdf are
  // the submitted file itself (scripts/build_downloads.js checks this against
  // the size and hash of the submitted file below). build_downloads.js
  // copies the PDF to a permanent address next to the data files (the copy
  // under _file/ is named by its content hash); downloads are saved as pdfFile.
  pdfFile: PDF_FILE,
  pdfPath: `downloads/${PDF_FILE}`,
  pages: 73,
  submitted: {bytes: 3962117, sha256: "706aa81455220603ef0c53997d2a95988c8a152cd3899b254b7d7bfedc5f9ce9"},
  edition: "The thesis as submitted, with a cover and a title page on its first two pages, which were blank.",
  type: "Master's thesis",
  institution: "Bocconi University",
  year: 2026,
  question: "How does the effect of recipient countries’ geopolitical alignment with shareholders on loan allocation vary across multilateral development banks?"
};

// The site's pages in sidebar order. The sidebar (observablehq.config.js) and
// the home page's menu both read this list.
export const NAV = [
  {
    name: "Explorer",
    open: true,
    pages: [
      {name: "Overview", path: "/explorer/"},
      {name: "Globe", path: "/explorer/globe"},
      {name: "Country profile", path: "/explorer/country"},
      {name: "Sources of finance", path: "/explorer/finance"},
      {name: "Approved and disbursed", path: "/explorer/disbursements"},
      {name: "MDBs and bilateral donors", path: "/explorer/bilateral"},
      {name: "Eligibility & membership", path: "/explorer/eligibility"},
      {name: "Sectors", path: "/explorer/sectors"},
      {name: "Currencies", path: "/explorer/currencies"},
      {name: "EIB and EIB Global", path: "/explorer/eib"},
      {name: "Shareholders & influence", path: "/explorer/shareholders"},
      {name: "Bank statistics", path: "/explorer/statistics"}
    ]
  },
  {
    name: "Data",
    open: true,
    pages: [
      {name: "Downloads", path: "/data/downloads"},
      {name: "Methodology", path: "/data/methodology"},
      {name: "Sources & licences", path: "/data/sources"}
    ]
  },
  {
    name: "About",
    open: false,
    pages: [
      {name: "Privacy notice", path: "/about/privacy"},
      {name: "Legal notice", path: "/about/legal"},
      {name: "Accessibility", path: "/about/accessibility"}
    ]
  }
];

// The website's name: title case where it names the site, sentence case where
// APA treats it as the title of a work (the data set).
export const SITE = {
  name: "The State of MDB Financing in the 21st Century",
  nameSentenceCase: "The state of MDB financing in the 21st century"
};

// Credit lines for chart sources, as APA in-text citations (surname and year).
// The data sets are the author's own work for the thesis; the banks and other
// publishers are named as the original sources.
const BY = `${THESIS.authorLast} (${THESIS.year})`;
export const CREDIT = {
  by: BY,
  lending: `${BY}, from the banks’ own project portals, open-data APIs and annual reports`,
  eligibility: `${BY}, from the banks’ Articles of Agreement, membership lists and annual reports`,
  both: `${BY}: lending from the banks’ own project portals and open-data APIs; eligibility from their Articles of Agreement, membership lists and annual reports`,
  shares: `${BY}, from the shareholder tables in the banks’ annual reports and financial statements`,
  sharesAndLending: `${BY}: vote weights from the banks’ annual reports and financial statements; lending from their project portals and open-data APIs`,
  sectors: `${BY}, mapping each bank’s own sector field to OECD DAC purpose codes`,
  project: `${SITE.name} is a project by ${THESIS.authorShort}, author of the thesis “${THESIS.title}”.`
};

// Which banks are covered: shown on the home page, the explorer overview,
// the methodology page and (short form) in every page footer.
export const COVERAGE = {
  title: "Not every MDB",
  text: "There are more multilateral development banks than the ones shown here: Rebecca Ray (2021) counts 28. This site covers 26 of them, plus BADEA, in differing detail. Most publish their lending operation by operation; BADEA gives totals per country and year, and eight banks (BSTDB, ETDB, EADB, BOAD, EBID, BDEAC, the EDB and the ICD) only the totals in their annual reports. The IIB and the TDB are not covered. Four other multilateral lenders (MIGA, IFAD, the OPEC Fund and the Arab Fund) are shown as a group of their own. The site’s totals are totals for these banks, not for all multilateral development finance."
};

export const REPOS = {
  site: "https://github.com/LuukHakvoort/mdb-explorer",
  pages: "https://luukhakvoort.github.io/mdb-explorer/",
  scraper: "https://github.com/LuukHakvoort/mdbs_scraper_corrected-public",
  eligibility: "https://github.com/LuukHakvoort/mdb_eligibility-public",
  profile: "https://github.com/LuukHakvoort"
};

// The public contact details, chosen by the author for this site: the email
// address is used in the "Support my research" section, the page footer, the
// legal and privacy notices and the data set metadata; LinkedIn and GitHub in
// the "Support my research" section. Plain links: nothing loads from LinkedIn
// or GitHub unless a visitor follows the link.
export const CONTACT = {
  email: "luuk.hakvoort@hetnet.nl",
  mailto: "mailto:luuk.hakvoort@hetnet.nl",
  href: "mailto:luuk.hakvoort@hetnet.nl?subject=MDB%20Explorer",
  linkedin: "https://www.linkedin.com/in/luukhakvoort/",
  github: REPOS.profile
};

// The licence covers the author's own work in the data, not the banks' records,
// which keep their publishers' terms (set out on the Sources & licences page).
export const LICENCE = {
  name: "Creative Commons Attribution 4.0 International (CC BY 4.0)",
  short: "CC BY 4.0",
  href: "https://creativecommons.org/licenses/by/4.0/",
  covers: "the compilation, the eligibility coding, the sector mapping, the prices and other derived fields",
  thirdParty: "The records published by the banks keep their publishers’ terms, some of which allow personal or non-commercial use only.",
  sourcesPath: "data/sources"
};

export const DATASET_TITLE = `${SITE.nameSentenceCase}: Lending by multilateral development banks, 2002–2026`;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// The reader's own calendar date: the day they retrieved the chart.
const apaDate = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

/**
 * Ways to cite the thesis, the data set and (given a title and address) one
 * chart: APA 7th edition (text and HTML with italic titles), BibTeX and RIS.
 */
export function citation(meta, {chartTitle, url, retrieved = new Date()} = {}) {
  const version = meta?.built_at?.slice(0, 10) ?? "";
  const y = THESIS.year;
  const site = REPOS.pages;
  const ref = (italic, rest, lead = `${THESIS.authorApa} (${y}). `) => ({
    text: `${lead}${italic}${rest}`,
    html: `${lead}<em>${italic}</em>${rest}`
  });
  const thesis = ref(THESIS.titleSentenceCase, ` [Master’s thesis, ${THESIS.institution}]. ${SITE.name}. ${site}`);
  const data = ref(DATASET_TITLE, ` (Version ${version}) [Data set]. ${site}`);
  const chart = chartTitle ? ref(chartTitle, ` [Interactive chart]. ${SITE.name}. Retrieved ${apaDate(retrieved)}, from ${url ?? site}`) : null;
  const bibtex = `@mastersthesis{hakvoort${y}bazaar,
  author = {${THESIS.bibtexAuthor}},
  title  = {${THESIS.title}},
  school = {${THESIS.institution}},
  type   = {Master's thesis},
  year   = {${y}},
  url    = {${site}}
}

@misc{hakvoort${y}mdbfinancing,
  author       = {${THESIS.bibtexAuthor}},
  title        = {The State of {MDB} Financing in the 21st Century: Lending by Multilateral Development Banks, 2002--2026},
  year         = {${y}},
  version      = {${version}},
  howpublished = {\\url{${site}}},
  note         = {Data set, licensed CC BY 4.0}
}`;
  const ris = [
    "TY  - THES", `AU  - ${THESIS.bibtexAuthor}`, `PY  - ${y}`, `TI  - ${THESIS.title}`, `PB  - ${THESIS.institution}`, `M3  - ${THESIS.type}`, `UR  - ${site}`, "ER  - ",
    "",
    "TY  - DATA", `AU  - ${THESIS.bibtexAuthor}`, `PY  - ${y}`, `TI  - ${DATASET_TITLE}`, `ET  - ${version}`, `UR  - ${site}`, "N1  - Licensed CC BY 4.0", "ER  - ",
    ""
  ].join("\r\n");
  return {
    inText: `${THESIS.authorLast} (${y})`,
    parenthetical: `(${THESIS.authorLast}, ${y})`,
    thesis,
    data,
    chart,
    text: data.text,
    bibtex,
    ris
  };
}

// Write the full data downloads into dist/downloads/ after `observable build`.
//
// For every table in src/components/codebook.js: a CSV (UTF-8, comma-separated,
// header row, empty cell = no value) and, for the large tables, the Parquet
// file the site itself reads. Alongside them: README.md (citation, licence and
// codebook), datapackage.json (Frictionless Tabular Data Package), dcat.jsonld
// (DCAT-AP description), SHA256SUMS and LICENSE.txt, and the thesis PDF. The
// addresses are stable: <site>/downloads/<table>.csv, unlike the content-hashed
// files under _file/.
//
// The public edition (scripts/build_public.js) runs this with SITE_SRC and
// SITE_DIST pointing at its staged copy and dist-public/; its operations file
// then holds only the banks whose records may be published, and the README
// says which are left out (meta.json's "build" entry).
//
// Usage: node scripts/build_downloads.js   (run by `npm run build`)

import {createHash} from "node:crypto";
import {copyFile, mkdir, readFile, rm, stat, writeFile} from "node:fs/promises";
import {dirname, join, relative, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {asyncBufferFromFile, parquetReadObjects} from "hyparquet";
import {TABLES, bankYear, toCsv} from "../src/components/codebook.js";
import {CONTACT, COVERAGE, DATASET_TITLE, LICENCE, REPOS, THESIS, citation} from "../src/components/site.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = resolve(ROOT, process.env.SITE_SRC ?? "src");
const DIST = resolve(ROOT, process.env.SITE_DIST ?? "dist");
const DATA = join(SRC, "data");
const OUT = join(DIST, "downloads");
const PARQUET_COPIES = new Set(["mdb-operations", "mdb-country-year-bank", "mdb-shareholders"]);

const readParquet = async (name) => parquetReadObjects({file: await asyncBufferFromFile(join(DATA, `${name}.parquet`))});
const readJson = async (name) => JSON.parse(await readFile(join(DATA, name), "utf8"));

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function markdownTable(header, rows) {
  const esc = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  return [`| ${header.join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(esc).join(" | ")} |`)].join("\n");
}

async function main() {
  try {
    await stat(DIST);
  } catch {
    throw new Error(`${relative(ROOT, DIST)}/ does not exist: run \`observable build\` first`);
  }
  await rm(OUT, {recursive: true, force: true});
  await mkdir(OUT, {recursive: true});

  const meta = await readJson("meta.json");
  const banks = await readJson("banks.json");
  const countries = await readJson("countries.json");
  const donorName = new Map((await readJson("donors.json")).map((d) => [d.donor_code, d.name]));
  const tables = {
    projects: await readParquet("projects"),
    dyad: await readParquet("dyad"),
    unallocated: await readParquet("unallocated"),
    membership: await readParquet("membership"),
    influence: await readParquet("influence"),
    bank_stats: await readParquet("bank_stats"),
    cabei_private: await readParquet("cabei_private"),
    disbursements: await readParquet("disbursements"),
    disbursement_coverage: await readParquet("disbursement_coverage"),
    bilateral: (await readParquet("bilateral")).map((d) => {
      if (!donorName.has(d.donor_code)) throw new Error(`bilateral: donor ${d.donor_code} is not in donors.json`);
      return {...d, donor: donorName.get(d.donor_code)};
    }),
    bilateral_sectors: await readParquet("bilateral_sectors"),
    countries: countries.map((c) => ({...c, eu_member: c.eu != null, eu_from: c.eu?.from ?? null, eu_to: c.eu?.to ?? null}))
  };
  tables.bank_year = bankYear(tables.dyad, tables.unallocated, banks);

  const files = [];
  for (const table of TABLES) {
    const rows = tables[table.source];
    if (!rows) throw new Error(`no rows for ${table.name} (${table.source})`);
    const missing = table.fields.filter((d) => rows.length && !(d.name in rows[0]));
    if (missing.length) throw new Error(`${table.name}: fields not in the data: ${missing.map((d) => d.name).join(", ")}`);
    const csv = Buffer.from(toCsv(table, rows), "utf8");
    await writeFile(join(OUT, `${table.name}.csv`), csv);
    files.push({table, file: `${table.name}.csv`, format: "csv", mediatype: "text/csv", rows: rows.length, bytes: csv.length, sha256: sha256(csv)});
    if (PARQUET_COPIES.has(table.name)) {
      const source = join(DATA, `${table.source}.parquet`);
      const target = join(OUT, `${table.name}.parquet`);
      await copyFile(source, target);
      const buffer = await readFile(target);
      files.push({table, file: `${table.name}.parquet`, format: "parquet", mediatype: "application/vnd.apache.parquet", rows: rows.length, bytes: buffer.length, sha256: sha256(buffer)});
    }
  }

  const version = meta.built_at.slice(0, 10);
  const cite = citation(meta);
  const site = REPOS.pages;

  // The thesis, at a permanent address next to the data. The site says its
  // first THESIS.submitted.bytes bytes are the submitted file: check that here.
  if (THESIS.pdfPath !== `downloads/${THESIS.pdfFile}`) throw new Error(`THESIS.pdfPath must be downloads/${THESIS.pdfFile}`);
  const thesisPdf = await readFile(join(SRC, "assets", "thesis.pdf"));
  if (sha256(thesisPdf.subarray(0, THESIS.submitted.bytes)) !== THESIS.submitted.sha256) {
    throw new Error("src/assets/thesis.pdf does not start with the submitted file (THESIS.submitted in site.js)");
  }
  await writeFile(join(OUT, THESIS.pdfFile), thesisPdf);
  const thesisFile = {file: THESIS.pdfFile, bytes: thesisPdf.length, sha256: sha256(thesisPdf)};
  const sources = [
    ...banks.map((b) => ({title: `${b.name} (${b.bank}): project data`, path: b.website})),
    {title: "IMF: exchange rates (annual averages)", path: "https://data.imf.org"},
    {title: "U.S. Bureau of Economic Analysis via FRED: GDP implicit price deflator (A191RD3A086NBEA)", path: "https://fred.stlouisfed.org/series/A191RD3A086NBEA"},
    {title: "World Bank: World Development Indicators (NY.GDP.MKTP.CD, NY.GDP.MKTP.PP.CD) and country classifications", path: "https://datacatalog.worldbank.org"},
    {title: "Bailey, Strezhnev and Voeten: United Nations General Assembly ideal points", path: "https://doi.org/10.7910/DVN/LEJUQZ"},
    {title: "OECD: DAC and CRS purpose codes", path: "https://www.oecd.org/en/data/insights/data-explainers/2024/10/purpose-codes-sector-classification.html"},
    {title: "OECD: Creditor Reporting System (CRS), bulk files: MDB disbursements and bilateral ODA", path: "https://data-explorer.oecd.org/vis?df[ds]=dsDisseminateFinalDMZ&df[id]=DSD_CRS%40DF_CRS&df[ag]=OECD.DCD.FSD"}
  ];

  // Frictionless Tabular Data Package (https://specs.frictionlessdata.io/).
  const datapackage = {
    profile: "tabular-data-package",
    name: "mdb-explorer",
    title: DATASET_TITLE,
    description: `${COVERAGE.text} Companion data to the thesis “${THESIS.title}” by ${THESIS.authorShort}. The CC BY 4.0 licence covers ${LICENCE.covers}. ${LICENCE.thirdParty} See ${REPOS.pages}${LICENCE.sourcesPath}.`,
    version,
    created: meta.built_at,
    homepage: site,
    licenses: [{name: "CC-BY-4.0", title: LICENCE.name, path: LICENCE.href}],
    contributors: [{title: THESIS.authorShort, role: "author", email: CONTACT.email, path: REPOS.profile}],
    citation: cite.text,
    keywords: ["multilateral development banks", "development finance", "loans", "disbursements", "eligibility", "shareholders", "official development assistance", "OECD DAC"],
    sources,
    resources: files.map(({table, file, format, mediatype, rows, bytes, sha256: hash}) => ({
      profile: format === "csv" ? "tabular-data-resource" : "data-resource",
      name: format === "csv" ? table.name : `${table.name}-parquet`,
      path: file,
      title: table.title,
      description: table.description,
      format,
      mediatype,
      ...(format === "csv" ? {encoding: "utf-8", dialect: {delimiter: ",", header: true}} : {}),
      rows,
      bytes,
      hash: `sha256:${hash}`,
      licenses: [{name: "CC-BY-4.0", path: LICENCE.href}],
      ...(format === "csv" ? {schema: {fields: table.fields.map(({name, type, description}) => ({name, type, description})), missingValues: [""]}} : {})
    }))
  };
  await writeFile(join(OUT, "datapackage.json"), `${JSON.stringify(datapackage, null, 2)}\n`);

  // DCAT-AP (https://semiceu.github.io/DCAT-AP/) description of the same files.
  const dcat = {
    "@context": {
      dcat: "http://www.w3.org/ns/dcat#",
      dct: "http://purl.org/dc/terms/",
      foaf: "http://xmlns.com/foaf/0.1/",
      vcard: "http://www.w3.org/2006/vcard/ns#",
      spdx: "http://spdx.org/rdf/terms#",
      rdfs: "http://www.w3.org/2000/01/rdf-schema#",
      xsd: "http://www.w3.org/2001/XMLSchema#"
    },
    "@id": `${site}downloads/`,
    "@type": "dcat:Dataset",
    "dct:title": {"@language": "en", "@value": datapackage.title},
    "dct:description": {"@language": "en", "@value": datapackage.description},
    "dct:creator": {"@type": "foaf:Person", "foaf:name": THESIS.authorShort, "foaf:homepage": {"@id": REPOS.profile}},
    "dct:publisher": {"@type": "foaf:Agent", "foaf:name": THESIS.authorShort},
    "dcat:contactPoint": {"@type": "vcard:Kind", "vcard:fn": THESIS.authorShort, "vcard:hasEmail": {"@id": CONTACT.mailto}},
    "dct:issued": {"@type": "xsd:date", "@value": version},
    "dct:modified": {"@type": "xsd:dateTime", "@value": meta.built_at},
    "dct:temporal": {"@type": "dct:PeriodOfTime", "dcat:startDate": {"@type": "xsd:date", "@value": "2002-01-01"}, "dcat:endDate": {"@type": "xsd:date", "@value": "2026-12-31"}},
    "dct:license": {"@id": LICENCE.href},
    "dct:rights": {"@type": "dct:RightsStatement", "rdfs:label": {"@language": "en", "@value": `CC BY 4.0 covers ${LICENCE.covers}. ${LICENCE.thirdParty} See ${REPOS.pages}${LICENCE.sourcesPath}.`}},
    "dct:accessRights": {"@id": "http://publications.europa.eu/resource/authority/access-right/PUBLIC"},
    "dcat:theme": [{"@id": "http://publications.europa.eu/resource/authority/data-theme/ECON"}, {"@id": "http://publications.europa.eu/resource/authority/data-theme/INTR"}],
    "dcat:keyword": datapackage.keywords.map((k) => ({"@language": "en", "@value": k})),
    "dcat:landingPage": {"@id": `${site}data/downloads`},
    "dct:isReferencedBy": {"@id": `${site}${THESIS.pdfPath}`},
    "dct:source": sources.map((s) => ({"@id": s.path})),
    "dcat:distribution": files.map((d) => ({
      "@id": `${site}downloads/${d.file}`,
      "@type": "dcat:Distribution",
      "dct:title": {"@language": "en", "@value": `${d.table.title} (${d.format.toUpperCase()})`},
      "dcat:accessURL": {"@id": `${site}data/downloads`},
      "dcat:downloadURL": {"@id": `${site}downloads/${d.file}`},
      "dcat:mediaType": {"@id": d.format === "csv" ? "http://www.iana.org/assignments/media-types/text/csv" : "http://www.iana.org/assignments/media-types/application/vnd.apache.parquet"},
      "dct:format": {"@id": `http://publications.europa.eu/resource/authority/file-type/${d.format === "csv" ? "CSV" : "PARQUET"}`},
      "dcat:byteSize": {"@type": "xsd:nonNegativeInteger", "@value": String(d.bytes)},
      "spdx:checksum": {"@type": "spdx:Checksum", "spdx:algorithm": {"@id": "http://spdx.org/rdf/terms#checksumAlgorithm_sha256"}, "spdx:checksumValue": d.sha256},
      "dct:license": {"@id": LICENCE.href}
    }))
  };
  await writeFile(join(OUT, "dcat.jsonld"), `${JSON.stringify(dcat, null, 2)}\n`);

  // README with the citation, licence and codebook.
  const readme = [
    `# ${datapackage.title}`,
    "",
    `Data by ${THESIS.authorShort}, compiled for the thesis “${THESIS.title}” (${THESIS.type}, ${THESIS.year}) and kept up to date at ${site}.`,
    "",
    `Version ${version} (built ${meta.built_at}).`,
    "",
    "## Coverage",
    "",
    COVERAGE.text,
    "",
    ...(meta.build?.public && meta.build.records_withheld.length ? [
      `This public edition leaves out the operation-level records of ${meta.build.records_withheld.join(", ")}, whose terms do not yet allow them to be republished; the operations files hold the other banks' operations. The country × year × bank and bank × year files, and every total, include all banks' lending. See ${site}${LICENCE.sourcesPath}.`,
      ""
    ] : []),
    "## Contact",
    "",
    `Questions, corrections and ideas: ${THESIS.authorShort}, ${CONTACT.email}.`,
    "",
    "## Licence and citation",
    "",
    `These files are licensed under ${LICENCE.name} (${LICENCE.href}) as far as they are the work of ${THESIS.authorShort}: ${LICENCE.covers}. You may share and adapt that work for any purpose, including commercially, if you credit the source. ${LICENCE.thirdParty} Their terms are set out at ${site}${LICENCE.sourcesPath}; check them before you republish loan-level records.`,
    "",
    "Please cite:",
    "",
    `> ${cite.text}`,
    "",
    `In the text: ${cite.inText} or ${cite.parenthetical}. The thesis itself:`,
    "",
    `> ${cite.thesis.text}`,
    "",
    "## The thesis",
    "",
    `${THESIS.title}, ${THESIS.type.toLowerCase()}, ${THESIS.institution}, ${THESIS.year}: ${thesisFile.file} (PDF, ${THESIS.pages} pages, ${thesisFile.bytes} bytes, SHA-256 ${thesisFile.sha256}).`,
    "",
    `${THESIS.edition} They were appended as an update, so the first ${THESIS.submitted.bytes} bytes of the PDF are the submitted file, unchanged (SHA-256 ${THESIS.submitted.sha256}).`,
    "",
    "## Files",
    "",
    markdownTable(["File", "Rows", "Bytes", "SHA-256"], files.map((d) => [d.file, d.rows, d.bytes, d.sha256])),
    "",
    "CSV files are UTF-8 and comma-separated with a header row; an empty cell means no value. The Parquet files hold the same rows as the CSV files of the same name. Check a download with `sha256sum -c SHA256SUMS`.",
    "",
    "## Codebook",
    "",
    ...TABLES.flatMap((t) => [
      `### ${t.name}`,
      "",
      `${t.title}. ${t.description}`,
      "",
      markdownTable(["Field", "Type", "Description"], t.fields.map((d) => [`\`${d.name}\``, d.type, d.description])),
      ""
    ]),
    "## Method",
    "",
    `See ${site}data/methodology for how the data were collected, priced and checked, and how they differ from the thesis.`,
    ""
  ].join("\n");
  await writeFile(join(OUT, "README.md"), readme);

  const licence = [
    `${datapackage.title}`,
    `Copyright ${THESIS.year} ${THESIS.authorShort}.`,
    "",
    `Licensed under ${LICENCE.name}: ${LICENCE.href}`,
    "",
    `The licence covers the work of ${THESIS.authorShort} in these files: ${LICENCE.covers}.`,
    `${LICENCE.thirdParty} Their terms: ${site}${LICENCE.sourcesPath}`,
    "",
    "Please cite as:",
    cite.text,
    "",
    `In the text: ${cite.inText} or ${cite.parenthetical}.`,
    ""
  ].join("\n");
  await writeFile(join(OUT, "LICENSE.txt"), licence);

  const sums = [];
  for (const name of [...files.map((d) => d.file), "README.md", "datapackage.json", "dcat.jsonld", "LICENSE.txt", thesisFile.file]) {
    sums.push(`${sha256(await readFile(join(OUT, name)))}  ${name}`);
  }
  await writeFile(join(OUT, "SHA256SUMS"), `${sums.join("\n")}\n`);

  const total = files.reduce((s, d) => s + d.bytes, 0);
  console.log(`downloads: ${files.length} data files (${(total / 1e6).toFixed(1)} MB), 5 metadata files and the thesis (${(thesisFile.bytes / 1e6).toFixed(1)} MB) in ${relative(ROOT, OUT)}/`);
  for (const d of files) console.log(`  ${d.file.padEnd(36)} ${String(d.rows).padStart(7)} rows  ${(d.bytes / 1e6).toFixed(2).padStart(6)} MB`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

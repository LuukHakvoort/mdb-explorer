// The downloadable tables and their fields: one definition used by the
// Downloads page, the Methodology page and scripts/build_downloads.js (which
// writes the files, README.md and datapackage.json at build time). Plain
// JavaScript with no imports, so that Node can load it too.

export const PRICED_LAST_YEAR = 2025;
const BANKS = "IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund";
const UNLISTED = "approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above";
const BANK_TOTAL = "bank-wide totals from annual reports, for the banks and years whose reports give no country split (see Methodology), included in the amounts above";
const PRICE_2026 = "Empty for 2026, which has no deflator or PPP value yet.";

const f = (name, type, description) => ({name, type, description});
const bank = f("bank", "string", `Bank: ${BANKS}.`);
const iso3 = f("iso3", "string", "Recipient or member country, ISO 3166-1 alpha-3 (XKX for Kosovo).");
const year = f("year", "integer", "Year (for lending: the approval year).");
const money = (prefix, what) => [
  f(`${prefix}usd_nominal`, "number", `${what} in current US dollars, at the IMF annual average exchange rate of the approval year (amounts the bank reports in dollars are used as reported).`),
  f(`${prefix}usd_2025`, "number", `${what} in constant 2025 US dollars (US GDP deflator, FRED series A191RD3A086NBEA). ${PRICE_2026}`),
  f(`${prefix}ppp_2025`, "number", `${what} in constant 2025 international dollars at the recipient’s purchasing power parity (World Bank GDP at PPP over GDP in US$). Empty for regional operations, for countries without PPP data and for 2026.`)
];

// The flows from the OECD Creditor Reporting System (CRS): MDB disbursements
// and bilateral ODA. The CRS gives them in US dollars; they are deflated and
// put at PPP as the approvals are, not with the DAC's own deflators, so that
// the two compare.
const CRS = "the OECD Creditor Reporting System (CRS)";
const DEBT = "Debt relief (DAC sector 600) is left out: the CRS records a debt forgiven as money disbursed, though nothing is paid out.";
const flowMoney = (prefix, what) => [
  f(`${prefix}usd_nominal`, "number", `${what} in current US dollars, as in ${CRS}.`),
  f(`${prefix}usd_2025`, "number", `${what} in constant 2025 US dollars, deflated as the approvals are (US GDP deflator, FRED series A191RD3A086NBEA), not with the DAC deflators.`),
  f(`${prefix}ppp_2025`, "number", `${what} in constant 2025 international dollars at the recipient’s purchasing power parity, as for the approvals. Empty where there is no single recipient country, and for countries without PPP data.`)
];
const flowIso3 = f("iso3", "string", "Recipient country, ISO 3166-1 alpha-3 (XKX for Kosovo). Empty for amounts booked to a region or to no single country (such as ‘developing countries, unspecified’, where donors book their costs at home), and for four territories outside the site’s country list (Mayotte, Saint Helena, Tokelau, Wallis and Futuna); these count as unallocated.");
const dacStatus = f("dac_status", "string", "DAC when the donor was a member of the OECD Development Assistance Committee that year, non-DAC otherwise. A member counts as non-DAC before the year it joined: Korea 2010; Czechia, Iceland, Poland, the Slovak Republic and Slovenia 2013; Hungary 2016; Lithuania 2022; Estonia 2023.");

export const TABLES = [
  {
    name: "mdb-operations",
    source: "projects",
    level: "loan",
    title: "Operations (one row per loan or other operation)",
    description: "Every operation approved by the banks and other multilateral lenders on this site from 2002 on, as published by the bank, with its amount in nominal, constant-2025 and PPP dollars, its OECD DAC sector and, for the EIB, whether it was inside or outside the EU. Projects still in the banks’ pipeline (not yet approved) are left out. Rows with a record_level are not operations: they hold totals from annual reports.",
    fields: [
      bank,
      f("bank_id", "string", "The collection code’s identifier for the bank (lower case)."),
      f("project_id", "string", "The bank’s own identifier for the operation. The CEB publishes none; its rows use the address of the project page."),
      f("project_name", "string", "Name of the operation as published by the bank."),
      {...iso3, description: "Recipient country, ISO 3166-1 alpha-3 (XKX for Kosovo). Empty for regional and multi-country operations."},
      f("country_text", "string", "Recipient as the bank writes it."),
      f("year", "integer", "Approval year."),
      f("approval_date", "date", "Approval date (YYYY-MM-DD) where the bank gives one; some banks give only the year."),
      f("dac_code", "string", "OECD DAC sector code (three digits)."),
      f("dac_name", "string", "Name of the DAC sector code."),
      f("sector_group", "string", "Sector group used on the site: education, health, water, government, social, transport, energy, finance, production, multisector, programme, humanitarian, other or unallocated."),
      f("dac_inferred", "boolean", "true when the sector was inferred from the operation’s name or description because the bank publishes no sector for it."),
      f("instrument", "string", "loan, grant, guarantee, equity, trade_finance, technical_assistance, other, or unspecified where the bank does not say."),
      f("concessional", "string", "yes, no or blended where the bank says whether the terms are concessional; empty otherwise."),
      f("loan_type", "string", "Sovereign, Non-sovereign or Quasi-sovereign as the thesis coded it, which also counts a public recipient as sovereign and a private one as non-sovereign. Use guarantee and recipient_sector instead."),
      f("guarantee", "string", "Sovereign (lent to a government or under its guarantee) or Non-sovereign; empty where neither the bank nor a rule says (see Methodology)."),
      f("guarantee_basis", "string", "Where the guarantee label comes from: bank field: … (the bank’s own column), bank file: …, bank rule: … or inferred: …."),
      f("recipient_sector", "string", "Public (a government, public body or state-owned entity) or Private (a company, bank, fund or non-profit); empty where not stated."),
      f("recipient_basis", "string", "Where the recipient label comes from, as for guarantee_basis."),
      f("currency", "string", "Currency the bank reports the amount in (ISO 4217). Not always the loan’s own currency: most banks publish US-dollar equivalents."),
      f("amount_original", "number", "Approved amount in that currency."),
      ...money("", "Approved amount"),
      f("usd_conversion", "string", "How the dollar amount was obtained: source-usd (reported in dollars), imf-annual-average (converted), unconverted (no exchange rate yet, as for most non-dollar amounts in 2026) or excluded-currency-suspect (implausible currency or amount, left out of sums)."),
      f("eib_arm", "string", "EIB only: EU when the recipient was an EU member state in the approval year or the operation is booked to an EU-wide grouping; Outside EU otherwise (EIB Global from 2022)."),
      f("status", "string", "Status as published by the bank (for instance Active, Closed, Signed)."),
      f("url", "string", "Address of the operation on the bank’s website."),
      f("record_level", "string", "Empty for an operation. Otherwise what the row holds: bank-year total or country-year total (the approvals an annual report states, for banks that publish no list of operations), or unlisted remainder (the approvals a bank’s annual report shows beyond its list of operations, by country where the report gives countries).")
    ]
  },
  {
    name: "mdb-country-year-bank",
    source: "dyad",
    level: "dyad",
    title: "Country × year × bank (with eligibility)",
    description: "One row per bank, country and year from 2002 to 2026 for every country that was eligible for, or received lending from, the bank: the five eligibility tests, whether the country was eligible, and the lending it received. Years outside a bank’s data coverage have empty lending, never zero.",
    fields: [
      bank, iso3, year,
      f("in_coverage", "boolean", "true when the year is inside the bank’s country data coverage. Outside it lending is unknown, not zero. Banks whose annual reports give only bank-wide totals (EBID, ETDB, BOAD, BSTDB, ICD) have no country coverage: their lending is in mdb-regional-bank-year."),
      f("bank_exists", "integer", "Test A: the bank existed (1) or not (0)."),
      f("member", "integer", "Test B: the country was a borrowing member of the bank (recipient status), 1 or 0; empty if unknown. Shareholding is in mdb-shareholders."),
      f("in_mandate", "integer", "Test C: inside the bank’s mandate area (1/0, empty if unknown)."),
      f("window_ok", "integer", "Test D: the bank’s lending window for the country was open (1/0, empty if unknown)."),
      f("barred", "integer", "Test E: barred by sanctions, arrears or a suspension (1 = barred)."),
      f("eligible", "integer", "1 when all five tests pass, 0 when one fails, empty when a test has no data."),
      f("eligible_strict", "integer", "As eligible, but counting ‘not barred’ only where the absence of a bar is documented; mostly empty."),
      f("member_since", "string", "Year the country joined the bank, where known."),
      f("elig_source", "string", "Source of the eligibility coding."),
      f("elig_note", "string", "Note on the eligibility coding."),
      f("eligibility_basis", "string", "rule (eligible by the tests) or revealed (the bank lent although the tests say not eligible; the thesis keeps these in its eligible sample). Empty otherwise."),
      f("n_operations", "integer", "Operations approved that year (empty outside coverage). Totals from annual reports are not counted."),
      f("n_records", "integer", "Rows behind the amounts: operations, plus totals from annual reports and approvals not listed individually. 0 means no lending (empty outside coverage)."),
      f("n_not_priced", "integer", "Of these, operations whose amount could not be converted to dollars."),
      ...money("", "Lending"),
      ...money("", "Lending").map((d) => ({...d, name: `${d.name}_unlisted`, description: `Of the lending in ${d.name}: ${UNLISTED}. Empty when none.`})),
      f("usd_2025_concessional", "number", "Constant-2025 lending on concessional terms."),
      f("usd_nominal_eib_eu", "number", "EIB only: nominal lending inside the EU."),
      f("usd_2025_eib_eu", "number", "EIB only: constant-2025 lending inside the EU."),
      f("ppp_2025_eib_eu", "number", "EIB only: PPP lending inside the EU."),
      f("eib_arm", "string", "EIB only: EU when the country was an EU member state that year, Outside EU otherwise (EIB Global from 2022). The same rule as eib_arm in mdb-operations, so all of a row’s lending is in one arm.")
    ]
  },
  {
    name: "mdb-regional-bank-year",
    source: "unallocated",
    level: "bank-year",
    title: "Regional and multi-country operations, bank × year",
    description: "Lending that names no single recipient country, per bank and year. Together with mdb-country-year-bank it adds up to mdb-operations.",
    fields: [
      bank, year,
      f("n_operations", "integer", "Operations approved. Totals from annual reports are not counted."),
      f("n_records", "integer", "Rows behind the amounts: operations, plus totals from annual reports and approvals not listed individually."),
      f("n_not_priced", "integer", "Of these, operations whose amount could not be converted to dollars."),
      ...money("", "Lending"),
      ...money("", "Lending").map((d) => ({...d, name: `${d.name}_unlisted`, description: `Of the lending in ${d.name}: ${UNLISTED}. Empty when none.`})),
      ...money("", "Lending").map((d) => ({...d, name: `${d.name}_bank_total`, description: `Of the lending in ${d.name}: ${BANK_TOTAL}. Empty when none.`})),
      f("usd_nominal_eib_eu", "number", "EIB only: nominal lending booked to EU-wide groupings."),
      f("usd_2025_eib_eu", "number", "EIB only: constant-2025 lending booked to EU-wide groupings."),
      f("ppp_2025_eib_eu", "number", "EIB only: PPP lending booked to EU-wide groupings (always empty: PPP needs a single country)."),
      f("n_operations_eib_eu", "integer", "EIB only: of the operations, those booked to EU-wide groupings."),
      f("n_not_priced_eib_eu", "integer", "EIB only: of the operations booked to EU-wide groupings, those whose amount could not be converted to dollars."),
      f("groupings", "string", "The groupings or regions the bank names.")
    ]
  },
  {
    name: "mdb-bank-year",
    source: "bank_year",
    level: "bank-year",
    title: "Bank × year totals",
    description: "Each bank’s total approvals per year: all operations, the regional part, and lending to eligible countries (the thesis view), with the number of eligible and recipient countries.",
    fields: [
      bank, year,
      f("in_coverage", "boolean", "true when the bank’s total approvals are known for the year (its country figures may cover fewer years: see Methodology)."),
      f("n_operations", "integer", "All operations approved (country-allocated and regional). Totals from annual reports are not counted."),
      f("n_records", "integer", "Rows behind the amounts: operations, plus totals from annual reports and approvals not listed individually."),
      f("n_not_priced", "integer", "Of these, operations whose amount could not be converted to dollars."),
      ...money("", "All approvals"),
      f("usd_nominal_unlisted", "number", `Of usd_nominal: ${UNLISTED}.`),
      f("usd_2025_unlisted", "number", `Of usd_2025: ${UNLISTED}. ${PRICE_2026}`),
      f("regional_usd_nominal", "number", "Part of usd_nominal with no single recipient country."),
      f("regional_usd_2025", "number", "Part of usd_2025 with no single recipient country."),
      f("eligible_usd_nominal", "number", "Lending to eligible countries (eligible by the rules or revealed), current US$."),
      f("eligible_usd_2025", "number", `Lending to eligible countries, constant 2025 US$. ${PRICE_2026}`),
      f("eligible_ppp_2025", "number", `Lending to eligible countries, constant 2025 international $. ${PRICE_2026}`),
      f("n_eligible_countries", "integer", "Countries passing all five eligibility tests."),
      f("n_recipient_countries", "integer", "Countries with any lending that year (an operation, or a total from an annual report).")
    ]
  },
  {
    name: "mdb-shareholders",
    source: "membership",
    level: "member-year",
    title: "Shareholders: membership, votes and capital, bank × country × year",
    description: "Each bank’s member countries per year, with their capital and voting shares as published in the bank’s annual reports and financial statements, and the weight the thesis uses.",
    fields: [
      bank, iso3, year,
      f("member", "integer", "1 when the country was a shareholder that year."),
      f("recipient_status", "integer", "1 when the member can borrow from the bank (borrowing member), 0 when it cannot."),
      f("capital_share_pct", "number", "Share of subscribed capital, %."),
      f("voting_power_pct", "number", "Share of votes, % (empty where the bank publishes none)."),
      f("accession_date", "string", "Date or year the country joined."),
      f("imf_group", "string", "IMF country group: advanced or emde (emerging market and developing economy)."),
      f("recipient_placeholder", "boolean", "true where recipient status only mirrors membership for lack of better information."),
      f("weight_pct", "number", "Weight used in the thesis: voting power where published, else capital, carried forward from the latest year with data where a year is missing, %."),
      f("weight_basis", "string", "voting, capital, voting_carried_forward or capital_carried_forward."),
      f("weight_source_year", "integer", "Year the weight comes from."),
      f("sanctioned", "boolean", "true while the bank sanctioned or suspended the country (the eligibility data’s bar events: suspensions and sanctions, not arrears), from the year the measure began through the year before it ended. The site then counts the country as having no influence over the bank’s lending, though it still holds its shares. Not set for the NDB’s hold on new transactions in Russia from 2022, as Russia kept its votes there.")
    ]
  },
  {
    name: "mdb-influence",
    source: "influence",
    level: "member-year",
    title: "Influence: vote weight × bank lending, country × bank × year",
    description: "A shareholder’s weight in a bank times everything the bank approved that year (country-allocated and regional), in each price basis.",
    fields: [
      iso3, bank, year,
      f("weight_pct", "number", "The country’s weight in the bank that year, % (see mdb-shareholders)."),
      f("weight_basis", "string", "Basis of the weight."),
      f("sanctioned", "boolean", "true while the bank sanctioned or suspended the country (see mdb-shareholders); its influence is then 0."),
      f("influence_usd_nominal", "number", "weight_pct / 100 × the bank’s approvals that year, current US$; 0 while sanctioned."),
      f("influence_usd_2025", "number", `The same in constant 2025 US$. ${PRICE_2026}`),
      f("influence_ppp_2025", "number", `The same in constant 2025 international $. ${PRICE_2026}`)
    ]
  },
  {
    name: "mdb-bank-statistics",
    source: "bank_stats",
    level: "bank-year",
    title: "Bank statistics, bank × year",
    description: "Ownership concentration, vote shares of country groups, UN General Assembly ideal points of the shareholders, and lending indicators per bank and year.",
    fields: [
      bank, year,
      f("gini", "number", "Gini coefficient of shareholders’ vote shares (0 = equal; capital shares for CAF and the EIB; AIIB years without published votes use votes computed from its Articles, Art. 28)."),
      f("gini_adj", "number", "Gini × n/(n−1), comparable across banks with few shareholders."),
      f("basis", "string", "Share basis of the Gini: voting, voting (computed, Art. 28) or capital."),
      f("n_members", "integer", "Member countries."),
      f("n_shareholders", "integer", "Members with a positive share on the basis used."),
      f("top_share_pct", "number", "Largest shareholder’s share, %."),
      f("top_shareholder", "string", "Largest shareholder, ISO alpha-3."),
      f("g7_vote_pct", "number", "Share held by the G7 (CAN, FRA, DEU, ITA, JPN, GBR, USA), %."),
      f("emde_vote_pct", "number", "Share held by emerging market and developing economies (IMF groups), %."),
      f("advanced_vote_pct", "number", "Share held by advanced economies (IMF groups), %."),
      f("usd_2025", "number", "Lending to eligible countries, constant 2025 US$. Empty outside the bank’s country data coverage."),
      f("concessional_pct", "number", "Concessional share of that lending, %."),
      f("n_eligible", "integer", "Countries passing all five eligibility tests. Empty before the bank existed."),
      f("n_recipients", "integer", "Countries with any lending that year: an operation, or a total from an annual report. Empty outside the bank’s country data coverage."),
      f("lending_incidence_pct", "number", "Share of eligible countries with any lending that year, %. Empty outside the bank’s country data coverage."),
      f("borrower_vote_pct", "number", "Share of votes held by members the bank can lend to (thesis Table 4), %."),
      f("borrower_vote_unknown_pct", "number", "Share of votes held by members whose borrower status is unknown, %."),
      f("data_error_year", "boolean", "true for the five bank-years with known errors in the source shareholder tables."),
      f("typology", "string", "Governance typology as in the thesis (Ray 2021): creditor-led, core borrower-led or mutual aid-oriented."),
      f("typology_source", "string", "Ray (2021), or assigned in the thesis for the NDB and BADEA."),
      f("ray_governance_type", "string", "Typology as coded in the eligibility data set (the NDB differs from the thesis there)."),
      f("unga_coalition_ip", "number", "Vote-weighted mean UN General Assembly ideal point of the shareholders (Voeten)."),
      f("unga_hegemon_ip", "number", "UN General Assembly ideal point of the largest shareholder.")
    ]
  },
  {
    name: "mdb-cabei-private-sector",
    source: "cabei_private",
    level: "country-year",
    title: "CABEI private-sector approvals, country × year",
    description: "CABEI publishes its private-sector approvals only as totals, not operation by operation; they are kept apart from the other tables.",
    fields: [
      iso3, year,
      f("n", "integer", "Approvals counted."),
      ...money("", "Approved amount")
    ]
  },
  {
    name: "mdb-disbursements",
    source: "disbursements",
    level: "dyad",
    title: "Disbursements, bank × country × year",
    description: `What each bank paid out (gross disbursements, before repayments) per recipient and calendar year, from the bank’s reports to ${CRS}. Disbursements measure something different from approvals and are never added to them. The CRS covers only the countries on the DAC List of ODA Recipients. A bank-year without rows is not covered, not zero: see mdb-disbursement-coverage. ${DEBT}`,
    fields: [
      {...bank, description: "Bank, as in mdb-operations. Only banks whose disbursements a source covers appear."},
      f("eib_arm", "string", "EIB only: Outside EU. The CRS covers only countries on the DAC List of ODA Recipients, none of them an EU member state in the year concerned."),
      flowIso3,
      f("year", "integer", "Calendar year of the disbursement."),
      ...flowMoney("", "Amount disbursed"),
      f("coverage", "string", "covered, or partial where a window of the bank that holds more than 5% of the year’s commitments reports no disbursements (see mdb-disbursement-coverage)."),
      f("source", "string", `Where the amount comes from: crs (${CRS}).`)
    ]
  },
  {
    name: "mdb-disbursement-coverage",
    source: "disbursement_coverage",
    level: "bank-year",
    title: "Disbursement coverage, bank × year",
    description: `For every bank and year that ${CRS} reports, whether it covers the bank’s disbursements, and what it reports.`,
    fields: [
      {...bank, description: "Bank, as in mdb-operations: every bank that reports to the CRS."},
      f("year", "integer", "Calendar year."),
      f("source", "string", "The source judged: crs (the bank’s reports to the CRS)."),
      f("status", "string", "covered (the source reports disbursements for the year), partial (it does, but a window that holds more than 5% of the year’s commitments reports none) or not covered (it reports none, so the bank-year has no rows in mdb-disbursements)."),
      f("note", "string", "Why the year is partial or not covered."),
      f("source_commitment_usd", "number", "Commitments the bank reported to the source for the year, current US$, all recipients, debt relief left out."),
      f("source_disbursement_usd", "number", "Disbursements the bank reported to the source for the year, current US$, all recipients, debt relief left out."),
      f("debt_relief_usd", "number", "Debt relief the source books as disbursed in the year (DAC sector 600), current US$. Left out of both amounts above and of mdb-disbursements."),
      f("windows_reported", "string", "The bank’s windows in the CRS that report disbursements: ODA, other official flows, private sector instruments."),
      f("windows_without_disbursements", "string", "The windows that report commitments but no disbursements.")
    ]
  },
  {
    name: "bilateral-oda",
    source: "bilateral",
    level: "donor-country-year",
    title: "Bilateral ODA, donor × country × year",
    description: `The official development assistance of each country that reports to ${CRS}, per recipient and year: commitments (approved) and gross disbursements (disbursed), which are never added together. Core contributions to multilateral agencies are left out; aid a donor earmarks for a recipient through an agency stays in. ${DEBT}`,
    fields: [
      f("donor_code", "string", "Donor code in the CRS."),
      f("donor", "string", "Donor name as the CRS gives it."),
      dacStatus,
      flowIso3,
      f("year", "integer", "Year, as reported to the CRS."),
      ...flowMoney("approved_", "Commitments"),
      ...flowMoney("disbursed_", "Gross disbursements")
    ]
  },
  {
    name: "bilateral-oda-sectors",
    source: "bilateral_sectors",
    level: "country-year-sector",
    title: "Bilateral ODA by sector, DAC status × country × year × sector group",
    description: "bilateral-oda by sector, with the donors summed by DAC status. The sectors are the CRS purpose codes, grouped as the approvals are.",
    fields: [
      dacStatus,
      flowIso3,
      f("year", "integer", "Year, as reported to the CRS."),
      f("sector_group", "string", "Sector group, as in mdb-operations: other holds administrative costs and refugees in the donor country, unallocated the purposes the CRS leaves unspecified (code 998), and programme holds no debt relief here."),
      ...flowMoney("approved_", "Commitments"),
      ...flowMoney("disbursed_", "Gross disbursements")
    ]
  },
  {
    name: "countries",
    source: "countries",
    level: "country",
    title: "Countries",
    description: "Names and groups of every country in the tables.",
    fields: [
      f("iso3", "string", "ISO 3166-1 alpha-3 (XKX for Kosovo)."),
      f("name", "string", "Name (World Bank spelling)."),
      f("iso_numeric", "string", "ISO 3166-1 numeric code."),
      f("region", "string", "World Bank region."),
      f("income_group", "string", "World Bank income group, latest year."),
      f("income_year", "integer", "Year of that income group."),
      f("eu_member", "boolean", "true for countries that were EU member states at some point from 2002 on."),
      f("eu_from", "integer", "Year of EU accession, for countries that joined after 2002 (empty for earlier members)."),
      f("eu_to", "integer", "Year the country left the EU, where it did (the United Kingdom, 2020).")
    ]
  }
];

export const TABLE_BY_NAME = new Map(TABLES.map((t) => [t.name, t]));

/** CSV header and row order for a table: the codebook's field order. */
export function columns(name) {
  return TABLE_BY_NAME.get(name).fields.map((d) => d.name);
}

// ---------------------------------------------------------------------------
// Writing the files (shared by the Downloads page and scripts/build_downloads.js)

function cell(value, type, name) {
  if (value == null || (typeof value === "number" && !Number.isFinite(value))) return "";
  if (type === "boolean") return value ? "true" : "false";
  if (type === "number") {
    if (Number.isInteger(value)) return String(value);
    const digits = /usd|ppp|amount|influence/.test(name) ? 2 : 6;
    return String(Math.round(value * 10 ** digits) / 10 ** digits);
  }
  return String(value);
}

const quote = (s) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** A table's rows as CSV text: the codebook's columns, header row, empty cell = no value. */
export function toCsv(table, rows) {
  const fields = table.fields;
  const lines = [fields.map((d) => quote(d.name)).join(",")];
  for (const row of rows) lines.push(fields.map((d) => quote(cell(row[d.name], d.type, d.name))).join(","));
  return `${lines.join("\n")}\n`;
}

/** Bank x year totals from the country-year-bank and regional tables. */
export function bankYear(dyad, unallocated, banks) {
  const keyOf = (b, y) => `${b}|${y}`;
  const priced = (y) => (y <= PRICED_LAST_YEAR ? 0 : null);
  const out = new Map();
  const get = (b, y) => {
    const k = keyOf(b, y);
    if (!out.has(k)) {
      const info = banks.find((x) => x.bank === b);
      out.set(k, {
        bank: b, year: y,
        in_coverage: info ? y >= (info.totals_start_year ?? info.coverage_start_year) && y <= (info.totals_end_year ?? info.coverage_end_year) : null,
        n_operations: 0, n_records: 0, n_not_priced: 0, usd_nominal: 0, usd_2025: priced(y), ppp_2025: priced(y),
        usd_nominal_unlisted: 0, usd_2025_unlisted: priced(y),
        regional_usd_nominal: 0, regional_usd_2025: priced(y),
        eligible_usd_nominal: 0, eligible_usd_2025: priced(y), eligible_ppp_2025: priced(y),
        n_eligible_countries: 0, n_recipient_countries: 0
      });
    }
    return out.get(k);
  };
  const add = (r, key, v) => {
    if (v == null) return;
    r[key] = (r[key] ?? 0) + v;
  };
  for (const d of dyad) {
    const r = get(d.bank, d.year);
    r.n_operations += d.n_operations ?? 0;
    r.n_records += d.n_records ?? 0;
    r.n_not_priced += d.n_not_priced ?? 0;
    add(r, "usd_nominal", d.usd_nominal);
    add(r, "usd_2025", d.usd_2025);
    add(r, "ppp_2025", d.ppp_2025);
    add(r, "usd_nominal_unlisted", d.usd_nominal_unlisted);
    add(r, "usd_2025_unlisted", d.usd_2025_unlisted);
    if (d.eligible === 1) r.n_eligible_countries += 1;
    if (d.n_records > 0) r.n_recipient_countries += 1;
    if (d.eligible === 1 || d.eligibility_basis === "revealed") {
      add(r, "eligible_usd_nominal", d.usd_nominal);
      add(r, "eligible_usd_2025", d.usd_2025);
      add(r, "eligible_ppp_2025", d.ppp_2025);
    }
  }
  for (const u of unallocated) {
    const r = get(u.bank, u.year);
    r.n_operations += u.n_operations ?? 0;
    r.n_records += u.n_records ?? 0;
    r.n_not_priced += u.n_not_priced ?? 0;
    add(r, "usd_nominal", u.usd_nominal);
    add(r, "usd_2025", u.usd_2025);
    add(r, "ppp_2025", u.ppp_2025);
    add(r, "usd_nominal_unlisted", u.usd_nominal_unlisted);
    add(r, "usd_2025_unlisted", u.usd_2025_unlisted);
    add(r, "regional_usd_nominal", u.usd_nominal);
    add(r, "regional_usd_2025", u.usd_2025);
  }
  const order = new Map(banks.map((b, i) => [b.bank, i]));
  return [...out.values()]
    .filter((r) => r.n_records > 0 || r.in_coverage)
    .sort((a, b) => order.get(a.bank) - order.get(b.bank) || a.year - b.year);
}

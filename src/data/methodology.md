---
title: Methodology
---

```js
import {getMeta, getBanks, getThesis, getSectors, getDonors, load, inEligibleView} from "../components/data.js";
import {count, share, money, dateLong, andList, yearSpan, PARTIAL_YEAR_NOTE} from "../components/format.js";
import {dataTable} from "../components/grapher.js";
import {COVERAGE, REPOS} from "../components/site.js";
```

```js
const [meta, banks, thesis, sectorGroups] = await Promise.all([getMeta(), getBanks(), getThesis(), getSectors()]);
```

# Methodology

How the data on this site are collected, priced, classified and checked, and how they differ from the thesis. This page describes the version of the data built on ${dateLong(meta.built_at)}. The code for every step is public: see [Versions and refresh](#versions-and-refresh).

<div class="note" label="Not every MDB">${COVERAGE.text}</div>

## What is counted

- **Operations.** One row is one financing approved by a bank, as the bank lists it: a loan, grant, technical-assistance operation, guarantee, equity investment or trade-finance line. BADEA publishes no list of operations, only approval totals per country and year.
- **Totals from annual reports.** Eight banks publish neither a list of operations nor a data file: BSTDB, ETDB, EADB, BOAD, EBID, BDEAC, the Eurasian Development Bank (EDB) and the Islamic Corporation for the Development of the Private Sector (ICD). For them the site uses the approvals that each annual report states for the year, by country where the report gives countries (EADB, BDEAC in 2025, and the EDB from 2019 to 2022). These totals count in the amounts, not in the number of operations.
  - The EDB reports what it signs, not what it approves: to 2017 the new projects added to its portfolio, and from 2018 its “annual investment value”, which also counts increases to earlier loans. Its website does not answer, so its reports were read from copies in the Internet Archive’s Wayback Machine, and 2024 comes from its Russian-language sustainability report, as the only copies of the English annual report are cut short.
  - The ICD’s reports counted in Hijri years until 1436H (2015). Its figures start in 2014, the first calendar year a later report restates, and earlier years are left out.
- **Approvals not listed individually.** The lists of CAF, the CDB, BADEA and FONPLATA add up to less than the approvals in their own annual reports. In 2022, for example, BADEA’s list holds $52 million and its report $2.0 billion. For these four banks each year’s difference is added as approvals not listed individually: by country where the report names countries (CAF and FONPLATA), and otherwise as lending to no single country. Nothing is added where a bank’s list exceeds its report. These amounts have no sector, guarantee or recipient, and they count in the amounts, not in the number of operations. CAF’s reports from 2024 on restate its approvals since 2020 without renewed credit lines, so its totals before and after 2020 are not quite comparable. The comparison with the thesis below leaves these amounts out.
- **FONPLATA.** Its IATI file leaves out most of its loans before 2011, some loans it later cancelled, and all its loans without a sovereign guarantee. In 2004, for example, it holds $22 million of the $122.5 million approved. The site adds the difference by country from 2002; for 2002, which has no annual report online, it uses the list of approved loans in the 2013 report. FONPLATA’s reports count a loan made in stages one stage at a time, in the year each stage is approved, while the file lists the whole loan once. Those loans count in the year the file dates them, and only loans missing from the file are added, so no stage counts twice. FONPLATA’s 2024 therefore shows $1.3 billion against the $765 million in its report: the file holds every stage of five loans made in stages, among them a $300 million loan to Uruguay whose first stage, $150 million, the report counts in 2023. FONPLATA approved no loans in 2009 or 2010, during an institutional reform, so those years show no lending.
- **Approved operations only.** Each operation is dated by its approval, or by its commitment where a bank publishes no approval date. Projects that a bank lists as proposed or in preparation are left out, and so are records without a date.
- **Countries.** An operation with a single recipient country counts for that country. Regional and multi-country operations count in each bank’s totals, but in no country’s figures.
- **Regions.** Charts by region use the World Bank’s current regions, which put Afghanistan and Pakistan with the Middle East and North Africa. Places the World Bank leaves out go with their neighbours: Anguilla and Montserrat with Latin America and the Caribbean, the Cook Islands and Niue with East Asia and the Pacific. Totals from annual reports, and approvals not listed individually, that name no country show there as “not split by country”, apart from regional operations.
- **Biggest lender.** A country’s biggest lender is the bank that approved the most for it over the years chosen, or in one year, counting single-country lending inside each bank’s coverage. A tie goes to the bank listed first.
- **Coverage.** Each bank’s data are treated as complete for the years in the table below. Outside those years its lending is unknown, not zero.

```js
const kinds = meta.counts;
display(html`<p>At the latest refresh, ${count(kinds.collected)} records were collected. Of these, ${count(kinds.pipeline_dropped)} are projects not yet approved and ${count(kinds.undated_dropped)} have no date, which leaves ${count(kinds.kept)} records: ${count(kinds.operations)} operations, ${count(kinds.report_totals)} totals from annual reports and ${count(kinds.unlisted_remainders)} amounts of approvals not listed individually. The multilateral development banks account for ${count(meta.headline.n_operations)} of the operations, ${count(meta.headline.n_operations_country)} of them with a single recipient country.</p>`);
```

## Coverage by bank

```js
const built = new Date(meta.built_at);
const coverageRows = banks.map((b) => ({...b, ...meta.vintage[b.bank]}));
const buckets = (d) => d.count_unit === "aggregate-buckets";
const reported = (d) => d.count_unit === "reported-totals";
const detail = (d) => {
  const byCountry = d.country_total_years === d.n_years ? "Country totals" : d.country_total_years ? "Yearly totals, partly by country," : "Yearly totals";
  const kind = reported(d) ? `${byCountry} from annual reports`
    : buckets(d) ? "Country totals" : "Operations";
  return d.report_topup ? `${kind}, topped up to annual reports` : kind;
};
const yearsCovered = (d) => {
  const totals = yearSpan(d.totals_start_year, d.totals_end_year);
  if (d.coverage_start_year == null) return `${totals} (none by country)`;
  const countries = yearSpan(d.coverage_start_year, d.coverage_end_year);
  return totals === countries ? totals : `${totals} (by country ${countries})`;
};
const noCountry = coverageRows.filter((d) => d.coverage_start_year == null && d.totals_start_year != null).map((d) => d.bank);
display(dataTable(coverageRows, [
  {key: "bank", label: "Bank"},
  {key: "name", label: "Name"},
  {key: "count_unit", label: "Detail", format: (v, d) => detail(d)},
  {key: "totals_start_year", label: "Years covered", format: (v, d) => yearsCovered(d)},
  {key: "n_operations", label: "Operations", num: true, format: (v, d) => (reported(d) ? "–" : buckets(d) ? `${count(v)} country-year totals` : count(v))},
  {key: "usd_nominal_unlisted", label: "Not listed individually", num: true, format: (v) => (v ? money(v, "usd_nominal") : "–")},
  {key: "latest_approval_date", label: "Latest approval", format: (v, d) => (buckets(d) || reported(d) ? String(d.last_year) : v ? dateLong(v) : `${d.last_year} (years only)`)},
  {key: "thesis_sample", label: "In the thesis", format: (v) => (v ? "Yes" : "No, added")}
], {caption: "Coverage of each bank in this version of the data"}));
const ended = coverageRows.filter((d) => d.totals_end_year < meta.years[1]);
const lagging = coverageRows
  .filter((d) => d.latest_approval_date && !reported(d) && d.totals_end_year >= meta.years[1] && (built - new Date(d.latest_approval_date)) / 864e5 > 90)
  .sort((a, b) => d3.ascending(a.latest_approval_date, b.latest_approval_date));
display(html`<p class="note-inline">Years covered are the years in which a bank’s total approvals are known. Where its figures by country cover fewer years, those follow “by country”: in the other years its lending counts in its totals, but in no country’s figures.${noCountry.length ? ` ${andList(noCountry)} give no figures by country at all.` : ""} “Not listed individually” is the amount topped up to the annual reports, in current US dollars. The latest approval is the most recent approval date among a bank’s operations, or the commitment date where a bank publishes none.${ended.length ? ` Coverage ends in ${andList(ended.map((d) => `${d.totals_end_year} for ${d.bank}`))}.` : ""}${lagging.length ? ` The latest approvals from ${andList(lagging.map((d) => `${d.bank} (${dateLong(d.latest_approval_date)})`))} are more than three months older than this version of the data, so their most recent figures are probably incomplete.` : ""}</p>`);
```

## Banks not covered

Two of the 28 banks that Ray (2021) counts are not on the site. Neither publishes its lending in a form that can be collected and checked year by year, so their lending is in none of the site’s totals.

- **International Investment Bank (IIB).** Its annual reports describe the loan portfolio at the end of each year, not the loans approved during it. Its EU members left it in 2022 and 2023, and it has been under US sanctions since April 2023.
- **Trade and Development Bank (TDB).** Its reports give project approvals in some years and disbursements in others, and trade finance, most of its lending, only as balances outstanding, so they yield no consistent yearly series. Its IATI file holds a single activity.

## Prices

Every chart can show three price bases:

- **Nominal US dollars.** Amounts a bank reports in dollars are used as reported. Other currencies are converted at the IMF’s annual average exchange rate for the year of approval.
- **Constant 2025 US dollars.** Nominal amounts deflated with the US GDP implicit price deflator (U.S. Bureau of Economic Analysis, FRED series A191RD3A086NBEA), rebased to 2025.
- **Constant 2025 international dollars (PPP).** The nominal amount divided by the recipient’s price level in the year of approval, then deflated as above. The price level is the World Bank’s GDP in current US dollars over its GDP in current PPP international dollars (WDI series NY.GDP.MKTP.CD and NY.GDP.MKTP.PP.CD). This measure shows what an operation buys in the country that receives it. Regional operations and countries without PPP data have no PPP value.

```js
const retrieved = d3.max(Object.values(meta.reference_series ?? {}), (d) => d.retrieved_at);
display(html`<p>Constant-dollar and PPP figures end in ${meta.priced_last_year}, because the deflator and the PPP series have no later values yet. ${PARTIAL_YEAR_NOTE} In all, ${count(meta.headline.n_not_priced)} operations are not priced: almost all are 2026 operations waiting for an exchange rate, and a handful report a currency that looks wrong, so they are left out of the sums. A few operations are published without an amount; they count as operations but add nothing to the sums.${retrieved ? ` The exchange rates, the deflator and the PPP series were last retrieved on ${dateLong(retrieved)}.` : ""}</p>`);
```

## Sectors

```js
const sectors = await load("sector_cy");
const nOps = d3.sum(sectors, (d) => d.n_operations);
const inferred = d3.sum(sectors, (d) => d.n_inferred) / nOps;
const unallocated = d3.sum(sectors.filter((d) => d.sector_group === "unallocated"), (d) => d.n_operations) / nOps;
display(html`<ul>
  <li>Each operation is given an OECD DAC sector: the three-digit level of the purpose codes in the OECD’s Creditor Reporting System. Where a bank publishes a DAC code or a sector name of its own, a mapping table for that bank translates it.</li>
  <li>Some operations come without a usable sector: blank sectors at IsDB and IDB, catch-alls such as the EIB’s “Services” and the AIIB’s “Other”, and every CEB operation, because the CEB publishes only cross-cutting themes. For these, keyword rules in English, Spanish and French read the sector from the operation’s own name and description, and the operation is flagged as inferred (<code>dac_inferred</code> in the downloads). This applies to ${share(inferred)} of operations.</li>
  <li>An operation whose texts name no sector gets code 998, unallocated or unspecified, never a guess: ${share(unallocated)} of operations. Totals from annual reports and approvals not listed individually come without a sector, so they are unallocated too.</li>
  <li>The charts group the codes into ${sectorGroups.length} sector groups:</li>
</ul>`);
display(dataTable(sectorGroups, [
  {key: "group_name", label: "Sector group"},
  {key: "dac_codes", label: "DAC codes", format: (v) => v.join(", ")}
], {caption: "Sector groups and the DAC codes in each"}));
```

## Guarantee and recipient

Two filters on the charts split lending another way:

- **Guarantee.** *Sovereign*: lent to a member government, or under a government’s guarantee. *Non-sovereign*: lent without one, to companies, banks and funds, and to public bodies that borrow on their own credit.
- **Recipient.** *Public*: a government, a public body or a state-owned entity. *Private*: a company, bank, fund or non-profit organisation.

Each operation’s labels come from the first of these that applies, and the downloads say which one (<code>guarantee_basis</code>, <code>recipient_basis</code>):

1. **The bank’s own field.** For the guarantee, these are:
   - the AfDB’s *sovereign* and *non_sovereign* flags;
   - the ADB’s *Financing* column, and its Statement of Loans, which lists sovereign loans;
   - the IDB’s lending type (*Sovereign Guaranteed*, *Non-Sovereign Guaranteed*);
   - the AIIB’s and the NDB’s financing type;
   - CABEI’s *Soberano / No Soberano*.

   For the recipient, these are the EBRD’s portfolio class (*Private* or *State*), CABEI’s institutional sector (*Público*, *Privado*) and the IDB’s *Private Sector Loan* modality. The words “public” and “private” label the recipient only, never the guarantee.
2. **The bank’s rule.** The IBRD and IDA lend only to governments or under their guarantee (Articles of Agreement), so their operations are sovereign and public.
3. **One split implies the other.**
   - A sovereign-guaranteed operation goes to a government or a public body. Two kinds stay unlabelled: the IDB’s technical cooperation grants, which failed the hand check below, and the few ADB projects listed as sovereign but carrying a private-sector loan.
   - A private recipient borrows without a sovereign guarantee.
   - A public recipient implies nothing about the guarantee, and a non-sovereign operation implies nothing about the recipient.

Where none applies, the label stays empty (“not stated”): it is never guessed from a project’s name. IATI’s implementing-organisation type is not used: it names who carries out the work, not who borrows, and it mislabels some operations.

A filtered chart leaves out the lending that states no label, and its note says how much that is. A chart by bank also leaves out a bank when none of its lending in view carries the selected label but some of it states none: its lending under the filter is unknown, not zero. The table shows how far each label reaches, as a share of each bank’s approved lending from ${meta.years[0]} to ${meta.priced_last_year} at constant 2025 prices.

```js
const splitRows = banks.map((b) => {
  const s = meta.splits?.[b.bank];
  const part = (split) => {
    const usd = s?.[split]?.usd_2025 ?? {};
    const total = d3.sum(Object.values(usd));
    const stated = total - (usd[""] ?? 0);
    return {total, stated, usd};
  };
  const g = part("guarantee");
  const r = part("recipient_sector");
  const basis = (split) => {
    const n = s?.[split]?.basis_n ?? {};
    const order = Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    return order.length ? order.join(", ") : "–";
  };
  return {
    bank: b.bank,
    guarantee_stated: g.total ? g.stated / g.total : null,
    sovereign: g.stated ? (g.usd.Sovereign ?? 0) / g.stated : null,
    guarantee_basis: basis("guarantee"),
    recipient_stated: r.total ? r.stated / r.total : null,
    private: r.stated ? (r.usd.Private ?? 0) / r.stated : null,
    recipient_basis: basis("recipient_sector")
  };
});
const pctOrDash = (v) => (v == null ? "–" : v > 0 && v < 0.005 ? "<1%" : share(v, 0));
display(dataTable(splitRows, [
  {key: "bank", label: "Bank"},
  {key: "guarantee_stated", label: "Guarantee stated", num: true, format: pctOrDash},
  {key: "sovereign", label: "of which sovereign", num: true, format: pctOrDash},
  {key: "guarantee_basis", label: "From"},
  {key: "recipient_stated", label: "Recipient stated", num: true, format: pctOrDash},
  {key: "private", label: "of which private", num: true, format: pctOrDash},
  {key: "recipient_basis", label: "From"}
], {caption: "How far the guarantee and recipient labels reach, per bank"}));
```

**Hand checks.** Each inference was checked by hand on 20 of the operations it labels, per bank, drawn at random. The evidence was the bank’s own record of who carries out the operation where it gives one (the ADB’s executing agency, CABEI’s client), and otherwise the operation’s name and objective. An inference is used only where at least 19 of the 20 agreed. For the IDB’s technical cooperation grants, only 15 of 20 clearly went to a public body: the IDB names no executing agency, and several fund research centres or community programmes. Their recipient stays unstated. The checked operations, with the reason for each judgement, are listed in the scraper’s <code>docs/split_checks.csv</code>.

```js
const checkRows = (meta.split_checks ?? []).map((c) => ({
  bank: c.bank,
  rule: c.rule[0].toUpperCase() + c.rule.slice(1),
  sampled: c.sampled,
  agreed: c.agreed,
  kept: c.kept ? "Yes" : "No: left unstated"
}));
display(checkRows.length
  ? dataTable(checkRows, [
      {key: "bank", label: "Bank"},
      {key: "rule", label: "Inference"},
      {key: "sampled", label: "Checked", num: true},
      {key: "agreed", label: "Agreed", num: true},
      {key: "kept", label: "In use"}
    ], {caption: "Hand checks of the inferred labels"})
  : html`<p class="note">The hand checks are not in this build.</p>`);
```

## Eligibility and membership

For each bank, country and year, five tests decide whether the country could borrow:

- **A.** The bank existed.
- **B.** The country was a borrowing member: it had recipient status.
- **C.** The country was inside the bank’s mandate area.
- **D.** The bank’s lending window for the country was open.
- **E.** The country was not barred by sanctions, arrears or a suspension.

A country is eligible in a year when all five tests pass, and not known when a test has no data. When a bank approved an operation for a country that the tests mark as not eligible or not known, the thesis keeps that country-year in its eligible sample (“revealed” eligibility), and so does the site.

The **loans view** counts all lending. The **eligible view** counts lending to eligible country-years, as the thesis does, and also shows the eligible countries that received nothing.

Test B is recipient status, not shareholding: shareholders that cannot borrow, such as most donor countries, show as “Shareholder, not a borrower”. The tests are coded from each bank’s Articles of Agreement, membership lists, annual reports and financial statements, and every judgement call is logged in the [eligibility code’s decision log](https://github.com/LuukHakvoort/mdb_eligibility-public/blob/main/docs/coding_decisions.md).

Beyond the thesis’s fourteen banks, the tests are coded the same way for thirteen more development banks (IFC, IDB Invest, FONPLATA, the CEB, the NIB, BSTDB, ETDB, EADB, BOAD, EBID, BDEAC, the EDB and the ICD) and for three of the four other multilateral lenders (MIGA, IFAD and the Arab Fund). Every bank’s rules are in the decision log. Those that differ most from the thesis banks’, from their own texts:

- **IFC** finances projects in developing member countries, and **MIGA** guarantees investments only in developing members (its Convention, Article 14). The World Bank Group’s list of industrialized members is MIGA’s, so its 28 such members are not recipients of either, each from the year MIGA classed it so (Slovenia 2005, the Czech Republic 2006, Estonia 2021, Latvia and Lithuania 2022).
- **IFAD** finances developing member states. Its List A members declare themselves ineligible, so they are not recipients.
- **IDB Invest** serves its 26 borrowing members in Latin America and the Caribbean, the same as the IDB.
- **The Arab Fund** lends to its members, the 22 states of the Arab League. Its annual reports show the Comoros joining in 2014, Somalia's membership suspended since 1993, and Syria's suspended at the League's request; Syria is barred from 2012 to 2022, between the League's suspension and its readmission.
- **The OPEC Fund** lends to developing countries that are *not* its members. There is no list to test that against, so its recipients count through its lending alone. Its thirteen members and their shares, from its financial statements, are on the shareholder pages.
- **The EDB** lends to its member states, which joined between 2006 and 2025: Russia and Kazakhstan, then Armenia, Tajikistan, Belarus, Kyrgyzstan and, in April 2025, Uzbekistan. Its loans to India and to Uzbekistan in 2022, before Uzbekistan joined, count through its lending alone. Votes follow paid-in capital, one vote for each paid-in share, so the EDB’s vote weights are paid-in shares. While capital was still being paid in, Kazakhstan held just over half the votes (end of 2007). Since 2023, Russia’s 61% of the capital has carried 45% of the votes. Shares for 2025 are not yet available.
- **The ICD** finances private enterprises in its member countries, which must be members of the Islamic Development Bank. Membership comes from the member lists in its annual reports. As for the IsDB, each Hijri year counts as the calendar year whose 31 December is nearest its end. The reports for 2006, 2008 and 2010 could not be found. Seven countries joined in those gaps: Gabon, Albania, Chad, Côte d’Ivoire, Nigeria, Morocco and Türkiye. Their eligibility is not known until the first year a list names them. Togo is not known until 2019: the 2016 list names it, but the 2017 and 2018 lists leave it out. The ICD publishes no shares by member, so it has no vote weights.

## Shareholders, influence and bank statistics

- **Vote weights.** A country’s weight in a bank is its share of voting power where the bank publishes one, and otherwise its share of capital. CAF is always weighted by capital, because its only published “voting” figure is a share of Board seats. A year without a published shareholder table takes the latest earlier year, but never past a year in which the country left the bank. In the EBRD, country weights add up to 93–96%, because the European Union and the EIB are shareholders too. In the OPEC Fund, members’ weights add up to about 97% from 2019: Qatar left on 1 July 2019 but still holds its shares. The OPEC Fund’s members have no voting power to weight by, because each has one vote, so their weights are capital shares.
- **Influence.** A country’s influence on a bank in a year is its vote weight times everything the bank lent that year, regional operations included. The site adds this up across banks.
- **Sanctioned shareholders.** A shareholder that its bank has sanctioned, or whose operations the bank has suspended, has no influence from the year the measure began through the year before it ended. That first year already counts, unlike in test E, which bars a country only from the first full year of a measure. This applies to Russia at the EBRD from 2014, when the EBRD stopped new investment there. It applies from 2022 to Belarus at the EBRD, Russia and Belarus at the IBRD, and Russia at IDA, and from 2021 to Afghanistan and Myanmar at IDA. These countries still hold their shares and votes, and their weight is not passed on to the other shareholders, so in those years the countries’ influence adds up to less than the bank lent. The NDB is the exception: it put new transactions in Russia on hold in 2022, but Russia, a founder with about 19% of the votes, kept its seat and its votes, so it keeps its influence there. Arrears do not count as a sanction. The Arab Fund’s suspensions of Somalia and Syria change nothing here, because it publishes no shares.
- **Gini.** The Gini coefficient of shareholders’ voting power, or of their capital where published votes cover less than 90% of the total (always capital for CAF). For AIIB years without published voting power, votes are computed with the formula in Article 28 of its Articles of Agreement. The adjusted Gini multiplies the Gini by n/(n−1), where n is the number of shareholders, so that banks with few shareholders can be compared with the rest.
- **Borrower vote share.** The share of votes held by members that could borrow, inside the bank’s mandate area and with an open lending window, whether or not they borrowed that year (thesis Table 4).
- **Typology.** Following the thesis, banks are classed as creditor-led, core borrower-led or mutual aid-oriented after Ray (2021). BADEA and the NDB are classed as in the thesis, as creditor-led and mutual aid-oriented. Banks added after the thesis have no class.

## EIB and EIB Global

An EIB operation counts as inside the EU when its recipient country was an EU member state in the year of approval, or when the EIB books it to an EU-wide grouping. Everything else counts as outside the EU. Since January 2022 that lending has been run by EIB Global; before 2022 it ran under the EIB’s external mandates, and the site shows it with EIB Global for comparison.

## Disbursements and bilateral aid

```js
const [disbCoverage, disbRows, donors] = await Promise.all([load("disbursement_coverage"), load("disbursements"), getDonors()]);
const flows = meta.flows;
const flowSpan = yearSpan(...flows.years);
// Years as runs: 2002–2009, 2011.
const runs = (years) => d3.sort(years).reduce((out, y) => {
  const last = out.at(-1);
  if (last && y === last[1] + 1) last[1] = y;
  else out.push([y, y]);
  return out;
}, []).map(([a, b]) => yearSpan(a, b)).join(", ");
const yearsOf = (bank, statuses) => disbCoverage.filter((c) => c.bank === bank && statuses.includes(c.status)).map((c) => c.year);
const reporting = banks.filter((b) => disbCoverage.some((c) => c.bank === b.bank));
const crsRows = reporting.map((b) => ({
  bank: b.bank,
  disbursed: runs(yearsOf(b.bank, ["covered", "partial"])) || "none",
  partial: runs(yearsOf(b.bank, ["partial"])),
  commitments: runs(yearsOf(b.bank, ["not covered"]))
}));
// MIGA issues guarantees, so it has nothing to disburse.
const silent = banks.filter((b) => !reporting.includes(b) && b.bank !== "MIGA").map((b) => b.bank);
const negatives = disbRows.filter((d) => d.usd_nominal < 0);
const debt = flows.debt_relief_left_out;
const debtBilateral = d3.sum(debt.bilateral, (d) => d.disbursed_usd_nominal);
const idaDebt2006 = disbCoverage.find((c) => c.bank === "IDA" && c.year === 2006);
const neverDac = donors.filter((d) => d.dac_member_from == null).length;
```

Two pages put the banks’ approvals next to other flows: [Approved and disbursed](../explorer/disbursements) compares what the banks approve with what they pay out, and [MDBs and bilateral donors](../explorer/bilateral) compares their lending with the aid that governments give directly. The [overview](../explorer/), the [country profile](../explorer/country) and the [globe](../explorer/globe) can show disbursements in place of approvals too (Measure: Disbursed). All of them draw on the OECD’s Creditor Reporting System (CRS), whose bulk files are read for ${flowSpan}.

- **Approved and disbursed.** Approved is what is committed in a year: for the banks, their approvals, as everywhere else on the site; for governments, their commitments in the CRS. Disbursed is the money paid out in a calendar year, gross, before repayments. A year’s disbursements mostly pay for operations approved in earlier years, and some approvals are cancelled before they are paid out, so the two measures are kept apart and never added together, as in the research on World Bank lending (Kilby 2013; Kersting and Kilby 2016). Net flows, after repayments, are left out, as the banks do not report their repayments consistently.
- **The banks’ disbursements.** For each bank and year the site takes the first source that has them: the bank’s own data, its IATI files, its reports to the CRS, or the total in its annual report. So far only the CRS is read. A bank-year is *covered* when the bank reported disbursements for it, *partial* when a window holding more than 5% of the year’s commitments in the CRS (ODA, other official flows or private sector instruments) reported none, and *not covered* when it reported no disbursements at all. A year that is not covered is left blank, never counted as zero. The table below shows the years for each bank that reports to the CRS.
- **Which countries.** The CRS records only the countries on the DAC List of ODA Recipients of each year. Lending to other countries, among them the EIB’s lending inside the EU, has no disbursements here, so both pages count the banks’ approvals for the same countries and years. Amounts booked to a region or to several countries count in neither comparison.
- **Debt relief.** The CRS records a debt forgiven (DAC sector 600: forgiveness, rescheduling and the like) as money disbursed, though nothing is paid out. The site leaves debt relief out of both measures, for the banks and for governments: ${money(debt.mdb_disbursed_usd.IDA, "usd_nominal")} for IDA, ${money(debt.mdb_disbursed_usd.AfDB, "usd_nominal")} for the AfDB and ${money(debtBilateral, "usd_nominal")} of bilateral aid disbursed in ${flowSpan}, in current dollars. Much of it fell in 2006, when the Multilateral Debt Relief Initiative took effect: ${idaDebt2006 ? `IDA reported ${money(idaDebt2006.source_disbursement_usd + idaDebt2006.debt_relief_usd, "usd_nominal")} as disbursed that year, of which ${money(idaDebt2006.debt_relief_usd, "usd_nominal")} was debt relief` : "four fifths of what IDA reported as disbursed that year was debt relief"}.
- **Negative amounts.** ${count(negatives.length)} bank-country-years show a negative disbursement, ${money(-d3.sum(negatives, (d) => d.usd_nominal), "usd_nominal")} in all: money returned to the bank, or an earlier figure corrected. They are kept as reported.
- **Bilateral aid.** The governments are the ${count(flows.n_donors)} countries that report official development assistance (ODA) to the CRS; three multilateral agencies that the CRS lists among them (the Nordic Development Fund, UNEP and the Global Environment Facility) are left out. Only ODA counts, not the other official flows. A government’s core contributions to multilateral agencies are left out as well, since what those agencies spend is their own flow, and the MDBs’ part of it is on the site already; aid it earmarks for a recipient through an agency stays in. ODA booked to a region, or to “developing countries, unspecified”, where governments also book their costs at home such as for refugees and administration, counts as not allocated to a country.
- **DAC and non-DAC donors.** A government counts as a DAC donor from the year it joined the OECD’s Development Assistance Committee, and as a non-DAC donor before then, as in Dreher, Nunnenkamp and Thiele (2011). The members that joined after 2002 are Korea (2010); Czechia, Iceland, Poland, the Slovak Republic and Slovenia (2013); Hungary (2016); Lithuania (2022); and Estonia (2023). In ${flows.years[1]}, ${count(flows.n_dac_donors_last_year)} of the governments in the data were DAC members; ${count(neverDac)} were never members.
- **Prices.** The CRS gives amounts in current US dollars. The site deflates them and puts them at PPP as it does the approvals (see [Prices](#prices)), not with the DAC’s own deflators, so that the banks’ and the governments’ figures compare.
- **Not yet included.** China’s development finance, from AidData’s Global Chinese Development Finance data (commitments only); the OECD’s estimates for countries that do not report to it, such as India, Brazil and South Africa; and the banks’ own disbursement data, IATI files and annual reports.

```js
display(dataTable(crsRows, [
  {key: "bank", label: "Bank"},
  {key: "disbursed", label: "Disbursements reported"},
  {key: "partial", label: "Of which partial"},
  {key: "commitments", label: "Commitments only"}
], {caption: `Disbursements in the CRS, by bank and year (${flowSpan})`}));
display(html`<p class="note-inline">Years not listed have no CRS reports from the bank. ${silent.length ? `The other banks on the site do not report to the CRS: ${andList(silent)}.` : ""} MIGA issues guarantees, so it has nothing to disburse.</p>`);
```

## How the data differ from the thesis

The thesis used the data as collected in September 2026. The site refreshes them from the banks’ own sources, adds banks that the thesis did not cover, and counts approved operations only, so its figures differ.

**Operations.** At the refresh of 26–27 December 2026:

| Step | Records |
|---|---:|
| Thesis data, 14 banks, 2002–2026 | 61,014 |
| More records dated 2026 | +501 |
| Changes in 2002–2025, almost all at IsDB | −400 |
| Fewer records without a year | −23 |
| CEB, added as a fifteenth bank | +967 |
| **Collected** | **62,059** |
| Projects not yet approved | −1,267 |
| Records without a date | −30 |
| **Shown on the site** | **60,762** |

The thesis gives the size of its collection as 61,015 (pp. 8 and 20): the number of lines in the data file, including its header row. Of the 61,014 records, 59,204 are dated 2002–2025, 873 are dated 2026 and 937 have no date. The change at IsDB is not lost lending. ITFC, IsDB’s trade-finance arm, republished its data in the third quarter of 2026 with each operation’s tranches folded into one record, so 1,282 tranche records became 959 operations with the same amounts.

**ADB in 2026.** ADB’s official project file is dated 27 January 2026, so it still lists operations approved after that date as proposed. Where ADB’s IATI files show such an operation committed after 27 January, the site counts it as approved in 2026 (19 operations). Operations that ADB has approved but not yet signed stay missing until it publishes a newer file, so ADB’s 2026 figures are too low.

**IDB credit lines.** The IDB’s project list includes about 300 “containers”: conditional credit lines (CCLIPs) and multiphase programmes. A container’s amount is the ceiling for loans the IDB approves under it later, and each of those loans is listed as well, with its own amount. The thesis counted both, so its IDB lending is about a fifth too high. For example, Brazil’s PROFISCO III line of $2 billion (2025) is followed by ten state loans of $30–278 million each. Since 27 December 2026 the site keeps containers as records without an amount. The IDB’s yearly totals then match its own reports: $11.4 billion approved in 2008 against the $11.2 billion it reported, where the containers would have added another $13.7 billion. The same refresh moved the IDB to its CC BY dataset on data.iadb.org, which runs to December 2026, and fills EBRD lending after its annual workbook (which ends on 31 December 2025) from the EBRD’s IATI file.

**Lending.** In the thesis sample (the eligible view, 2002–2025, constant 2025 US dollars, fourteen banks), without the approvals not listed individually, which were not in the thesis data:

```js
const dyad = await load("dyad");
const siteSum = d3.rollup(dyad.filter((d) => d.year >= 2002 && d.year <= 2025 && inEligibleView(d)), (v) => d3.sum(v, (d) => (d.usd_2025 ?? 0) - (d.usd_2025_unlisted ?? 0)), (d) => d.bank);
const lendingRows = banks.filter((b) => b.thesis_sample).map((b) => {
  const was = thesis.banks[b.bank]?.usd_2025;
  const now = siteSum.get(b.bank) ?? 0;
  return {bank: b.bank, was, now, diff: now - was, pct: (100 * (now - was)) / was};
}).sort((a, b) => a.diff - b.diff);
const totalWas = d3.sum(lendingRows, (d) => d.was), totalNow = d3.sum(lendingRows, (d) => d.now);
lendingRows.push({bank: "All fourteen", was: totalWas, now: totalNow, diff: totalNow - totalWas, pct: (100 * (totalNow - totalWas)) / totalWas});
const millions = (v) => count(Math.round(v / 1e6));
const signed = (v) => `${v >= 0 ? "+" : "−"}${millions(Math.abs(v))}`;
display(dataTable(lendingRows, [
  {key: "bank", label: "Bank"},
  {key: "was", label: "Thesis", num: true, format: millions},
  {key: "now", label: "This site", num: true, format: millions},
  {key: "diff", label: "Difference", num: true, format: signed},
  {key: "pct", label: "Change", num: true, format: (v) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}%`}
], {caption: "Lending in the thesis sample, US$ million at constant 2025 prices: thesis Table 2 against this site"}));
```

The data the thesis used could not yet tell projects in a bank’s pipeline from approved ones, so the thesis totals include some projects still in preparation. At the refresh of 26–27 December 2026, such projects in the thesis’s years and countries were worth $32.8 billion at the EIB (238 projects), $4.6 billion at the NDB and $0.8 billion at the ADB. The rest of the difference comes from the refresh itself: banks revise and add records after approval, and IsDB’s lending for 2025 was still incomplete when the thesis data were collected (it has since grown by $7.0 billion).

**Observations.** Thesis Table 1 counts 16,084 bank-country-year observations; the site’s eligible view has 16,083 for the same banks and years. Three rows differ:

- **BADEA, Libya, 2011**, a row without lending, left the data after the thesis was written. Libya is now coded as an Arab League member throughout its suspension from February to August 2011, so it was not eligible for BADEA that year.
- **EIB, Norway, 2022** counted only because of one project, which turned out to be still under appraisal and had no amount. It is now left out as a pipeline project.
- **IsDB, Italy, 2025** is new: ITFC’s republished data include a $70 million trade-finance operation for an Italian refinery.

The last two are country-years that the rules mark as not eligible, so they count only while they have lending.

**Governance table.** The [Bank statistics](../explorer/statistics) page recomputes the thesis’s Table 4 from the current shareholder data.

## Checks

Before a new version of the data is published, a check script tests that:

1. rebuilt from the archived data the thesis used, the site reproduces thesis Table 2 to the dollar ($6,009,829 million) and Table 1’s observations, less the BADEA row described above;
2. every bank has a latest approval date and consistent codes, and every country code has a name;
3. each bank’s country and regional lending adds up to its operations, year by year;
4. the site’s totals differ from the collection code’s own country totals only by the projects not yet approved and the approvals not listed individually;
5. shareholder weights add up to about 100% for every bank and year;
6. the EIB’s EU part never exceeds the EIB’s total, and 2026 has no constant-price or PPP amounts;
7. with both set to All, the guarantee and recipient filters give back the unfiltered totals.
8. the disbursements and the bilateral aid match the collection code’s own tables bank by bank, or by DAC status, year by year, less debt relief; disbursements appear only in years a source covers; every donor has exactly one DAC status each year; and the bilateral aid by sector adds up to its total.

Every page is also loaded in a browser and checked for errors and for requests to other websites.

## Versions and refresh

```js
display(html`<p>This version of the data was built on ${dateLong(meta.built_at)}, from the collection code at commit <code>${meta.sources.scraper.commit}</code> and the eligibility code at commit <code>${meta.sources.eligibility.commit}</code>. Both are public, at <a href=${REPOS.scraper}>mdbs_scraper_corrected-public</a> and <a href=${REPOS.eligibility}>mdb_eligibility-public</a>; these public copies are updated separately and may not yet include the commits named here.</p>`);
```

A refresh re-runs the collection for every bank and the reference series, then the eligibility code, then this site’s export and checks. The downloads keep their addresses, and earlier versions stay in the [site’s Git history](https://github.com/LuukHakvoort/mdb-explorer/commits/main).

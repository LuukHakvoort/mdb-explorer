# The state of MDB financing in the 21st century: Lending by multilateral development banks, 2002–2026

Data by Luuk Hakvoort, compiled for the thesis “The Grand Bazaar of Development Finance” (Master's thesis, 2026) and kept up to date at https://luukhakvoort.github.io/mdb-explorer/.

Version 2026-12-29 (built 2026-12-29T03:53:10+00:00).

## Coverage

There are more multilateral development banks than the ones shown here: Rebecca Ray (2021) counts 28. This site covers 26 of them, plus BADEA, in differing detail. Most publish their lending operation by operation; BADEA gives totals per country and year, and eight banks (BSTDB, ETDB, EADB, BOAD, EBID, BDEAC, the EDB and the ICD) only the totals in their annual reports. The IIB and the TDB are not covered. Four other multilateral lenders (MIGA, IFAD, the OPEC Fund and the Arab Fund) are shown as a group of their own. The site’s totals are totals for these banks, not for all multilateral development finance.

This public edition leaves out the operation-level records of AfDB, ADB, EBRD, EIB, IsDB, ICD, CDB, AIIB, BADEA, NDB, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID, BDEAC, whose terms do not yet allow them to be republished; the operations files hold the other banks' operations. The country × year × bank and bank × year files, and every total, include all banks' lending. See https://luukhakvoort.github.io/mdb-explorer/data/sources.

## Contact

Questions, corrections and ideas: Luuk Hakvoort, luuk.hakvoort@hetnet.nl.

## Licence and citation

These files are licensed under Creative Commons Attribution 4.0 International (CC BY 4.0) (https://creativecommons.org/licenses/by/4.0/) as far as they are the work of Luuk Hakvoort: the compilation, the eligibility coding, the sector mapping, the prices and other derived fields. You may share and adapt that work for any purpose, including commercially, if you credit the source. The records published by the banks keep their publishers’ terms, some of which allow personal or non-commercial use only. Their terms are set out at https://luukhakvoort.github.io/mdb-explorer/data/sources; check them before you republish loan-level records.

Please cite:

> Hakvoort, L. J. R. (2026). The state of MDB financing in the 21st century: Lending by multilateral development banks, 2002–2026 (Version 2026-12-29) [Data set]. https://luukhakvoort.github.io/mdb-explorer/

In the text: Hakvoort (2026) or (Hakvoort, 2026). The thesis itself:

> Hakvoort, L. J. R. (2026). The grand bazaar of development finance [Master’s thesis, Bocconi University]. The State of MDB Financing in the 21st Century. https://luukhakvoort.github.io/mdb-explorer/

## The thesis

The Grand Bazaar of Development Finance, master's thesis, Bocconi University, 2026: hakvoort-2026-grand-bazaar-of-development-finance.pdf (PDF, 73 pages, 4759272 bytes, SHA-256 03f0806cd0247331f3c611f39fc0d4916b2a3b59df6905c2f71ab0324c23e99f).

The thesis as submitted, with a cover and a title page on its first two pages, which were blank. They were appended as an update, so the first 3962117 bytes of the PDF are the submitted file, unchanged (SHA-256 706aa81455220603ef0c53997d2a95988c8a152cd3899b254b7d7bfedc5f9ce9).

## Files

| File | Rows | Bytes | SHA-256 |
| --- | --- | --- | --- |
| mdb-operations.csv | 42973 | 17591507 | 41f28afbcfe58a5a6ddde9155349fac67b9124589e72ad23e4a23858de6674eb |
| mdb-operations.parquet | 42973 | 2592175 | 237cb94609af2be34bed3210a977f3811f23331ff349701aeab893260179eeb3 |
| mdb-country-year-bank.csv | 48507 | 6140760 | 71388be728f638225782d43e5feb50f9cf8d38faa044f36553e42ba65e405230 |
| mdb-country-year-bank.parquet | 48507 | 477460 | 3007a090fd1e80c71baf255a727de860915a38e37e8bec94b8fb8681cc865cc8 |
| mdb-regional-bank-year.csv | 395 | 41805 | 2ddc080caca2bfabfd30479ba3bea875653161f2892df5de36d70ad4efe7f271 |
| mdb-bank-year.csv | 598 | 74855 | a27f0a57ca51541de1241ee68f29a5f6844786b9b7f865deb3638d0a0c77fe85 |
| mdb-shareholders.csv | 48050 | 2888493 | d4d29cf6bb621ed119a899820b6768e0269210d64708e6d7362ddfbef3a88ca2 |
| mdb-shareholders.parquet | 48050 | 448739 | 0bc231dddedd9412db6f3a4b4c470cc0961c4ab069bbe497e954d0a2931356e7 |
| mdb-influence.csv | 27671 | 1982380 | 4bfba506f2ae760026fb3a9867890325027bf286f62c192feff29dcc43c1fcb1 |
| mdb-bank-statistics.csv | 767 | 91470 | d028be895587a4c8228bd6aa1765d13f87596a56f9a486584807ab5d0fa4cd3c |
| mdb-cabei-private-sector.csv | 117 | 5193 | 22bd4ea50aec5ff5be3974f98c1c801f937d74a9ce9eeacce90c61492ce43a9a |
| mdb-disbursements.csv | 10423 | 634308 | 8f63275973ad80bf71469f3fd83e726cd3fec9092e95d505cd88a0a68d57233c |
| mdb-disbursement-coverage.csv | 328 | 28221 | ba1dc8297ce9ea9b11227bd63f08e956ae205662bc0bd44119abeacc291587ad |
| bilateral-oda.csv | 72287 | 5812121 | c4db0151690f0b32c35446d1fd9cd2c23e8039678789b714ae7227bb97adcd35 |
| bilateral-oda-sectors.csv | 57974 | 4646089 | db060a259d1ba931fa5d4773e81e3db300da02c75178d75e92a4f9a8b04a425f |
| countries.csv | 208 | 14500 | e2575a10312bfade3997ff1a54d60385759d3be71147cc7705e6cc6eae395a92 |

CSV files are UTF-8 and comma-separated with a header row; an empty cell means no value. The Parquet files hold the same rows as the CSV files of the same name. Check a download with `sha256sum -c SHA256SUMS`.

## Codebook

### mdb-operations

Operations (one row per loan or other operation). Every operation approved by the banks and other multilateral lenders on this site from 2002 on, as published by the bank, with its amount in nominal, constant-2025 and PPP dollars, its OECD DAC sector and, for the EIB, whether it was inside or outside the EU. Projects still in the banks’ pipeline (not yet approved) are left out. Rows with a record_level are not operations: they hold totals from annual reports.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `bank_id` | string | The collection code’s identifier for the bank (lower case). |
| `project_id` | string | The bank’s own identifier for the operation. The CEB publishes none; its rows use the address of the project page. |
| `project_name` | string | Name of the operation as published by the bank. |
| `iso3` | string | Recipient country, ISO 3166-1 alpha-3 (XKX for Kosovo). Empty for regional and multi-country operations. |
| `country_text` | string | Recipient as the bank writes it. |
| `year` | integer | Approval year. |
| `approval_date` | date | Approval date (YYYY-MM-DD) where the bank gives one; some banks give only the year. |
| `dac_code` | string | OECD DAC sector code (three digits). |
| `dac_name` | string | Name of the DAC sector code. |
| `sector_group` | string | Sector group used on the site: education, health, water, government, social, transport, energy, finance, production, multisector, programme, humanitarian, other or unallocated. |
| `dac_inferred` | boolean | true when the sector was inferred from the operation’s name or description because the bank publishes no sector for it. |
| `instrument` | string | loan, grant, guarantee, equity, trade_finance, technical_assistance, other, or unspecified where the bank does not say. |
| `concessional` | string | yes, no or blended where the bank says whether the terms are concessional; empty otherwise. |
| `loan_type` | string | Sovereign, Non-sovereign or Quasi-sovereign as the thesis coded it, which also counts a public recipient as sovereign and a private one as non-sovereign. Use guarantee and recipient_sector instead. |
| `guarantee` | string | Sovereign (lent to a government or under its guarantee) or Non-sovereign; empty where neither the bank nor a rule says (see Methodology). |
| `guarantee_basis` | string | Where the guarantee label comes from: bank field: … (the bank’s own column), bank file: …, bank rule: … or inferred: …. |
| `recipient_sector` | string | Public (a government, public body or state-owned entity) or Private (a company, bank, fund or non-profit); empty where not stated. |
| `recipient_basis` | string | Where the recipient label comes from, as for guarantee_basis. |
| `currency` | string | Currency the bank reports the amount in (ISO 4217). Not always the loan’s own currency: most banks publish US-dollar equivalents. |
| `amount_original` | number | Approved amount in that currency. |
| `usd_nominal` | number | Approved amount in current US dollars, at the IMF annual average exchange rate of the approval year (amounts the bank reports in dollars are used as reported). |
| `usd_2025` | number | Approved amount in constant 2025 US dollars (US GDP deflator, FRED series A191RD3A086NBEA). Empty for 2026, which has no deflator or PPP value yet. |
| `ppp_2025` | number | Approved amount in constant 2025 international dollars at the recipient’s purchasing power parity (World Bank GDP at PPP over GDP in US$). Empty for regional operations, for countries without PPP data and for 2026. |
| `usd_conversion` | string | How the dollar amount was obtained: source-usd (reported in dollars), imf-annual-average (converted), unconverted (no exchange rate yet, as for most non-dollar amounts in 2026) or excluded-currency-suspect (implausible currency or amount, left out of sums). |
| `eib_arm` | string | EIB only: EU when the recipient was an EU member state in the approval year or the operation is booked to an EU-wide grouping; Outside EU otherwise (EIB Global from 2022). |
| `status` | string | Status as published by the bank (for instance Active, Closed, Signed). |
| `url` | string | Address of the operation on the bank’s website. |
| `record_level` | string | Empty for an operation. Otherwise what the row holds: bank-year total or country-year total (the approvals an annual report states, for banks that publish no list of operations), or unlisted remainder (the approvals a bank’s annual report shows beyond its list of operations, by country where the report gives countries). |

### mdb-country-year-bank

Country × year × bank (with eligibility). One row per bank, country and year from 2002 to 2026 for every country that was eligible for, or received lending from, the bank: the five eligibility tests, whether the country was eligible, and the lending it received. Years outside a bank’s data coverage have empty lending, never zero.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `iso3` | string | Recipient or member country, ISO 3166-1 alpha-3 (XKX for Kosovo). |
| `year` | integer | Year (for lending: the approval year). |
| `in_coverage` | boolean | true when the year is inside the bank’s country data coverage. Outside it lending is unknown, not zero. Banks whose annual reports give only bank-wide totals (EBID, ETDB, BOAD, BSTDB, ICD) have no country coverage: their lending is in mdb-regional-bank-year. |
| `bank_exists` | integer | Test A: the bank existed (1) or not (0). |
| `member` | integer | Test B: the country was a borrowing member of the bank (recipient status), 1 or 0; empty if unknown. Shareholding is in mdb-shareholders. |
| `in_mandate` | integer | Test C: inside the bank’s mandate area (1/0, empty if unknown). |
| `window_ok` | integer | Test D: the bank’s lending window for the country was open (1/0, empty if unknown). |
| `barred` | integer | Test E: barred by sanctions, arrears or a suspension (1 = barred). |
| `eligible` | integer | 1 when all five tests pass, 0 when one fails, empty when a test has no data. |
| `eligible_strict` | integer | As eligible, but counting ‘not barred’ only where the absence of a bar is documented; mostly empty. |
| `member_since` | string | Year the country joined the bank, where known. |
| `elig_source` | string | Source of the eligibility coding. |
| `elig_note` | string | Note on the eligibility coding. |
| `eligibility_basis` | string | rule (eligible by the tests) or revealed (the bank lent although the tests say not eligible; the thesis keeps these in its eligible sample). Empty otherwise. |
| `n_operations` | integer | Operations approved that year (empty outside coverage). Totals from annual reports are not counted. |
| `n_records` | integer | Rows behind the amounts: operations, plus totals from annual reports and approvals not listed individually. 0 means no lending (empty outside coverage). |
| `n_not_priced` | integer | Of these, operations whose amount could not be converted to dollars. |
| `usd_nominal` | number | Lending in current US dollars, at the IMF annual average exchange rate of the approval year (amounts the bank reports in dollars are used as reported). |
| `usd_2025` | number | Lending in constant 2025 US dollars (US GDP deflator, FRED series A191RD3A086NBEA). Empty for 2026, which has no deflator or PPP value yet. |
| `ppp_2025` | number | Lending in constant 2025 international dollars at the recipient’s purchasing power parity (World Bank GDP at PPP over GDP in US$). Empty for regional operations, for countries without PPP data and for 2026. |
| `usd_nominal_unlisted` | number | Of the lending in usd_nominal: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty when none. |
| `usd_2025_unlisted` | number | Of the lending in usd_2025: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty when none. |
| `ppp_2025_unlisted` | number | Of the lending in ppp_2025: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty when none. |
| `usd_2025_concessional` | number | Constant-2025 lending on concessional terms. |
| `usd_nominal_eib_eu` | number | EIB only: nominal lending inside the EU. |
| `usd_2025_eib_eu` | number | EIB only: constant-2025 lending inside the EU. |
| `ppp_2025_eib_eu` | number | EIB only: PPP lending inside the EU. |
| `eib_arm` | string | EIB only: EU when the country was an EU member state that year, Outside EU otherwise (EIB Global from 2022). The same rule as eib_arm in mdb-operations, so all of a row’s lending is in one arm. |

### mdb-regional-bank-year

Regional and multi-country operations, bank × year. Lending that names no single recipient country, per bank and year. Together with mdb-country-year-bank it adds up to mdb-operations.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `year` | integer | Year (for lending: the approval year). |
| `n_operations` | integer | Operations approved. Totals from annual reports are not counted. |
| `n_records` | integer | Rows behind the amounts: operations, plus totals from annual reports and approvals not listed individually. |
| `n_not_priced` | integer | Of these, operations whose amount could not be converted to dollars. |
| `usd_nominal` | number | Lending in current US dollars, at the IMF annual average exchange rate of the approval year (amounts the bank reports in dollars are used as reported). |
| `usd_2025` | number | Lending in constant 2025 US dollars (US GDP deflator, FRED series A191RD3A086NBEA). Empty for 2026, which has no deflator or PPP value yet. |
| `ppp_2025` | number | Lending in constant 2025 international dollars at the recipient’s purchasing power parity (World Bank GDP at PPP over GDP in US$). Empty for regional operations, for countries without PPP data and for 2026. |
| `usd_nominal_unlisted` | number | Of the lending in usd_nominal: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty when none. |
| `usd_2025_unlisted` | number | Of the lending in usd_2025: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty when none. |
| `ppp_2025_unlisted` | number | Of the lending in ppp_2025: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty when none. |
| `usd_nominal_bank_total` | number | Of the lending in usd_nominal: bank-wide totals from annual reports, for the banks and years whose reports give no country split (see Methodology), included in the amounts above. Empty when none. |
| `usd_2025_bank_total` | number | Of the lending in usd_2025: bank-wide totals from annual reports, for the banks and years whose reports give no country split (see Methodology), included in the amounts above. Empty when none. |
| `ppp_2025_bank_total` | number | Of the lending in ppp_2025: bank-wide totals from annual reports, for the banks and years whose reports give no country split (see Methodology), included in the amounts above. Empty when none. |
| `usd_nominal_eib_eu` | number | EIB only: nominal lending booked to EU-wide groupings. |
| `usd_2025_eib_eu` | number | EIB only: constant-2025 lending booked to EU-wide groupings. |
| `ppp_2025_eib_eu` | number | EIB only: PPP lending booked to EU-wide groupings (always empty: PPP needs a single country). |
| `n_operations_eib_eu` | integer | EIB only: of the operations, those booked to EU-wide groupings. |
| `n_not_priced_eib_eu` | integer | EIB only: of the operations booked to EU-wide groupings, those whose amount could not be converted to dollars. |
| `groupings` | string | The groupings or regions the bank names. |

### mdb-bank-year

Bank × year totals. Each bank’s total approvals per year: all operations, the regional part, and lending to eligible countries (the thesis view), with the number of eligible and recipient countries.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `year` | integer | Year (for lending: the approval year). |
| `in_coverage` | boolean | true when the bank’s total approvals are known for the year (its country figures may cover fewer years: see Methodology). |
| `n_operations` | integer | All operations approved (country-allocated and regional). Totals from annual reports are not counted. |
| `n_records` | integer | Rows behind the amounts: operations, plus totals from annual reports and approvals not listed individually. |
| `n_not_priced` | integer | Of these, operations whose amount could not be converted to dollars. |
| `usd_nominal` | number | All approvals in current US dollars, at the IMF annual average exchange rate of the approval year (amounts the bank reports in dollars are used as reported). |
| `usd_2025` | number | All approvals in constant 2025 US dollars (US GDP deflator, FRED series A191RD3A086NBEA). Empty for 2026, which has no deflator or PPP value yet. |
| `ppp_2025` | number | All approvals in constant 2025 international dollars at the recipient’s purchasing power parity (World Bank GDP at PPP over GDP in US$). Empty for regional operations, for countries without PPP data and for 2026. |
| `usd_nominal_unlisted` | number | Of usd_nominal: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. |
| `usd_2025_unlisted` | number | Of usd_2025: approvals that the bank’s annual report shows but its list of operations does not (CAF, CDB, BADEA and FONPLATA; see Methodology), included in the amounts above. Empty for 2026, which has no deflator or PPP value yet. |
| `regional_usd_nominal` | number | Part of usd_nominal with no single recipient country. |
| `regional_usd_2025` | number | Part of usd_2025 with no single recipient country. |
| `eligible_usd_nominal` | number | Lending to eligible countries (eligible by the rules or revealed), current US$. |
| `eligible_usd_2025` | number | Lending to eligible countries, constant 2025 US$. Empty for 2026, which has no deflator or PPP value yet. |
| `eligible_ppp_2025` | number | Lending to eligible countries, constant 2025 international $. Empty for 2026, which has no deflator or PPP value yet. |
| `n_eligible_countries` | integer | Countries passing all five eligibility tests. |
| `n_recipient_countries` | integer | Countries with any lending that year (an operation, or a total from an annual report). |

### mdb-shareholders

Shareholders: membership, votes and capital, bank × country × year. Each bank’s member countries per year, with their capital and voting shares as published in the bank’s annual reports and financial statements, and the weight the thesis uses.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `iso3` | string | Recipient or member country, ISO 3166-1 alpha-3 (XKX for Kosovo). |
| `year` | integer | Year (for lending: the approval year). |
| `member` | integer | 1 when the country was a shareholder that year. |
| `recipient_status` | integer | 1 when the member can borrow from the bank (borrowing member), 0 when it cannot. |
| `capital_share_pct` | number | Share of subscribed capital, %. |
| `voting_power_pct` | number | Share of votes, % (empty where the bank publishes none). |
| `accession_date` | string | Date or year the country joined. |
| `imf_group` | string | IMF country group: advanced or emde (emerging market and developing economy). |
| `recipient_placeholder` | boolean | true where recipient status only mirrors membership for lack of better information. |
| `weight_pct` | number | Weight used in the thesis: voting power where published, else capital, carried forward from the latest year with data where a year is missing, %. |
| `weight_basis` | string | voting, capital, voting_carried_forward or capital_carried_forward. |
| `weight_source_year` | integer | Year the weight comes from. |
| `sanctioned` | boolean | true while the bank sanctioned or suspended the country (the eligibility data’s bar events: suspensions and sanctions, not arrears), from the year the measure began through the year before it ended. The site then counts the country as having no influence over the bank’s lending, though it still holds its shares. Not set for the NDB’s hold on new transactions in Russia from 2022, as Russia kept its votes there. |

### mdb-influence

Influence: vote weight × bank lending, country × bank × year. A shareholder’s weight in a bank times everything the bank approved that year (country-allocated and regional), in each price basis.

| Field | Type | Description |
| --- | --- | --- |
| `iso3` | string | Recipient or member country, ISO 3166-1 alpha-3 (XKX for Kosovo). |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `year` | integer | Year (for lending: the approval year). |
| `weight_pct` | number | The country’s weight in the bank that year, % (see mdb-shareholders). |
| `weight_basis` | string | Basis of the weight. |
| `sanctioned` | boolean | true while the bank sanctioned or suspended the country (see mdb-shareholders); its influence is then 0. |
| `influence_usd_nominal` | number | weight_pct / 100 × the bank’s approvals that year, current US$; 0 while sanctioned. |
| `influence_usd_2025` | number | The same in constant 2025 US$. Empty for 2026, which has no deflator or PPP value yet. |
| `influence_ppp_2025` | number | The same in constant 2025 international $. Empty for 2026, which has no deflator or PPP value yet. |

### mdb-bank-statistics

Bank statistics, bank × year. Ownership concentration, vote shares of country groups, UN General Assembly ideal points of the shareholders, and lending indicators per bank and year.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank: IBRD, IDA, IFC, AfDB, ADB, IDB, IDB Invest, EBRD, EIB, IsDB, ICD, CAF, FONPLATA, CDB, AIIB, BADEA, NDB, CABEI, CEB, NIB, BSTDB, ETDB, EDB, EADB, BOAD, EBID or BDEAC; or one of the other multilateral lenders, MIGA, IFAD, OPEC Fund or Arab Fund. |
| `year` | integer | Year (for lending: the approval year). |
| `gini` | number | Gini coefficient of shareholders’ vote shares (0 = equal; capital shares for CAF and the EIB; AIIB years without published votes use votes computed from its Articles, Art. 28). |
| `gini_adj` | number | Gini × n/(n−1), comparable across banks with few shareholders. |
| `basis` | string | Share basis of the Gini: voting, voting (computed, Art. 28) or capital. |
| `n_members` | integer | Member countries. |
| `n_shareholders` | integer | Members with a positive share on the basis used. |
| `top_share_pct` | number | Largest shareholder’s share, %. |
| `top_shareholder` | string | Largest shareholder, ISO alpha-3. |
| `g7_vote_pct` | number | Share held by the G7 (CAN, FRA, DEU, ITA, JPN, GBR, USA), %. |
| `emde_vote_pct` | number | Share held by emerging market and developing economies (IMF groups), %. |
| `advanced_vote_pct` | number | Share held by advanced economies (IMF groups), %. |
| `usd_2025` | number | Lending to eligible countries, constant 2025 US$. Empty outside the bank’s country data coverage. |
| `concessional_pct` | number | Concessional share of that lending, %. |
| `n_eligible` | integer | Countries passing all five eligibility tests. Empty before the bank existed. |
| `n_recipients` | integer | Countries with any lending that year: an operation, or a total from an annual report. Empty outside the bank’s country data coverage. |
| `lending_incidence_pct` | number | Share of eligible countries with any lending that year, %. Empty outside the bank’s country data coverage. |
| `borrower_vote_pct` | number | Share of votes held by members the bank can lend to (thesis Table 4), %. |
| `borrower_vote_unknown_pct` | number | Share of votes held by members whose borrower status is unknown, %. |
| `data_error_year` | boolean | true for the five bank-years with known errors in the source shareholder tables. |
| `typology` | string | Governance typology as in the thesis (Ray 2021): creditor-led, core borrower-led or mutual aid-oriented. |
| `typology_source` | string | Ray (2021), or assigned in the thesis for the NDB and BADEA. |
| `ray_governance_type` | string | Typology as coded in the eligibility data set (the NDB differs from the thesis there). |
| `unga_coalition_ip` | number | Vote-weighted mean UN General Assembly ideal point of the shareholders (Voeten). |
| `unga_hegemon_ip` | number | UN General Assembly ideal point of the largest shareholder. |

### mdb-cabei-private-sector

CABEI private-sector approvals, country × year. CABEI publishes its private-sector approvals only as totals, not operation by operation; they are kept apart from the other tables.

| Field | Type | Description |
| --- | --- | --- |
| `iso3` | string | Recipient or member country, ISO 3166-1 alpha-3 (XKX for Kosovo). |
| `year` | integer | Year (for lending: the approval year). |
| `n` | integer | Approvals counted. |
| `usd_nominal` | number | Approved amount in current US dollars, at the IMF annual average exchange rate of the approval year (amounts the bank reports in dollars are used as reported). |
| `usd_2025` | number | Approved amount in constant 2025 US dollars (US GDP deflator, FRED series A191RD3A086NBEA). Empty for 2026, which has no deflator or PPP value yet. |
| `ppp_2025` | number | Approved amount in constant 2025 international dollars at the recipient’s purchasing power parity (World Bank GDP at PPP over GDP in US$). Empty for regional operations, for countries without PPP data and for 2026. |

### mdb-disbursements

Disbursements, bank × country × year. What each bank paid out (gross disbursements, before repayments) per recipient and calendar year, from the bank’s reports to the OECD Creditor Reporting System (CRS). Disbursements measure something different from approvals and are never added to them. The CRS covers only the countries on the DAC List of ODA Recipients. A bank-year without rows is not covered, not zero: see mdb-disbursement-coverage. Debt relief (DAC sector 600) is left out: the CRS records a debt forgiven as money disbursed, though nothing is paid out.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank, as in mdb-operations. Only banks whose disbursements a source covers appear. |
| `eib_arm` | string | EIB only: Outside EU. The CRS covers only countries on the DAC List of ODA Recipients, none of them an EU member state in the year concerned. |
| `iso3` | string | Recipient country, ISO 3166-1 alpha-3 (XKX for Kosovo). Empty for amounts booked to a region or to no single country (such as ‘developing countries, unspecified’, where donors book their costs at home), and for four territories outside the site’s country list (Mayotte, Saint Helena, Tokelau, Wallis and Futuna); these count as unallocated. |
| `year` | integer | Calendar year of the disbursement. |
| `usd_nominal` | number | Amount disbursed in current US dollars, as in the OECD Creditor Reporting System (CRS). |
| `usd_2025` | number | Amount disbursed in constant 2025 US dollars, deflated as the approvals are (US GDP deflator, FRED series A191RD3A086NBEA), not with the DAC deflators. |
| `ppp_2025` | number | Amount disbursed in constant 2025 international dollars at the recipient’s purchasing power parity, as for the approvals. Empty where there is no single recipient country, and for countries without PPP data. |
| `coverage` | string | covered, or partial where a window of the bank that holds more than 5% of the year’s commitments reports no disbursements (see mdb-disbursement-coverage). |
| `source` | string | Where the amount comes from: crs (the OECD Creditor Reporting System (CRS)). |

### mdb-disbursement-coverage

Disbursement coverage, bank × year. For every bank and year that the OECD Creditor Reporting System (CRS) reports, whether it covers the bank’s disbursements, and what it reports.

| Field | Type | Description |
| --- | --- | --- |
| `bank` | string | Bank, as in mdb-operations: every bank that reports to the CRS. |
| `year` | integer | Calendar year. |
| `source` | string | The source judged: crs (the bank’s reports to the CRS). |
| `status` | string | covered (the source reports disbursements for the year), partial (it does, but a window that holds more than 5% of the year’s commitments reports none) or not covered (it reports none, so the bank-year has no rows in mdb-disbursements). |
| `note` | string | Why the year is partial or not covered. |
| `source_commitment_usd` | number | Commitments the bank reported to the source for the year, current US$, all recipients, debt relief left out. |
| `source_disbursement_usd` | number | Disbursements the bank reported to the source for the year, current US$, all recipients, debt relief left out. |
| `debt_relief_usd` | number | Debt relief the source books as disbursed in the year (DAC sector 600), current US$. Left out of both amounts above and of mdb-disbursements. |
| `windows_reported` | string | The bank’s windows in the CRS that report disbursements: ODA, other official flows, private sector instruments. |
| `windows_without_disbursements` | string | The windows that report commitments but no disbursements. |

### bilateral-oda

Bilateral ODA, donor × country × year. The official development assistance of each country that reports to the OECD Creditor Reporting System (CRS), per recipient and year: commitments (approved) and gross disbursements (disbursed), which are never added together. Core contributions to multilateral agencies are left out; aid a donor earmarks for a recipient through an agency stays in. Debt relief (DAC sector 600) is left out: the CRS records a debt forgiven as money disbursed, though nothing is paid out.

| Field | Type | Description |
| --- | --- | --- |
| `donor_code` | string | Donor code in the CRS. |
| `donor` | string | Donor name as the CRS gives it. |
| `dac_status` | string | DAC when the donor was a member of the OECD Development Assistance Committee that year, non-DAC otherwise. A member counts as non-DAC before the year it joined: Korea 2010; Czechia, Iceland, Poland, the Slovak Republic and Slovenia 2013; Hungary 2016; Lithuania 2022; Estonia 2023. |
| `iso3` | string | Recipient country, ISO 3166-1 alpha-3 (XKX for Kosovo). Empty for amounts booked to a region or to no single country (such as ‘developing countries, unspecified’, where donors book their costs at home), and for four territories outside the site’s country list (Mayotte, Saint Helena, Tokelau, Wallis and Futuna); these count as unallocated. |
| `year` | integer | Year, as reported to the CRS. |
| `approved_usd_nominal` | number | Commitments in current US dollars, as in the OECD Creditor Reporting System (CRS). |
| `approved_usd_2025` | number | Commitments in constant 2025 US dollars, deflated as the approvals are (US GDP deflator, FRED series A191RD3A086NBEA), not with the DAC deflators. |
| `approved_ppp_2025` | number | Commitments in constant 2025 international dollars at the recipient’s purchasing power parity, as for the approvals. Empty where there is no single recipient country, and for countries without PPP data. |
| `disbursed_usd_nominal` | number | Gross disbursements in current US dollars, as in the OECD Creditor Reporting System (CRS). |
| `disbursed_usd_2025` | number | Gross disbursements in constant 2025 US dollars, deflated as the approvals are (US GDP deflator, FRED series A191RD3A086NBEA), not with the DAC deflators. |
| `disbursed_ppp_2025` | number | Gross disbursements in constant 2025 international dollars at the recipient’s purchasing power parity, as for the approvals. Empty where there is no single recipient country, and for countries without PPP data. |

### bilateral-oda-sectors

Bilateral ODA by sector, DAC status × country × year × sector group. bilateral-oda by sector, with the donors summed by DAC status. The sectors are the CRS purpose codes, grouped as the approvals are.

| Field | Type | Description |
| --- | --- | --- |
| `dac_status` | string | DAC when the donor was a member of the OECD Development Assistance Committee that year, non-DAC otherwise. A member counts as non-DAC before the year it joined: Korea 2010; Czechia, Iceland, Poland, the Slovak Republic and Slovenia 2013; Hungary 2016; Lithuania 2022; Estonia 2023. |
| `iso3` | string | Recipient country, ISO 3166-1 alpha-3 (XKX for Kosovo). Empty for amounts booked to a region or to no single country (such as ‘developing countries, unspecified’, where donors book their costs at home), and for four territories outside the site’s country list (Mayotte, Saint Helena, Tokelau, Wallis and Futuna); these count as unallocated. |
| `year` | integer | Year, as reported to the CRS. |
| `sector_group` | string | Sector group, as in mdb-operations: other holds administrative costs and refugees in the donor country, unallocated the purposes the CRS leaves unspecified (code 998), and programme holds no debt relief here. |
| `approved_usd_nominal` | number | Commitments in current US dollars, as in the OECD Creditor Reporting System (CRS). |
| `approved_usd_2025` | number | Commitments in constant 2025 US dollars, deflated as the approvals are (US GDP deflator, FRED series A191RD3A086NBEA), not with the DAC deflators. |
| `approved_ppp_2025` | number | Commitments in constant 2025 international dollars at the recipient’s purchasing power parity, as for the approvals. Empty where there is no single recipient country, and for countries without PPP data. |
| `disbursed_usd_nominal` | number | Gross disbursements in current US dollars, as in the OECD Creditor Reporting System (CRS). |
| `disbursed_usd_2025` | number | Gross disbursements in constant 2025 US dollars, deflated as the approvals are (US GDP deflator, FRED series A191RD3A086NBEA), not with the DAC deflators. |
| `disbursed_ppp_2025` | number | Gross disbursements in constant 2025 international dollars at the recipient’s purchasing power parity, as for the approvals. Empty where there is no single recipient country, and for countries without PPP data. |

### countries

Countries. Names and groups of every country in the tables.

| Field | Type | Description |
| --- | --- | --- |
| `iso3` | string | ISO 3166-1 alpha-3 (XKX for Kosovo). |
| `name` | string | Name (World Bank spelling). |
| `iso_numeric` | string | ISO 3166-1 numeric code. |
| `region` | string | World Bank region. |
| `income_group` | string | World Bank income group, latest year. |
| `income_year` | integer | Year of that income group. |
| `eu_member` | boolean | true for countries that were EU member states at some point from 2002 on. |
| `eu_from` | integer | Year of EU accession, for countries that joined after 2002 (empty for earlier members). |
| `eu_to` | integer | Year the country left the EU, where it did (the United Kingdom, 2020). |

## Method

See https://luukhakvoort.github.io/mdb-explorer/data/methodology for how the data were collected, priced and checked, and how they differ from the thesis.

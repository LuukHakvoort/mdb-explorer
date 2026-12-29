"""Build the site's data snapshot in src/data/ from the two pipelines' own outputs.

Inputs (never modified):
  $MDB_SCRAPER_DIR      (default ../mdbs_scraper_corrected): loan-level projects with
                        USD / constant-2025 / PPP amounts, bank metadata, manifests.
  $MDB_ELIGIBILITY_DIR  (default ../mdb_eligibility): eligibility, membership,
                        shareholder weights, EU membership, UNGA reference points.

Outputs (committed, so the site builds without the sibling repos; a rebuild from
the same inputs writes the same files, apart from meta.json's built_at):
  src/data/projects.parquet      one row per loan/operation, 2002-2026
  src/data/dyad.parquet          bank x country x year: eligibility components + lending
  src/data/unallocated.parquet   bank x year: regional / multi-country operations
  src/data/membership.parquet    bank x country x year: member, shares, weights
  src/data/influence.parquet     country x bank x year: vote weight x bank lending
  src/data/bank_stats.parquet    bank x year: Gini of vote shares and other indicators
  src/data/cabei_private.parquet CABEI private-sector approvals (country x year totals)
  src/data/disbursements.parquet bank x country x year: gross disbursements, where a source covers the year
  src/data/disbursement_coverage.parquet  bank x year: covered, partial or not covered
  src/data/bilateral.parquet     donor x country x year: bilateral ODA approved and disbursed (OECD CRS)
  src/data/bilateral_sectors.parquet  DAC status x country x year x sector group
  src/data/oda_recipients.parquet  country x year: on the DAC List of ODA Recipients (it received bilateral ODA)
  src/data/banks.json, countries.json, sectors.json, donors.json, meta.json

Rules applied once here (see the methodology page):
  - Projects whose bank status means "not yet approved" (pipeline_stage == 1) are dropped.
  - Amounts that could not be priced (usd_conversion unconverted / excluded-currency-suspect)
    are left out of sums and counted as "not priced".
  - Years outside a bank's source coverage are "not covered" (NULL), never zero.
  - EIB operations get eib_arm: EU (recipient an EU member that year, or an EU-wide
    grouping) or Outside EU ("EIB Global" from 2022).

The public edition (--public, run by scripts/build_public.js into a staged copy
of src/): src/data/permissions.json says which banks' operation-level records
may be published. projects.parquet then holds only those banks' operations;
every total (dyad, sector_cy, unallocated, the headline figures in meta.json)
is still computed from all operations. meta.json's "build" entry says which
banks' records and which logos the edition leaves out. A bank missing from
permissions.json stops the build (default deny).

Usage:  .venv/bin/python scripts/build_site_data.py [--public]
"""

from __future__ import annotations

import csv
import datetime as dt
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
SCRAPER = Path(os.environ.get("MDB_SCRAPER_DIR", ROOT.parent / "mdbs_scraper_corrected")).resolve()
ELIG = Path(os.environ.get("MDB_ELIGIBILITY_DIR", ROOT.parent / "mdb_eligibility")).resolve()
OUT = Path(os.environ.get("SITE_DATA_DIR", ROOT / "src" / "data")).resolve()
PROJECTS_CSV = Path(os.environ.get("MDB_PROJECTS_CSV", SCRAPER / "output" / "all_mdb_projects_usd.csv"))
REPORTED_TOTALS = SCRAPER / "online pulled data" / "extracted" / "reported_totals.csv"
# From the OECD CRS (the scraper's crs_bilateral.py and disbursements.py).
BILATERAL_CSV = SCRAPER / "output" / "bilateral_oda.csv"
DISBURSEMENTS_CSV = SCRAPER / "output" / "disbursements_by_year.csv"
DISBURSEMENT_COVERAGE_CSV = SCRAPER / "output" / "disbursements_coverage.csv"
CRS_MANIFEST = SCRAPER / "output" / "crs_flows_manifest.json"
# Debt relief (DAC sector 600): the CRS records a debt forgiven as money
# disbursed, though nothing is paid out, so the flows leave it out.
DEBT_SECTOR = "600"
# Read from the source tree, also when OUT is a staged copy.
PERMISSIONS = ROOT / "src" / "data" / "permissions.json"
RECORDS_SHOWN = {"open", "granted"}
LOGOS_SHOWN = {"free", "cc-by", "cc-by-sa", "granted"}

MIN_YEAR, MAX_YEAR = 2002, 2026
PRICED_LAST_YEAR = 2025  # the FRED deflator and PPP series end here; 2026 is nominal only
EIB_GLOBAL_FROM = 2022

# Display labels follow the thesis (ADB, not the eligibility repo's AsDB).
LABEL_FROM_ELIG = {"AsDB": "ADB", "IDBInvest": "IDB Invest", "AFESD": "Arab Fund", "OPECFund": "OPEC Fund"}
# Banks whose measures against a shareholder leave its influence intact (by
# eligibility code). The NDB put new transactions in Russia on hold in March
# 2022, but Russia, a founder with about 19% of the votes, kept its seat and
# its votes (decided 2026-12-28). The hold still bars Russia from borrowing.
INFLUENCE_KEPT = {"NDB"}
# The MDBs first (each new one next to its group's or region's bank), then the
# other multilateral lenders the plan adds: MIGA, IFAD, the OPEC Fund and the Arab Fund.
BANK_ORDER = ["IBRD", "IDA", "IFC", "AfDB", "ADB", "IDB", "IDB Invest", "EBRD", "EIB", "IsDB", "ICD", "CAF",
              "FONPLATA", "CDB", "AIIB", "BADEA", "NDB", "CABEI", "CEB", "NIB", "BSTDB", "ETDB", "EDB", "EADB", "BOAD",
              "EBID", "BDEAC", "MIGA", "IFAD", "OPEC Fund", "Arab Fund"]
OTHER_LENDERS = ["MIGA", "IFAD", "OPEC Fund", "Arab Fund"]
BANK_COLORS = {  # the thesis figure's colours (mdb_eligibility/scripts/plot_unga_positions.py) + CEB
    "IBRD": "#0F388A", "IDA": "#06ADEA", "AfDB": "#00A383", "ADB": "#1E808F", "IDB": "#2A73C6",
    "EBRD": "#734DCB", "EIB": "#0B2EDA", "IsDB": "#3CB45A", "CAF": "#68B234", "CDB": "#D89E18",
    "AIIB": "#C91D2B", "BADEA": "#298E4B", "NDB": "#AEB82E", "CABEI": "#4CBAF0", "CEB": "#B5477A",
    # Added 2026-12-27, each checked against its neighbours in BANK_ORDER with
    # the dataviz palette validator (lightness, chroma, CVD and normal-vision
    # separation, contrast on white).
    "IFC": "#E0661F", "IDB Invest": "#C4728F", "FONPLATA": "#B0601C",
    "NIB": "#3B8C2A", "BSTDB": "#2D5FA8", "ETDB": "#C0392B", "EADB": "#2E9E8A", "BOAD": "#6A3D9A",
    "EBID": "#D35400", "BDEAC": "#0097A7", "MIGA": "#7E7AE0", "IFAD": "#B8860B", "OPEC Fund": "#1B998B", "Arab Fund": "#A33B52",
    # Added 2026-12-28, checked the same way: the ICD between IsDB and CAF, the
    # EDB between ETDB and EADB.
    "ICD": "#486018", "EDB": "#C058D0",
}

# ~12 parent groups over the OECD DAC 3-digit sector categories.
SECTOR_GROUPS = [
    ("education", "Education", ["111", "112", "113", "114"]),
    ("health", "Health & population", ["121", "122", "123", "130"]),
    ("water", "Water & sanitation", ["140"]),
    ("government", "Government & civil society", ["151", "152"]),
    ("social", "Other social infrastructure", ["160"]),
    ("transport", "Transport & communications", ["210", "220"]),
    ("energy", "Energy", ["230", "231", "232", "233", "234", "235", "236"]),
    ("finance", "Banking, finance & business", ["240", "250"]),
    ("production", "Agriculture, industry & trade", ["311", "312", "313", "321", "322", "323", "331", "332"]),
    ("multisector", "Environment & multisector", ["410", "430"]),
    ("programme", "Budget support, commodities & debt", ["510", "520", "530", "600"]),
    ("humanitarian", "Humanitarian & disasters", ["720", "730", "740"]),
    ("other", "Administrative, NGOs & refugees", ["910", "920", "930"]),
    ("unallocated", "Unallocated / unspecified", ["998"]),
]

# Groupings the EIB uses for EU-wide operations (no single country code).
EU_GROUPINGS = ["european union", "eu countries", "eu-countries", "eu member states", "eu", "union europ"]

G7 = ["CAN", "FRA", "DEU", "ITA", "JPN", "GBR", "USA"]
VOTE_COVER_PCT = 90
# CAF's one "voting" figure is a share of Board seats, so its Gini uses capital. AIIB
# publishes vote shares for 2022-24 only; as in the thesis (Table 4 note), its other
# years use the Article 28 votes in mdb_eligibility's aiib_voting_computed.csv.
CAPITAL_BASIS_BANKS = ["CAF"]

# Governance typology as in the thesis's Table 4: Ray (2021) for the banks she
# classifies; NDB and BADEA are assigned in the thesis. CEB is not in the thesis.
THESIS_TYPOLOGY = {
    "IBRD": ("creditor-led", "Ray (2021)"), "IDA": ("creditor-led", "Ray (2021)"),
    "EBRD": ("creditor-led", "Ray (2021)"), "IDB": ("creditor-led", "Ray (2021)"),
    "ADB": ("creditor-led", "Ray (2021)"), "AfDB": ("core borrower-led", "Ray (2021)"),
    "IsDB": ("core borrower-led", "Ray (2021)"), "AIIB": ("core borrower-led", "Ray (2021)"),
    "EIB": ("core borrower-led", "Ray (2021)"), "CDB": ("core borrower-led", "Ray (2021)"),
    "CABEI": ("mutual aid-oriented", "Ray (2021)"), "CAF": ("mutual aid-oriented", "Ray (2021)"),
    "NDB": ("mutual aid-oriented", "assigned in the thesis"),
    "BADEA": ("creditor-led", "assigned in the thesis"),
}

# Kosovo has no ISO 3166 numeric code; world-atlas / Natural Earth leave its id empty.
ISO_NUMERIC_EXTRA = {"XKX": ""}
# Country names are the World Bank's (CLASS_hist.xlsx), except where the site
# uses the United Nations' name instead (UN M49): the World Bank's "West Bank
# and Gaza" is the State of Palestine.
NAME_OVERRIDES = {"PSE": "State of Palestine"}


def git_state(repo: Path) -> dict:
    def run(*args: str) -> str:
        result = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)
        return result.stdout.strip()
    return {"commit": run("rev-parse", "--short", "HEAD"), "branch": run("rev-parse", "--abbrev-ref", "HEAD"),
            "dirty": bool(run("status", "--porcelain", "--untracked-files=no"))}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def report_years(path: Path = REPORTED_TOTALS) -> dict[tuple[str, str], dict[str, set[int]]]:
    """Years of the reported totals, per (bank_id, measure): {"total": years
    with a bank-year total, "country": years with country rows}."""
    years: dict[tuple[str, str], dict[str, set[int]]] = {}
    if not path.is_file():
        return years
    with path.open(encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            entry = years.setdefault((row["bank_id"], row["measure"]), {"total": set(), "country": set()})
            entry["country" if row.get("country_code") else "total"].add(int(row["year"]))
    return years


def extend(start: int, end: int, years: set[int]) -> tuple[int, int]:
    """Widen [start, end] over the unbroken run of `years` that touches it."""
    while start - 1 in years and start - 1 >= MIN_YEAR:
        start -= 1
    while end + 1 in years and end + 1 <= MAX_YEAR:
        end += 1
    return start, end


def load_banks() -> list[dict]:
    scraper = json.loads((SCRAPER / "mdbs_scraper" / "banks.json").read_text(encoding="utf-8"))
    scraper = {b["id"]: b for b in (scraper["banks"] if isinstance(scraper, dict) else scraper)}
    elig = json.loads((ELIG / "data" / "manual" / "banks.json").read_text(encoding="utf-8"))["banks"]
    # Lenders the scraper collects that the eligibility repo does not cover yet:
    # their lending is shown, their eligibility is not (has_eligibility false).
    # The OPEC Fund is covered for membership and shares only: its entry there
    # is marked no_eligibility (it lends to non-members), handled the same way.
    covered = {entry["project_bank_id"] for entry in elig}
    elig = elig + [
        {"code": source["abbreviation"], "project_bank_id": bank_id, "thesis_sample": False, "no_eligibility": True}
        for bank_id, source in scraper.items()
        if bank_id not in covered and source.get("enabled", True) and source["abbreviation"] in BANK_ORDER
    ]
    reported = report_years()
    banks = []
    for entry in elig:
        source = scraper[entry["project_bank_id"]]
        label = LABEL_FROM_ELIG.get(entry["code"], entry["code"])
        start = max(MIN_YEAR, source.get("coverage_start_year") or MIN_YEAR)
        end = min(MAX_YEAR, source.get("coverage_end_year") or MAX_YEAR)
        # A bank topped up to its annual reports (the scraper's report_topup):
        # where the report names countries, country figures are complete in
        # those years too; where it gives a bank total only, the bank's total
        # is complete but its countries are not, so country coverage stays.
        totals_start, totals_end = start, end
        if source.get("report_topup"):
            years = reported.get((entry["project_bank_id"], source.get("reported_measure") or "approved"),
                                 {"total": set(), "country": set()})
            start, end = extend(start, end, years["country"])
            totals_start, totals_end = extend(start, end, years["total"] | years["country"])
        elif source.get("method") == "annual-reports":
            # A bank known only from its annual reports covers its countries only
            # in the years its reports name them: a bank-wide total says nothing
            # about any one country, so its country rows are "not covered", not
            # zero (EBID, ETDB, BOAD, BSTDB and the ICD name none; BDEAC only in
            # 2025, the EDB in 2019-2022).
            years = reported.get((entry["project_bank_id"], source.get("reported_measure") or "approved"),
                                 {"total": set(), "country": set()})
            country = sorted(y for y in years["country"] if start <= y <= end)
            start, end = (country[0], country[-1]) if country else (None, None)
        count_unit = ("aggregate-buckets" if entry["project_bank_id"] == "badea"
                      else "reported-totals" if source.get("method") == "annual-reports" else "operations")
        banks.append({
            "bank": label, "elig_code": None if entry.get("no_eligibility") else entry["code"],
            "bank_id": entry["project_bank_id"],
            "name": source["name"], "website": source.get("website", ""),
            "group": "Other multilateral lenders" if label in OTHER_LENDERS else "MDB",
            "has_eligibility": not entry.get("no_eligibility"),
            "thesis_sample": entry.get("thesis_sample", True),
            "coverage_start_year": start,
            "coverage_end_year": end,
            "totals_start_year": totals_start,
            "totals_end_year": totals_end,
            "coverage_notes": source.get("coverage_notes", ""),
            "count_unit": count_unit,
            "report_topup": bool(source.get("report_topup")),
            "color": BANK_COLORS[label],
        })
    banks.sort(key=lambda b: BANK_ORDER.index(b["bank"]))
    return banks


def csv_columns(path: Path) -> list[str]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return next(csv.reader(fh))


def build(con: duckdb.DuckDBPyConnection, banks: list[dict]) -> dict:
    con.execute("create table banks as select * from read_json_auto(?)", [str(OUT / "banks.json")])
    sectors = [{"dac_code": code, "group_id": gid, "group_name": gname}
               for gid, gname, codes in SECTOR_GROUPS for code in codes]
    con.execute("create table sector_groups(dac_code varchar, group_id varchar, group_name varchar)")
    con.executemany("insert into sector_groups values (?, ?, ?)", [tuple(s.values()) for s in sectors])

    eu = ELIG / "data" / "manual" / "eu_membership.csv"
    con.execute(f"""create table eu as select iso3, try_cast(start_year as int) s, try_cast(end_year as int) e
                    from read_csv('{eu}', all_varchar=true)""")

    columns = csv_columns(PROJECTS_CSV)
    pipeline_expr = "try_cast(pipeline_stage as int)" if "pipeline_stage" in columns else "null::int"
    # The guarantee and recipient splits (the scraper's recipients.py); a
    # projects file from before them has neither, and every row is then "not stated".
    split_exprs = ",\n        ".join(
        f"nullif(r.{name}, '') as {name}" if name in columns else f"null::varchar as {name}"
        for name in ("guarantee", "guarantee_basis", "recipient_sector", "recipient_basis")
    )
    # What a row is (the scraper's record_level): NULL for an operation, else a
    # bank-year or country-year total from an annual report, or an "unlisted
    # remainder": approvals in a bank's report that its list does not show.
    record_level_expr = "nullif(r.record_level, '')" if "record_level" in columns else "null::varchar"
    grouping_test = " or ".join(f"lower(country) like '%{g}%'" for g in EU_GROUPINGS if len(g) > 2)
    con.execute(f"""
      create table raw as
      select *, {pipeline_expr} as _pipeline_stage, try_cast(analysis_year as int) as _year
      from read_csv('{PROJECTS_CSV}', all_varchar=true, header=true)
    """)
    con.execute(f"""
      create table projects as
      select
        b.bank, r.bank_id, r.project_id, r.project_name,
        nullif(r.country_code, '') as iso3, nullif(r.country, '') as country_text,
        r._year as year, nullif(r.approval_date, '') as approval_date,
        nullif(r.sector_category_code, '') as dac_code, nullif(r.sector_category, '') as dac_name,
        coalesce(g.group_id, 'unallocated') as sector_group,
        (coalesce(r.data_quality_notes, '') like '%OECD DAC category inferred%') as dac_inferred,
        coalesce(nullif(r.instrument_category, ''), 'unspecified') as instrument,
        lower(nullif(r.concessional, '')) as concessional,
        nullif(r.loan_type, '') as loan_type,
        {split_exprs},
        {record_level_expr} as record_level,
        upper(nullif(r.loan_currency, '')) as currency,
        try_cast(r.loan_amount as double) as amount_original,
        try_cast(r.usd_nominal as double) as usd_nominal,
        try_cast(r.usd_constant_2025 as double) as usd_2025,
        try_cast(r.ppp_intl_constant_2025 as double) as ppp_2025,
        nullif(r.usd_conversion, '') as usd_conversion,
        case
          when r.bank_id <> 'eib' then null
          when exists (select 1 from eu where eu.iso3 = r.country_code
                       and (eu.s is null or r._year >= eu.s) and (eu.e is null or r._year <= eu.e)) then 'EU'
          when coalesce(r.country_code, '') = '' and ({grouping_test}) then 'EU'
          else 'Outside EU'
        end as eib_arm,
        nullif(r.status, '') as status,
        coalesce(nullif(r.project_url, ''), nullif(r.source_url, '')) as url
      from raw r
      join banks b using (bank_id)
      left join sector_groups g on g.dac_code = r.sector_category_code
      where r._year between {MIN_YEAR} and {MAX_YEAR}
        and coalesce(r._pipeline_stage, 0) <> 1
    """)
    dropped = con.execute(f"""
      select count(*) filter (where coalesce(_pipeline_stage, 0) = 1),
             count(*) filter (where _year is null or _year not between {MIN_YEAR} and {MAX_YEAR}),
             count(*) filter (where bank_id not in (select bank_id from banks)),
             count(*) filter (where bank_id in (select bank_id from banks)),
             count(*) filter (where bank_id in (select bank_id from banks) and coalesce(_pipeline_stage, 0) <> 1
                              and (_year is null or _year not between {MIN_YEAR} and {MAX_YEAR}))
      from raw""").fetchall()[0]
    # Latest date per bank among the operations kept: the approval date, or the
    # commitment date where a bank publishes none (CAF, EBRD, IsDB, part of ADB).
    # Pipeline projects are left out, since their dates are planned, not approved.
    commit_expr = "nullif(r.commitment_date, '')" if "commitment_date" in columns else "null"
    con.execute(f"""
      create table latest_dates as
      select b.bank, max(coalesce(nullif(r.approval_date, ''), {commit_expr})) as latest
      from raw r join banks b using (bank_id)
      where r._year between {MIN_YEAR} and {MAX_YEAR} and coalesce(r._pipeline_stage, 0) <> 1
      group by b.bank""")
    con.execute("drop table raw")

    # Lending per bank x country x year, from the loan rows themselves.
    con.execute("""
      create table lending as
      select bank, iso3, year,
        count(*) filter (where record_level is null) as n_operations,
        count(*) as n_records,
        count(*) filter (where record_level = 'unlisted remainder') as n_unlisted,
        count(*) filter (where usd_nominal is not null) as n_priced,
        count(*) filter (where usd_conversion in ('unconverted', 'excluded-currency-suspect')) as n_not_priced,
        sum(usd_nominal) as usd_nominal, sum(usd_2025) as usd_2025, sum(ppp_2025) as ppp_2025,
        count(*) filter (where usd_2025 is not null and ppp_2025 is null) as n_ppp_unpriced,
        sum(usd_2025) filter (where concessional = 'yes') as usd_2025_concessional,
        sum(usd_2025) filter (where eib_arm = 'EU') as usd_2025_eib_eu,
        sum(usd_nominal) filter (where eib_arm = 'EU') as usd_nominal_eib_eu,
        sum(ppp_2025) filter (where eib_arm = 'EU') as ppp_2025_eib_eu,
        sum(usd_nominal) filter (where record_level = 'unlisted remainder') as usd_nominal_unlisted,
        sum(usd_2025) filter (where record_level = 'unlisted remainder') as usd_2025_unlisted,
        sum(ppp_2025) filter (where record_level = 'unlisted remainder') as ppp_2025_unlisted
      from projects where iso3 is not null group by all
    """)

    elig_csv = ELIG / "data" / "output" / "eligibility.csv"
    con.execute(f"""
      create table elig as
      select coalesce(m.label, e.bank) as bank, e.iso3, cast(e.year as int) as year,
        try_cast(e.bank_exists as int) bank_exists, try_cast(e.member as int) member,
        try_cast(e.in_mandate as int) in_mandate, try_cast(e.window_ok as int) window_ok,
        try_cast(e.barred as int) barred, try_cast(e.eligible as int) eligible,
        try_cast(e.eligible_strict as int) eligible_strict, nullif(e.member_since, '') member_since,
        nullif(e.source, '') elig_source, nullif(e.note, '') elig_note
      from read_csv('{elig_csv}', all_varchar=true) e
      left join (select unnest(?) as code, unnest(?) as label) m on m.code = e.bank
    """, [list(LABEL_FROM_ELIG), list(LABEL_FROM_ELIG.values())])

    con.execute("""
      create table dyad as
      with keys as (select bank, iso3, year from elig union select bank, iso3, year from lending)
      select k.bank, k.iso3, k.year,
        coalesce(k.year between b.coverage_start_year and b.coverage_end_year, false) as in_coverage,
        e.bank_exists, e.member, e.in_mandate, e.window_ok, e.barred, e.eligible, e.eligible_strict,
        e.member_since, e.elig_source, e.elig_note,
        -- Revealed by what the banks list (operations, or the report-only banks'
        -- totals), not by the top-ups, as in the thesis and mdb_eligibility.
        case when e.eligible = 1 then 'rule' when l.n_records - l.n_unlisted > 0 then 'revealed' end as eligibility_basis,
        -- lending: real zero inside coverage, NULL ("not covered") outside it
        case when l.n_operations is not null then l.n_operations
             when k.year between b.coverage_start_year and b.coverage_end_year then 0 end as n_operations,
        case when l.n_records is not null then l.n_records
             when k.year between b.coverage_start_year and b.coverage_end_year then 0 end as n_records,
        coalesce(l.n_not_priced, case when k.year between b.coverage_start_year and b.coverage_end_year then 0 end) as n_not_priced,
        case when l.n_operations is not null then coalesce(l.usd_nominal, 0)
             when k.year between b.coverage_start_year and b.coverage_end_year then 0 end as usd_nominal,
        case when k.year > 2025 then null
             when l.n_operations is not null then coalesce(l.usd_2025, 0)
             when k.year between b.coverage_start_year and b.coverage_end_year then 0 end as usd_2025,
        case when k.year > 2025 then null
             when l.n_operations is not null then (case when l.n_ppp_unpriced > 0 then null else coalesce(l.ppp_2025, 0) end)
             when k.year between b.coverage_start_year and b.coverage_end_year then 0 end as ppp_2025,
        l.usd_2025_concessional, l.usd_2025_eib_eu, l.usd_nominal_eib_eu, l.ppp_2025_eib_eu,
        -- Of the amounts above, the approvals a bank's annual report shows but
        -- its list does not (the scraper's report top-ups); NULL when none.
        l.usd_nominal_unlisted,
        case when k.year <= 2025 then l.usd_2025_unlisted end as usd_2025_unlisted,
        case when k.year <= 2025 and coalesce(l.n_ppp_unpriced, 0) = 0 then l.ppp_2025_unlisted end as ppp_2025_unlisted,
        -- The EIB arm of the whole row, by the projects' rule: the recipient is an
        -- EU member that year (EIB inside the EU) or not (EIB Global), so the site
        -- can show either arm on its own, also in years without lending.
        case when k.bank <> 'EIB' then null
             when exists (select 1 from eu where eu.iso3 = k.iso3
                          and (eu.s is null or k.year >= eu.s) and (eu.e is null or k.year <= eu.e)) then 'EU'
             else 'Outside EU' end as eib_arm
      from keys k
      join banks b using (bank)
      left join elig e using (bank, iso3, year)
      left join lending l using (bank, iso3, year)
      order by bank, iso3, year
    """)

    con.execute("""
      create table unallocated as
      select bank, year, count(*) filter (where record_level is null) as n_operations,
        count(*) as n_records,
        count(*) filter (where usd_conversion in ('unconverted', 'excluded-currency-suspect')) as n_not_priced,
        sum(usd_nominal) as usd_nominal, sum(usd_2025) as usd_2025, sum(ppp_2025) as ppp_2025,
        sum(usd_nominal) filter (where record_level = 'unlisted remainder') as usd_nominal_unlisted,
        sum(usd_2025) filter (where record_level = 'unlisted remainder') as usd_2025_unlisted,
        sum(ppp_2025) filter (where record_level = 'unlisted remainder') as ppp_2025_unlisted,
        sum(usd_nominal) filter (where record_level = 'bank-year total') as usd_nominal_bank_total,
        sum(usd_2025) filter (where record_level = 'bank-year total') as usd_2025_bank_total,
        sum(ppp_2025) filter (where record_level = 'bank-year total') as ppp_2025_bank_total,
        sum(usd_2025) filter (where eib_arm = 'EU') as usd_2025_eib_eu,
        sum(usd_nominal) filter (where eib_arm = 'EU') as usd_nominal_eib_eu,
        sum(ppp_2025) filter (where eib_arm = 'EU') as ppp_2025_eib_eu,
        string_agg(distinct country_text, '; ' order by country_text) as groupings,  -- same text on every rebuild
        case when max(bank) = 'EIB' then count(*) filter (where eib_arm = 'EU' and record_level is null) end as n_operations_eib_eu,
        case when max(bank) = 'EIB' then count(*) filter (where eib_arm = 'EU' and usd_conversion in ('unconverted', 'excluded-currency-suspect')) end as n_not_priced_eib_eu
      from projects where iso3 is null group by all order by bank, year
    """)

    membership_csv = ELIG / "data" / "output" / "membership.csv"
    weights_csv = ELIG / "data" / "extracted" / "shareholder_weights.csv"
    # A shareholder its bank has sanctioned or suspended (the eligibility
    # data's bar events of those kinds, not arrears) is taken to have no say
    # over the bank's lending from the year the measure starts until the year
    # it ends: Russia and Belarus at the EBRD, for instance. The site infers
    # this; the banks still list the country's shares and votes.
    bars_csv = ELIG / "data" / "manual" / "bar_events.csv"
    con.execute(f"""
      create temp table sanctions as
      select bank, iso3, event_type, cast(left(start_date, 4) as int) as start_year,
        try_cast(left(nullif(end_date, ''), 4) as int) as end_year
      from read_csv('{bars_csv}', all_varchar=true)
      where event_type in ('sanctions_suspension', 'membership_suspension') and coalesce(start_date, '') <> ''
        and bank not in (select unnest(?))
    """, [sorted(INFLUENCE_KEPT)])
    con.execute(f"""
      create table membership as
      select coalesce(m.label, x.bank) as bank, x.iso3, cast(x.year as int) as year,
        try_cast(x.member as int) member, try_cast(x.recipient_status as int) recipient_status,
        try_cast(x.capital_share_pct as double) capital_share_pct,
        try_cast(x.voting_power_pct as double) voting_power_pct,
        nullif(x.accession_date, '') accession_date, nullif(x.imf_group, '') imf_group,
        (coalesce(x.recipient_source, '') like '%mirrors member%') as recipient_placeholder,
        try_cast(w.weight_pct as double) weight_pct, nullif(w.weight_basis, '') weight_basis,
        try_cast(w.weight_source_year as int) weight_source_year,
        exists (select 1 from sanctions s where s.bank = x.bank and s.iso3 = x.iso3
                and cast(x.year as int) >= s.start_year and (s.end_year is null or cast(x.year as int) < s.end_year)) as sanctioned
      from read_csv('{membership_csv}', all_varchar=true) x
      left join read_csv('{weights_csv}', all_varchar=true) w using (bank, iso3, year)
      left join (select unnest(?) as code, unnest(?) as label) m on m.code = x.bank
      order by bank, iso3, year
    """, [list(LABEL_FROM_ELIG), list(LABEL_FROM_ELIG.values())])

    # Influence: a shareholder's weight in a bank times everything that bank lent that
    # year (country-allocated and regional alike), per price basis; none while
    # the bank's sanctions or suspension last. A sanctioned shareholder's weight
    # is not passed on to the others.
    con.execute("""
      create table bank_year as
      select bank, year, sum(usd_nominal) usd_nominal, sum(usd_2025) usd_2025, sum(ppp_2025) ppp_2025,
             count(*) filter (where record_level is null) n_operations, count(*) n_records
      from projects group by all
    """)
    con.execute("""
      create table influence as
      select m.iso3, m.bank, m.year, m.weight_pct, m.weight_basis, m.sanctioned,
        (case when m.sanctioned then 0 else 1 end) * m.weight_pct / 100 * bt.usd_nominal as influence_usd_nominal,
        case when m.year <= 2025 then (case when m.sanctioned then 0 else 1 end) * m.weight_pct / 100 * bt.usd_2025 end as influence_usd_2025,
        case when m.year <= 2025 then (case when m.sanctioned then 0 else 1 end) * m.weight_pct / 100 * bt.ppp_2025 end as influence_ppp_2025
      from membership m join bank_year bt using (bank, year)
      where m.member = 1 and m.weight_pct > 0
      order by iso3, bank, year
    """)

    # Small aggregates for pages that do not need every loan row: sector mix by
    # bank x country x year (regional rows keep iso3 NULL), and loan currency by
    # bank x year. Constant-price and PPP sums stay NULL for 2026, as in the dyad.
    # sector_cy is the lending cube: every split a page filters by (sector,
    # instrument, EIB arm, guarantee, recipient), with the measures the dyad
    # has, so data.js lending() can rebuild dyad rows for any guarantee and
    # recipient filter. A blank guarantee or recipient means "not stated".
    con.execute(f"""
      create table sector_cy as
      select bank, iso3, year, sector_group, instrument, eib_arm, guarantee, recipient_sector,
        count(*) filter (where record_level is null) as n_operations,
        count(*) as n_records,
        count(*) filter (where dac_inferred) as n_inferred,
        count(*) filter (where usd_conversion in ('unconverted', 'excluded-currency-suspect')) as n_not_priced,
        count(*) filter (where usd_2025 is not null and ppp_2025 is null) as n_ppp_unpriced,
        sum(usd_nominal) as usd_nominal,
        case when year <= {PRICED_LAST_YEAR} then sum(usd_2025) end as usd_2025,
        case when year <= {PRICED_LAST_YEAR} then sum(ppp_2025) end as ppp_2025,
        case when year <= {PRICED_LAST_YEAR} then sum(usd_2025) filter (where concessional = 'yes') end as usd_2025_concessional,
        sum(usd_nominal) filter (where dac_inferred) as usd_nominal_inferred,
        case when year <= {PRICED_LAST_YEAR} then sum(usd_2025) filter (where dac_inferred) end as usd_2025_inferred,
        case when year <= {PRICED_LAST_YEAR} then sum(ppp_2025) filter (where dac_inferred) end as ppp_2025_inferred
      from projects group by bank, iso3, year, sector_group, instrument, eib_arm, guarantee, recipient_sector
      order by bank, iso3, year, sector_group, instrument, guarantee, recipient_sector
    """)
    con.execute(f"""
      create table currency_year as
      select bank, year, coalesce(currency, 'not reported') as currency, eib_arm,
        count(*) filter (where record_level is null) as n_operations,
        count(*) as n_records,
        count(*) filter (where usd_conversion in ('unconverted', 'excluded-currency-suspect')) as n_not_priced,
        sum(amount_original) as amount_original,
        sum(usd_nominal) as usd_nominal,
        case when year <= {PRICED_LAST_YEAR} then sum(usd_2025) end as usd_2025,
        case when year <= {PRICED_LAST_YEAR} then sum(ppp_2025) end as ppp_2025
      from projects group by bank, year, coalesce(currency, 'not reported'), eib_arm
      order by bank, year, currency
    """)

    bank_stats(con, banks)

    cabei = SCRAPER / "output" / "dyad_country_year.csv"
    if "cabei_private_usd_2025" in csv_columns(cabei):
        con.execute(f"""
          create table cabei_private as
          select country_code as iso3, cast(year as int) as year,
            try_cast(cabei_private_n as int) n, try_cast(cabei_private_usd_nominal as double) usd_nominal,
            try_cast(cabei_private_usd_2025 as double) usd_2025, try_cast(cabei_private_ppp_2025 as double) ppp_2025
          from read_csv('{cabei}', all_varchar=true)
          where bank_id = 'cabei' and try_cast(cabei_private_n as int) > 0
        """)
    else:
        con.execute("create table cabei_private(iso3 varchar, year int, n int, usd_nominal double, usd_2025 double, ppp_2025 double)")

    # collected: every record of the covered banks; the site keeps the approved
    # operations dated 2002 on, i.e. collected - pipeline_dropped - undated_dropped.
    return {"collected": dropped[3], "pipeline_dropped": dropped[0], "undated_dropped": dropped[4],
            "out_of_window": dropped[1], "other_banks": dropped[2]}


def borrower_votes() -> list[dict]:
    """The thesis's Table 4 column per bank-year (eligibility codes): the share of
    votes held by members the bank can lend to.

    Computed here, by mdb_eligibility's own code (report_recipient_votes.bank_years),
    from the membership.csv and eligibility.csv this build reads anyway. The report
    that code writes (data/output/reports/recipient_votes.csv) is not read: git does
    not track it and only `make validate` rewrites it, so after a rebuild of
    membership or eligibility it can lag behind them. Appended to sys.path, not put
    first, so the scripts folder can never stand in for a standard module."""
    scripts = str(ELIG / "scripts")
    sys.path.append(scripts)  # the script imports its neighbour _panel
    try:
        import report_recipient_votes as table4
    finally:
        sys.path.remove(scripts)
    output = ELIG / "data" / "output"
    return table4.bank_years(table4.read_csv(output / "membership.csv"), table4.read_csv(output / "eligibility.csv"))


def bank_stats(con: duckdb.DuckDBPyConnection, banks: list[dict]) -> None:
    """Port of the thesis's vote_power_gini_v2.do, plus other bank-year indicators.

    Basis per bank-year: voting power if the members' voting shares sum to at least
    VOTE_COVER_PCT, else capital; CAPITAL_BASIS_BANKS always capital. Shareholders are
    members with a positive share on that basis. gini = 2*sum(i*w)/(n*sum(w)) - (n+1)/n,
    gini_adj = gini*n/(n-1). AIIB years without published votes use the Article 28
    votes computed in mdb_eligibility. The borrower vote share is the thesis's Table 4
    column (borrower_votes), left blank for a bank whose eligibility is not coded
    (the OPEC Fund): with no member's status known, it would read 0%."""

    computed = ELIG / "data" / "extracted" / "aiib_voting_computed.csv"
    if computed.is_file():
        con.execute(f"""
          create or replace temp table vote_extra as
          select 'AIIB' as bank, iso3, cast(year as int) as year, try_cast(computed_voting_pct as double) as computed_vote
          from read_csv('{computed}', all_varchar=true) where try_cast(computed_voting_pct as double) is not null
        """)
    else:
        print(f"warning: {computed} missing; AIIB's Gini falls back to capital shares", file=sys.stderr)
        con.execute("create or replace temp table vote_extra(bank varchar, iso3 varchar, year int, computed_vote double)")
    con.execute("""
      create or replace temp table members_for_stats as
      select m.* replace (coalesce(m.voting_power_pct, x.computed_vote) as voting_power_pct),
             (m.voting_power_pct is null and x.computed_vote is not null) as vote_computed
      from membership m left join vote_extra x using (bank, iso3, year)
      where m.member = 1
    """)

    con.execute(f"""
      create table bank_stats as
      with m as (select * from members_for_stats),
      basis as (
        select bank, year, sum(voting_power_pct) vsum, sum(capital_share_pct) csum,
          case when bank in (select unnest(?)) then (case when sum(capital_share_pct) > 0 then 'capital' else 'none' end)
               when sum(voting_power_pct) >= {VOTE_COVER_PCT} then 'voting'
               when sum(capital_share_pct) > 0 then 'capital' else 'none' end as basis,
          count(*) n_members
        from m group by bank, year
      ),
      w as (
        select m.bank, m.year, m.iso3, m.recipient_status, m.recipient_placeholder, m.imf_group, m.vote_computed, b.basis,
          case when b.basis = 'voting' then m.voting_power_pct else m.capital_share_pct end as w
        from m join basis b using (bank, year)
      ),
      ranked as (
        select *, row_number() over (partition by bank, year order by w, iso3) as i,
               count(*) over (partition by bank, year) as n
        from w where w > 0
      ),
      g as (
        select bank, year,
          case when any_value(basis) = 'voting' and bool_or(vote_computed) then 'voting (computed, Art. 28)' else any_value(basis) end as basis,
          count(*) n_shareholders, sum(w) w_total,
          case when count(*) >= 2 then 2 * sum(i * w) / (count(*) * sum(w)) - (count(*) + 1) / count(*) end as gini,
          100 * max(w) / sum(w) as top_share_pct,
          arg_max(iso3, w) as top_shareholder,
          100 * coalesce(sum(w) filter (where iso3 in (select unnest(?))), 0) / sum(w) as g7_vote_pct,
          100 * coalesce(sum(w) filter (where imf_group = 'emde'), 0) / sum(w) as emde_vote_pct,
          100 * coalesce(sum(w) filter (where imf_group = 'advanced'), 0) / sum(w) as advanced_vote_pct
        from ranked group by bank, year
      ),
      -- Eligibility counts need no lending data: every year the bank existed.
      -- Lending figures only inside the bank's country data coverage, where a
      -- country counts as lent to when it has any lending record (an operation,
      -- or a total from an annual report or a top-up to one).
      lend as (
        select bank, year,
          sum(usd_2025) filter (where in_coverage and (eligible = 1 or eligibility_basis = 'revealed')) usd_2025,
          100 * sum(usd_2025_concessional) filter (where in_coverage) / nullif(sum(usd_2025) filter (where in_coverage), 0) as concessional_pct,
          case when bool_or(bank_exists = 1) then count(*) filter (where eligible = 1) end as n_eligible,
          case when bool_or(in_coverage) then count(*) filter (where in_coverage and n_records > 0) end as n_recipients,
          case when bool_or(in_coverage) then 100 * count(*) filter (where in_coverage and eligible = 1 and n_records > 0)
            / nullif(count(*) filter (where in_coverage and eligible = 1), 0) end as lending_incidence_pct
        from dyad group by bank, year
      )
      select bank, year,
        g.gini, case when g.n_shareholders >= 2 then g.gini * g.n_shareholders / (g.n_shareholders - 1) end as gini_adj,
        g.basis, b.n_members, g.n_shareholders, g.top_share_pct, g.top_shareholder,
        g.g7_vote_pct, g.emde_vote_pct, g.advanced_vote_pct,
        l.usd_2025, l.concessional_pct, l.n_eligible, l.n_recipients, l.lending_incidence_pct
      from g full join lend l using (bank, year)
      left join basis b using (bank, year)
      order by bank, year
    """, [CAPITAL_BASIS_BANKS, G7])

    classification = ELIG / "data" / "manual" / "bank_classification.csv"
    unga = ELIG / "data" / "extracted" / "unga_bank_year_reference_points.csv"
    coded = {b["elig_code"] for b in banks if b["has_eligibility"]}
    con.execute("create or replace temp table recipient_votes(bank varchar, year int, borrower_vote_pct double, "
                "borrower_vote_unknown_pct double, data_error_year boolean)")
    con.executemany("insert into recipient_votes values (?, ?, ?, ?, ?)",
                    [(LABEL_FROM_ELIG.get(r["bank"], r["bank"]), r["year"], r["recipient_share_pct"],
                      r["unknown_share_pct"], r["excluded"] == 1)
                     for r in borrower_votes() if r["bank"] in coded])
    con.execute("create or replace temp table thesis_typology(bank varchar, typology varchar, typology_source varchar)")
    con.executemany("insert into thesis_typology values (?, ?, ?)",
                    [(bank, kind, source) for bank, (kind, source) in THESIS_TYPOLOGY.items()])
    # The eligibility files use the eligibility codes (AsDB, IDBInvest, ...):
    # relabelled like every other table here.
    con.execute(f"""
      create or replace table bank_stats as
      with labels as (select unnest(?) as code, unnest(?) as label),
      classification as (
        select coalesce(l.label, c.bank) as bank, c.ray_governance_type
        from read_csv('{classification}', all_varchar=true) c left join labels l on l.code = c.bank
      ),
      unga as (
        select coalesce(l.label, u.bank) as bank, cast(u.year as int) as year,
          try_cast(u.coalition_ip_all as double) coalition_ip_all, try_cast(u.hegemonic_ip_all as double) hegemonic_ip_all
        from read_csv('{unga}', all_varchar=true) u left join labels l on l.code = u.bank
      )
      select s.*, r.borrower_vote_pct, r.borrower_vote_unknown_pct, coalesce(r.data_error_year, false) as data_error_year,
        t.typology, t.typology_source, c.ray_governance_type,
        u.coalition_ip_all as unga_coalition_ip, u.hegemonic_ip_all as unga_hegemon_ip
      from bank_stats s
      left join recipient_votes r using (bank, year)
      left join thesis_typology t using (bank)
      left join classification c using (bank)
      left join unga u using (bank, year)
      order by bank, year
    """, [list(LABEL_FROM_ELIG), list(LABEL_FROM_ELIG.values())])


def countries(con: duckdb.DuckDBPyConnection) -> list[dict]:
    import openpyxl
    import pycountry

    # Places the World Bank's regions leave out go with their neighbours.
    REGION_FALLBACK = {**dict.fromkeys(["VAT", "SMR", "LIE", "MCO", "AND", "XKX"], "Europe & Central Asia"),
                       **dict.fromkeys(["AIA", "MSR"], "Latin America & Caribbean"),
                       **dict.fromkeys(["COK", "NIU", "TWN"], "East Asia & Pacific")}
    names, income = {}, {}
    workbook = openpyxl.load_workbook(ELIG / "data" / "raw" / "oghist" / "CLASS_hist.xlsx", read_only=True)
    for row in workbook["list"].iter_rows(min_row=2, values_only=True):
        code, name, year, _fcv, income_group = row[:5]
        if code and name:
            names[code] = name
            if income_group and (code not in income or year >= income[code][0]):
                income[code] = (year, income_group)
    regions = dict(con.execute(f"""
      select iso3, arg_max(wb_region, cast(year as int))
      from read_csv('{ELIG / "data" / "extracted" / "control_variables.csv"}', all_varchar=true)
      where coalesce(wb_region, '') <> '' group by iso3""").fetchall())
    eu = {}
    for iso3, start, end in con.execute("select iso3, s, e from eu").fetchall():
        eu[iso3] = {"from": start, "to": end}
    used = {row[0] for row in con.execute(
        "select iso3 from dyad union select iso3 from membership union select iso3 from projects where iso3 is not null").fetchall()}
    fallback = dict(con.execute("select iso3, any_value(country_text) from projects where iso3 is not null group by iso3").fetchall())
    out = []
    for iso3 in sorted(used):
        record = pycountry.countries.get(alpha_3=iso3)
        out.append({
            "iso3": iso3,
            "name": NAME_OVERRIDES.get(iso3) or names.get(iso3) or (record.name if record else None) or fallback.get(iso3) or iso3,
            "iso_numeric": ISO_NUMERIC_EXTRA.get(iso3, record.numeric if record else ""),
            "region": regions.get(iso3) or REGION_FALLBACK.get(iso3),
            "income_group": income.get(iso3, (None, None))[1],
            "income_year": income.get(iso3, (None, None))[0],
            "eu": eu.get(iso3),
        })
    return out


def write_parquet(con: duckdb.DuckDBPyConnection, table: str, name: str | None = None) -> Path:
    """Write one table for the site.

    Snappy, not zstd: the browser reads these files with hyparquet, which
    decodes Snappy natively, and every Parquet reader supports it. BIGINT
    counts become INTEGER so that JavaScript gets plain numbers instead of
    BigInt (the largest count is a few tens of thousands).
    """
    path = OUT / f"{name or table}.parquet"
    columns = con.execute(f"describe {table}").fetchall()
    select = ", ".join(
        f'cast("{name}" as integer) as "{name}"' if kind in {"BIGINT", "HUGEINT"} else f'"{name}"'
        for name, kind, *_ in columns
    )
    con.execute(
        f"copy (select {select} from {table}) to '{path}' "
        "(format parquet, compression snappy, row_group_size 100000)"
    )
    return path


def flows(con: duckdb.DuckDBPyConnection, banks: list[dict]) -> dict:
    """MDB disbursements and bilateral ODA, from the scraper's tables built on the OECD CRS.

    disbursements          bank x year x country: gross disbursements, for the
                           bank-years a source covers (none for the others: not
                           covered, never 0). The CRS's EIB rows are its lending
                           outside the EU.
    disbursement_coverage  bank x year: covered, partial or not covered, and why.
    bilateral              donor x year x country: bilateral ODA approved
                           (commitments) and disbursed, with the donor's DAC
                           status that year.
    bilateral_sectors      DAC status x year x country x sector group.
    oda_recipients         country x year on the DAC List of ODA Recipients,
                           the only recipients the CRS covers: those that
                           received bilateral ODA that year.

    A recipient outside the site's country list (a few small territories), and
    one that is not a country, has no iso3: it counts as unallocated, with no PPP.
    Debt relief is left out of both measures and both kinds of flow (the
    scraper leaves it out of the MDB disbursements); meta.json gives what was
    left out. Returns the donor list (donors.json) and the facts for meta.json.
    """
    manifest = json.loads(CRS_MANIFEST.read_text(encoding="utf-8"))
    con.execute("create or replace temp table bank_label(bank_id varchar, bank varchar)")
    con.executemany("insert into bank_label values (?, ?)", sorted((b["bank_id"], b["bank"]) for b in banks))
    con.execute("""create or replace temp table site_countries as
      select iso3 from dyad union select iso3 from membership union select iso3 from projects where iso3 is not null""")
    con.execute("create or replace temp table sector_map(code varchar, sector_group varchar)")
    con.executemany("insert into sector_map values (?, ?)", sorted((code, gid) for gid, _, codes in SECTOR_GROUPS for code in codes))
    country = "case when {c} in (select iso3 from site_countries) then {c} end"
    con.execute(f"""create or replace temp table disbursement_rows as
      select l.bank, cast(d.year as int) as year, {country.format(c="d.country_code")} as iso3, d.*
      from read_csv('{DISBURSEMENTS_CSV}', all_varchar = true) d join bank_label l using (bank_id)""")
    con.execute("""create or replace table disbursements as
      select bank, case when bank = 'EIB' then 'Outside EU' end as eib_arm, year, iso3,
             sum(cast(disbursement_usd as double)) as usd_nominal,
             sum(try_cast(disbursement_usd_2025 as double)) as usd_2025,
             case when iso3 is not null then sum(try_cast(disbursement_ppp_2025 as double)) end as ppp_2025,
             any_value(coverage) as coverage, any_value(source) as source
      from disbursement_rows group by bank, year, iso3 order by bank, year, iso3 nulls last""")
    unknown = con.execute(f"""select distinct bank_id from read_csv('{DISBURSEMENTS_CSV}', all_varchar = true)
                              where bank_id not in (select bank_id from bank_label)""").fetchall()
    if unknown:
        raise SystemExit(f"error: disbursements for banks not in banks.json: {unknown}")
    con.execute(f"""create or replace table disbursement_coverage as
      select l.bank, cast(c.year as int) as year, c.source, c.status, nullif(c.note, '') as note,
             try_cast(c.commitment_usd as double) as source_commitment_usd,
             try_cast(c.disbursement_usd as double) as source_disbursement_usd,
             try_cast(c.debt_relief_usd as double) as debt_relief_usd,
             nullif(c.windows_reported, '') as windows_reported,
             nullif(c.windows_without_disbursements, '') as windows_without_disbursements
      from read_csv('{DISBURSEMENT_COVERAGE_CSV}', all_varchar = true) c join bank_label l using (bank_id)
      qualify row_number() over (partition by l.bank, c.year order by (c.chosen = 'yes') desc, c.source) = 1
      order by l.bank, year""")
    measures = """sum(cast(commitment_usd as double)) as approved_usd_nominal,
             sum(try_cast(commitment_usd_2025 as double)) as approved_usd_2025,
             case when iso3 is not null then sum(try_cast(commitment_ppp_2025 as double)) end as approved_ppp_2025,
             sum(cast(disbursement_usd as double)) as disbursed_usd_nominal,
             sum(try_cast(disbursement_usd_2025 as double)) as disbursed_usd_2025,
             case when iso3 is not null then sum(try_cast(disbursement_ppp_2025 as double)) end as disbursed_ppp_2025"""
    con.execute(f"""create or replace temp table bilateral_debt as
      select cast(year as int) as year, dac_status,
             sum(cast(commitment_usd as double)) as approved_usd_nominal,
             sum(cast(disbursement_usd as double)) as disbursed_usd_nominal
      from read_csv('{BILATERAL_CSV}', all_varchar = true) where sector_category_code = '{DEBT_SECTOR}'
      group by all order by year, dac_status""")
    con.execute(f"""create or replace temp table bilateral_rows as
      select cast(year as int) as year, donor_code, donor_name, dac_status, {country.format(c="country_code")} as iso3,
             coalesce(m.sector_group, 'unallocated') as sector_group, b.* exclude (year, donor_code, donor_name, dac_status)
      from read_csv('{BILATERAL_CSV}', all_varchar = true) b left join sector_map m on m.code = b.sector_category_code
      where b.sector_category_code is distinct from '{DEBT_SECTOR}'""")
    con.execute(f"""create or replace table bilateral as
      select year, donor_code, dac_status, iso3, {measures}
      from bilateral_rows group by year, donor_code, dac_status, iso3 order by year, donor_code, iso3 nulls last""")
    con.execute(f"""create or replace table bilateral_sectors as
      select year, dac_status, iso3, sector_group, {measures}
      from bilateral_rows group by year, dac_status, iso3, sector_group
      order by year, dac_status, iso3 nulls last, sector_group""")
    con.execute("""create or replace table oda_recipients as
      select distinct iso3, year from bilateral
      where iso3 is not null and (approved_usd_nominal > 0 or disbursed_usd_nominal > 0) order by iso3, year""")
    statuses = con.execute("select count(*) from (select year, donor_code from bilateral group by all having count(distinct dac_status) > 1)").fetchone()[0]
    if statuses:
        raise SystemExit(f"error: {statuses} donor-years have more than one DAC status")
    rules = manifest["rules"]
    donors = []
    for code, name, first, last, total in con.execute("""
      select donor_code, arg_max(donor_name, year), min(year), max(year), sum(try_cast(disbursement_usd_2025 as double))
      from bilateral_rows group by donor_code order by 5 desc nulls last, donor_code""").fetchall():
        joined = rules["dac_joined"].get(code)
        donors.append({"donor_code": code, "name": name, "first_year": first, "last_year": last,
                       "dac_member_from": "before 2002" if code in rules["dac_before_2002"] else joined,
                       "disbursed_usd_2025": total})
    years = con.execute("select min(year), max(year) from bilateral").fetchone()
    mdb_debt = con.execute("""select bank, sum(debt_relief_usd) from disbursement_coverage
                              where debt_relief_usd > 0 group by bank order by 2 desc, bank""").fetchall()
    bilateral_debt = con.execute("select * from bilateral_debt").fetchall()
    return {
        "donors": donors,
        "meta": {
            "source": "OECD Creditor Reporting System (CRS), bulk files",
            "crs_files": [{"file": f["archive"], "rows": f["rows"], "sha256": f["sha256"]} for f in manifest["files"]],
            "years": list(years),
            "rules": rules,
            "n_donors": len(donors),
            "n_dac_donors_last_year": sum(1 for d in donors if d["dac_member_from"] == "before 2002"
                                          or (isinstance(d["dac_member_from"], int) and d["dac_member_from"] <= years[1])),
            "debt_relief_left_out": {
                "sector": DEBT_SECTOR,
                "mdb_disbursed_usd": {bank: round(usd) for bank, usd in mdb_debt},
                "bilateral": [{"year": y, "dac_status": s, "approved_usd_nominal": round(a), "disbursed_usd_nominal": round(d)}
                              for y, s, a, d in bilateral_debt],
            },
        },
    }


def logos_withheld(permissions: dict) -> list[str]:
    """The logos not cleared (neither free to use nor agreed to by the bank).
    Both editions leave their banks off the logo wheel; the public edition also
    leaves out the files."""
    return [code for code, logo in permissions["logos"].items() if logo["status"] not in LOGOS_SHOWN]


def private_gate() -> dict:
    """The private edition shows every record; its logo wheel leaves out the same
    banks as the public edition's."""
    permissions = json.loads(PERMISSIONS.read_text(encoding="utf-8"))
    return {"public": False, "records_withheld": [], "logos_withheld": logos_withheld(permissions)}


def public_gate() -> dict:
    """The public edition's limits, from permissions.json (default deny)."""
    permissions = json.loads(PERMISSIONS.read_text(encoding="utf-8"))
    missing = [bank for bank in BANK_ORDER if bank not in permissions["banks"]]
    if missing:
        raise SystemExit(f"error: {PERMISSIONS.name} has no entry for {', '.join(missing)}")
    return {
        "public": True,
        "permissions_checked": permissions["checked"],
        "records_shown": [b for b in BANK_ORDER if permissions["banks"][b]["records"] in RECORDS_SHOWN],
        "records_withheld": [b for b in BANK_ORDER if permissions["banks"][b]["records"] not in RECORDS_SHOWN],
        "logos_withheld": logos_withheld(permissions),
    }


def main() -> int:
    public = "--public" in sys.argv[1:]
    gate = public_gate() if public else private_gate()
    for path in (PROJECTS_CSV, ELIG / "data" / "output" / "eligibility.csv", ELIG / "data" / "output" / "membership.csv",
                 ELIG / "scripts" / "report_recipient_votes.py", BILATERAL_CSV, DISBURSEMENTS_CSV,
                 DISBURSEMENT_COVERAGE_CSV, CRS_MANIFEST):
        if not path.is_file():
            print(f"error: missing {path}", file=sys.stderr)
            return 2
    OUT.mkdir(parents=True, exist_ok=True)
    banks = load_banks()
    (OUT / "banks.json").write_text(json.dumps(banks, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    sectors = [{"group_id": gid, "group_name": gname, "dac_codes": codes} for gid, gname, codes in SECTOR_GROUPS]
    (OUT / "sectors.json").write_text(json.dumps(sectors, indent=1) + "\n", encoding="utf-8")

    con = duckdb.connect()
    # One thread: on several, DuckDB adds up floating-point numbers and orders
    # tied rows differently on each run, so a rebuild from the same inputs wrote
    # different files. The build takes about two seconds either way.
    con.execute("set threads = 1")
    counts = build(con, banks)
    # What the records kept are: operations, totals from annual reports, and
    # approvals topped up to a report (every lender, MDB or not).
    kept = con.execute("""select count(*), count(*) filter (where record_level is null),
                                 count(*) filter (where record_level in ('bank-year total', 'country-year total')),
                                 count(*) filter (where record_level = 'unlisted remainder') from projects""").fetchone()
    counts.update({"kept": kept[0], "operations": kept[1], "report_totals": kept[2], "unlisted_remainders": kept[3]})
    flow = flows(con, banks)
    (OUT / "donors.json").write_text(json.dumps(flow["donors"], indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    files = {}
    if public:
        # Operation-level records only for the banks whose terms or answers allow it.
        shown = ", ".join(f"'{bank}'" for bank in gate["records_shown"]) or "NULL"
        con.execute(f"create or replace table projects_public as select * from projects where bank in ({shown})")
    for table in ("projects", "dyad", "unallocated", "membership", "influence", "bank_stats", "cabei_private",
                  "sector_cy", "currency_year", "disbursements", "disbursement_coverage", "bilateral", "bilateral_sectors",
                  "oda_recipients"):
        source = "projects_public" if public and table == "projects" else table
        path = write_parquet(con, source, table)
        files[path.name] = {"rows": con.execute(f"select count(*) from {source}").fetchone()[0],
                            "bytes": path.stat().st_size, "sha256": sha256(path)}
    country_rows = countries(con)
    (OUT / "countries.json").write_text(json.dumps(country_rows, ensure_ascii=False) + "\n", encoding="utf-8")

    latest = dict(con.execute("select bank, latest from latest_dates").fetchall())
    vintage = {row[0]: {"latest_approval_date": latest.get(row[0]) or row[1], "first_year": row[2],
                        "last_year": row[3], "n_operations": row[4], "n_records": row[5], "n_unlisted": row[6],
                        "unlisted_years": row[7], "usd_nominal_unlisted": row[8], "n_country_totals": row[9],
                        "country_total_years": row[10], "n_years": row[11]}
               for row in con.execute("""select bank, max(approval_date), min(year), max(year),
                                                count(*) filter (where record_level is null), count(*),
                                                count(*) filter (where record_level = 'unlisted remainder'),
                                                count(distinct year) filter (where record_level = 'unlisted remainder'),
                                                sum(usd_nominal) filter (where record_level = 'unlisted remainder'),
                                                count(*) filter (where record_level = 'country-year total'),
                                                count(distinct year) filter (where record_level = 'country-year total'),
                                                count(distinct year)
                                         from projects group by bank order by bank""").fetchall()}  # same key order every build
    manifest_path = SCRAPER / "output" / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.is_file() else {}
    scraped = {}
    for bank_id, entry in (manifest.get("banks") or {}).items():
        scraped[bank_id] = entry.get("scraped_at") or entry.get("finished_at") or entry.get("completed_at")
    # The headline figures count the multilateral development banks only, not
    # the other multilateral lenders (OTHER_LENDERS), which the site shows as
    # a group of their own.
    others = ", ".join("'" + label.replace("'", "''") + "'" for label in OTHER_LENDERS)
    mdb_only = f"bank not in ({others})"
    # Totals from annual reports (the report-only banks' rows, and the
    # approvals topped up to a report) are not operations: their money
    # counts, their rows do not.
    operations = "record_level is null"
    headline = con.execute(f"""
      select sum(usd_nominal), sum(usd_2025) filter (where year <= 2025), sum(ppp_2025) filter (where year <= 2025),
             count(*) filter (where {operations}), count(distinct iso3),
             count(*) filter (where usd_conversion in ('unconverted', 'excluded-currency-suspect')),
             count(*) filter (where iso3 is not null and {operations})
      from projects where {mdb_only}""").fetchall()[0]
    # Last year's approvals, for the home page's opening question: the year
    # before the build, in current US$ (regional operations included).
    built_at = dt.datetime.now(dt.timezone.utc)
    last_year = built_at.year - 1
    last = con.execute(f"""
      select sum(usd_nominal), count(*) filter (where {operations}), count(distinct bank) from projects where year = ? and {mdb_only}""", [last_year]).fetchall()[0]
    # How far the guarantee and recipient splits reach, per bank: operations and
    # constant-2025 lending (2002-2025) by label, and where the labels came from
    # (the part of each basis before its colon: bank field, bank file, bank rule,
    # inferred). Blank keys are "not stated".
    splits: dict[str, dict] = {}
    for split, basis in (("guarantee", "guarantee_basis"), ("recipient_sector", "recipient_basis")):
        for bank, label, source, n, usd in con.execute(f"""
          select bank, coalesce({split}, ''), coalesce(split_part({basis}, ':', 1), ''),
                 count(*) filter (where record_level is null),
                 coalesce(sum(usd_2025) filter (where year <= {PRICED_LAST_YEAR}), 0)
          from projects group by all order by all""").fetchall():
            entry = splits.setdefault(bank, {}).setdefault(split, {"n": {}, "usd_2025": {}, "basis_n": {}})
            entry["n"][label] = entry["n"].get(label, 0) + n
            entry["usd_2025"][label] = entry["usd_2025"].get(label, 0) + usd
            if source:
                entry["basis_n"][source] = entry["basis_n"].get(source, 0) + n
    # The hand checks behind the inferred labels (the scraper's
    # docs/split_checks.csv), as counts only: no record leaves the scraper.
    split_checks: list[dict] = []
    checks_csv = SCRAPER / "docs" / "split_checks.csv"
    if checks_csv.is_file():
        with checks_csv.open(encoding="utf-8", newline="") as fh:
            for row in csv.DictReader(fh):
                key = (row["bank"], row["rule"])
                entry = next((e for e in split_checks if (e["bank"], e["rule"]) == key), None)
                if entry is None:
                    entry = {"bank": row["bank"], "rule": row["rule"], "sampled": 0, "agreed": 0}
                    split_checks.append(entry)
                entry["sampled"] += 1
                entry["agreed"] += row["agrees"] == "yes"
        for entry in split_checks:
            entry["kept"] = entry["agreed"] >= 0.95 * entry["sampled"]
    meta = {
        "built_at": built_at.isoformat(timespec="seconds"),
        "years": [MIN_YEAR, MAX_YEAR], "priced_last_year": PRICED_LAST_YEAR, "eib_global_from": EIB_GLOBAL_FROM,
        "sources": {
            "scraper": {"path_name": SCRAPER.name, **git_state(SCRAPER), "projects_sha256": sha256(PROJECTS_CSV)},
            "eligibility": {"path_name": ELIG.name, **git_state(ELIG)},
        },
        "scraped_at": scraped,
        "vintage": vintage,
        "counts": counts,
        "headline": {"usd_nominal": headline[0], "usd_2025_2002_2025": headline[1], "ppp_2025_2002_2025": headline[2],
                     "n_operations": headline[3], "n_operations_country": headline[6], "n_countries": headline[4], "n_not_priced": headline[5],
                     "n_banks": sum(b["group"] == "MDB" for b in banks),
                     "n_other_lenders": sum(b["group"] != "MDB" for b in banks)},
        "last_year": {"year": last_year, "usd_nominal": last[0], "n_operations": last[1], "n_banks_lending": last[2]},
        "files": files,
        "splits": splits,
        "split_checks": split_checks,
        "flows": flow["meta"],
        "build": gate,
    }
    dyad_manifest = SCRAPER / "output" / "dyad_manifest.json"
    if dyad_manifest.is_file():
        reference = json.loads(dyad_manifest.read_text(encoding="utf-8")).get("inputs", {}).get("reference", {})
        meta["reference_series"] = {key: {"url": value.get("url"), "retrieved_at": value.get("retrieved_at")}
                                    for key, value in reference.items()}
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1, default=str) + "\n", encoding="utf-8")

    for name, info in files.items():
        print(f"{name:24} {info['rows']:>8} rows {info['bytes'] / 1e6:6.2f} MB")
    print(f"countries.json           {len(country_rows):>8} countries")
    print(f"dropped: {counts}")
    print(f"headline: {meta['headline']}")
    print(f"last year: {meta['last_year']}")
    if public:
        print(f"public edition: records withheld for {', '.join(gate['records_withheld']) or 'none'}; "
              f"logos withheld: {', '.join(gate['logos_withheld']) or 'none'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Check the site's data snapshot (src/data/) before it is committed or deployed.

Fails (exit 1) on any broken invariant; prints deltas against the thesis baseline.

  1. Thesis reproduction (--baseline): rebuilds the export from the archived
     pre-refresh project file and requires every thesis bank's observation count
     and constant-2025 total to equal src/data/thesis_baseline.json (Tables 1-2).
  2. Every bank has loans and a vintage; banks.json, countries.json and the
     Parquet files agree on codes.
  3. Country rows + regional rows reconcile to the loan rows, per bank-year.
  4. Against the scraper's own dyad_country_year.csv, the only difference is the
     pipeline (not-yet-approved) operations the site leaves out.
  5. Shareholder weights sum to ~100% per bank-year on the basis used.
  6. EIB's EU and outside-EU parts add up to EIB; no constant-2025 or PPP
     amount exists for 2026 (the deflator and PPP series end in 2025).
  7.-8. Hand checks of the splits; votes held by borrowing members.
  9. Disbursements and bilateral ODA: rows only in bank-years a source covers
     (never a zero), one DAC status per donor-year, and totals that match the
     scraper's CRS tables, debt relief left out.

With --public DIR, checks the public edition (npm run build:public) instead:
nothing that src/data/permissions.json withholds may be left anywhere in DIR,
neither a withheld bank's operations, identifiers, links or names, nor a logo
that is not cleared. DIR is either a build (dist-public) or a source tree
about to be published (scripts/publish_public.js), with src/data/meta.json.

Usage:  .venv/bin/python scripts/check_site_data.py [--baseline]
        .venv/bin/python scripts/check_site_data.py --public dist-public
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("SITE_DATA_DIR", ROOT / "src" / "data"))
SCRAPER = Path(os.environ.get("MDB_SCRAPER_DIR", ROOT.parent / "mdbs_scraper_corrected")).resolve()
BASELINE_CSV = Path(os.environ.get(
    "MDB_BASELINE_PROJECTS_CSV",
    SCRAPER / "output" / "archive_before_2026-12-26_refresh" / "all_mdb_projects_usd.csv",
))
THESIS = json.loads((ROOT / "src" / "data" / "thesis_baseline.json").read_text(encoding="utf-8"))
ELIG_CODE = {"ADB": "AsDB"}
TOLERANCE = 1e-4  # 0.01%

# Banks whose share denominators include shareholders that are not countries,
# or not members, so members' weights sum below 100 (the remainder is shown as
# such on the site).
NON_COUNTRY_SHAREHOLDERS = {
    "OPEC Fund": "Qatar's shares: a member until 1 July 2019, it still holds them (about 3%)",
    "EBRD": "the European Union and the European Investment Bank (about 3% each)",
    "BOAD": "the BCEAO, the WAEMU states' central bank, and other institutions such as the EIB and the AfDB",
    "BDEAC": "the BEAC, the CEMAC states' central bank, and other institutions such as the AfDB and BADEA",
    "EADB": "its Class B shareholders, which are institutions",
}


class Checks:
    def __init__(self) -> None:
        self.failures: list[str] = []

    def require(self, ok: bool, message: str) -> None:
        print(("  ok   " if ok else "  FAIL ") + message)
        if not ok:
            self.failures.append(message)


def parquet(name: str, directory: Path = DATA) -> str:
    return f"'{directory / name}'"


def thesis_sample(con: duckdb.DuckDBPyConnection, directory: Path) -> dict[str, tuple[int, float, float]]:
    # What the banks list: the approvals topped up from annual reports
    # (usd_2025_unlisted) were not in the thesis's data.
    rows = con.execute(f"""
      select bank, count(*), sum(usd_2025 - coalesce(usd_2025_unlisted, 0)), sum(ppp_2025 - coalesce(ppp_2025_unlisted, 0))
      from {parquet('dyad.parquet', directory)}
      where bank in (select bank from read_json_auto('{directory / "banks.json"}') where thesis_sample)
        and year between 2002 and 2025 and (eligible = 1 or eligibility_basis = 'revealed')
      group by bank""").fetchall()
    return {bank: (n, usd or 0.0, ppp or 0.0) for bank, n, usd, ppp in rows}


def check_baseline(con: duckdb.DuckDBPyConnection, checks: Checks) -> None:
    print("1. Thesis reproduction from the archived pre-refresh data")
    if not BASELINE_CSV.is_file():
        checks.require(False, f"baseline project file not found: {BASELINE_CSV}")
        return
    with tempfile.TemporaryDirectory() as directory:
        env = {**os.environ, "MDB_PROJECTS_CSV": str(BASELINE_CSV), "SITE_DATA_DIR": directory}
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_site_data.py")], env=env, check=True,
                       stdout=subprocess.DEVNULL)
        sample = thesis_sample(con, Path(directory))
    n_total = usd_total = 0.0
    for bank, (n, usd, _ppp) in sorted(sample.items()):
        expected = THESIS["banks"][ELIG_CODE.get(bank, bank)]
        n_total += n
        usd_total += usd
        checks.require(n == expected["n_obs"] and abs(usd / expected["usd_2025"] - 1) <= TOLERANCE,
                       f"{bank}: {n} obs, {usd / 1e6:,.2f}m (thesis panel {expected['n_obs']}, "
                       f"{expected['usd_2025'] / 1e6:,.2f}m)")
    checks.require(int(n_total) == THESIS["total"]["n_obs"]
                   and abs(usd_total / THESIS["total"]["usd_2025"] - 1) <= TOLERANCE,
                   f"all thesis banks: {int(n_total)} obs, {usd_total / 1e6:,.2f}m "
                   f"(Table 2: {THESIS['thesis_tables']['table2_usd_2025_millions']['All banks']:,.2f}m; "
                   f"Table 1: {THESIS['thesis_tables']['table1_observations']['All banks']} obs, "
                   "one BADEA-Libya-2011 zero row since removed, see reconciliation)")


def check_live(con: duckdb.DuckDBPyConnection, checks: Checks) -> None:
    banks = json.loads((DATA / "banks.json").read_text(encoding="utf-8"))
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    countries = {c["iso3"]: c for c in json.loads((DATA / "countries.json").read_text(encoding="utf-8"))}

    print("2. Banks, vintages and codes")
    codes = {b["bank"] for b in banks}
    in_projects = {row[0] for row in con.execute(f"select distinct bank from {parquet('projects.parquet')}").fetchall()}
    checks.require(codes == in_projects, f"banks.json and projects agree ({len(codes)} banks)")
    # A bank whose source gives years only (MIGA's fiscal years, the OECD's
    # CRS) has no date at all; every other bank must have one.
    dated = {row[0] for row in con.execute(f"select distinct bank from {parquet('projects.parquet')} where approval_date is not null").fetchall()}
    missing_vintage = [b for b in codes if b in dated and not (meta["vintage"].get(b) or {}).get("latest_approval_date")]
    checks.require(not missing_vintage, f"every bank with dates has a latest approval date (missing: {missing_vintage or 'none'})")
    year_only = sorted(codes - dated)
    if year_only:
        print(f"  note banks with no approval dates (commitment dates or years only): {', '.join(year_only)}")
    used = {row[0] for row in con.execute(f"""
      select iso3 from {parquet('dyad.parquet')} union select iso3 from {parquet('projects.parquet')} where iso3 is not null
    """).fetchall()}
    checks.require(used <= set(countries), f"countries.json names every country code ({len(used)} used)")
    no_numeric = sorted(iso3 for iso3 in used if not countries[iso3].get("iso_numeric") and iso3 != "XKX")
    checks.require(not no_numeric, f"every country but Kosovo has an ISO numeric code for the map (missing: {no_numeric or 'none'})")

    print("3. Country + regional rows reconcile to loan rows, per bank-year")
    bad = con.execute(f"""
      with p as (select bank, year, sum(usd_nominal) nominal, sum(usd_2025) c2025 from {parquet('projects.parquet')} group by all),
           d as (select bank, year, sum(usd_nominal) nominal, sum(usd_2025) c2025 from {parquet('dyad.parquet')} group by all),
           u as (select bank, year, sum(usd_nominal) nominal, sum(usd_2025) c2025 from {parquet('unallocated.parquet')} group by all)
      select p.bank, p.year, p.nominal, coalesce(d.nominal, 0) + coalesce(u.nominal, 0)
      from p left join d using (bank, year) left join u using (bank, year)
      where abs(coalesce(p.nominal, 0) - coalesce(d.nominal, 0) - coalesce(u.nominal, 0)) > 1
         or abs(coalesce(p.c2025, 0) - coalesce(d.c2025, 0) - coalesce(u.c2025, 0)) > 1
    """).fetchall()
    checks.require(not bad, f"{len(bad)} bank-years off (first: {bad[:3]})")

    print("4. Against the scraper's dyad_country_year.csv: only pipeline operations and report top-ups differ")
    scraper_dyad = SCRAPER / "output" / "dyad_country_year.csv"
    scraper_projects = SCRAPER / "output" / "all_mdb_projects_usd.csv"
    if scraper_dyad.is_file() and scraper_projects.is_file():
        rows = con.execute(f"""
          with s as (select bank_id, sum(try_cast(usd_2025_total as double)) usd from read_csv('{scraper_dyad}', all_varchar=true)
                     where try_cast(year as int) <= 2025 group by bank_id),
               pipe as (select bank_id, coalesce(sum(try_cast(usd_constant_2025 as double)), 0) usd
                        from read_csv('{scraper_projects}', all_varchar=true)
                        where try_cast(pipeline_stage as int) = 1 and coalesce(country_code, '') <> ''
                          and try_cast(analysis_year as int) between 2002 and 2025 group by bank_id),
               site as (select b.bank_id, sum(d.usd_2025 - coalesce(d.usd_2025_unlisted, 0)) usd from {parquet('dyad.parquet')} d
                        join read_json_auto('{DATA / "banks.json"}') b using (bank) where d.year <= 2025 group by b.bank_id)
          select s.bank_id, s.usd, coalesce(pipe.usd, 0), coalesce(site.usd, 0)
          from s left join pipe using (bank_id) left join site using (bank_id) order by 1
        """).fetchall()
        for bank_id, scraper_usd, pipeline_usd, site_usd in rows:
            gap = (scraper_usd or 0) - pipeline_usd - site_usd
            checks.require(abs(gap) <= max(1.0, abs(scraper_usd or 0) * 1e-9),
                           f"{bank_id}: scraper {scraper_usd / 1e9:,.1f}bn = site {site_usd / 1e9:,.1f}bn "
                           f"+ pipeline {pipeline_usd / 1e9:,.1f}bn (gap {gap:,.0f})")
    else:
        print("  skip scraper outputs not found")

    print("5. Shareholder weights sum to ~100% per bank-year; influence")
    off = con.execute(f"""
      select bank, year, round(sum(weight_pct), 2) from {parquet('membership.parquet')}
      where member = 1 and weight_pct is not null group by all having abs(sum(weight_pct) - 100) > 1 order by 1, 2
    """).fetchall()
    unexpected = [row for row in off if row[2] > 101 or row[0] not in NON_COUNTRY_SHAREHOLDERS]
    checks.require(not unexpected, f"{len(unexpected)} bank-years off by more than 1pp: {unexpected[:8]}")
    for bank, holders in NON_COUNTRY_SHAREHOLDERS.items():
        gaps = [row[2] for row in off if row[0] == bank]
        if gaps:
            print(f"  note {bank}: country weights sum to {min(gaps)}-{max(gaps)}% in {len(gaps)} years; "
                  f"the rest is {holders}")
    # Influence is a shareholder's weight times all its bank lent that year,
    # and nothing while the bank's sanctions or suspension of it last.
    influence = con.execute(f"""
      with bt as (select bank, year, sum(usd_nominal) usd from {parquet('projects.parquet')} group by all)
      select count(*) filter (where i.sanctioned and (i.influence_usd_nominal <> 0 or coalesce(i.influence_usd_2025, 0) <> 0
                                                      or coalesce(i.influence_ppp_2025, 0) <> 0)),
             count(*) filter (where not i.sanctioned and abs(i.influence_usd_nominal - i.weight_pct / 100 * bt.usd) > 1),
             count(*) filter (where i.sanctioned),
             count(*) filter (where i.bank = 'EBRD' and i.iso3 = 'RUS' and ((i.year < 2014) = i.sanctioned)),
             count(*) filter (where i.bank = 'NDB' and (i.sanctioned or i.influence_usd_nominal = 0))
      from {parquet('influence.parquet')} i join bt using (bank, year)""").fetchone()
    checks.require(influence[:2] == (0, 0) and influence[3:] == (0, 0),
                   f"influence is weight × lending, 0 in the {influence[2]} sanctioned bank-years "
                   f"(EBRD–Russia from 2014; none at the NDB) ({influence[0]} sanctioned but not 0, "
                   f"{influence[1]} off, {influence[3]} EBRD–Russia years misflagged, {influence[4]} NDB rows at 0)")

    print("6. EIB split and 2026 pricing")
    eib = con.execute(f"""
      select count(*) filter (where usd_2025_eib_eu > usd_2025 + 1),
             count(*) filter (where bank <> 'EIB' and usd_2025_eib_eu is not null)
      from {parquet('dyad.parquet')}""").fetchone()
    checks.require(eib == (0, 0), f"EIB EU part never exceeds EIB and exists only for EIB ({eib})")
    # The site shows each EIB arm on its own by a row's eib_arm, so all of a
    # row's lending must be in that arm.
    arms = con.execute(f"""
      select count(*) filter (where bank = 'EIB' and eib_arm is null),
             count(*) filter (where bank <> 'EIB' and eib_arm is not null),
             count(*) filter (where bank = 'EIB' and usd_nominal > 0 and abs(coalesce(usd_nominal_eib_eu, 0)
                              - case when eib_arm = 'EU' then usd_nominal else 0 end) > 0.01)
      from {parquet('dyad.parquet')}""").fetchone()
    checks.require(arms == (0, 0, 0), f"every EIB country-year has one arm holding all its lending ({arms})")
    regional = con.execute(f"""
      select count(*) filter (where bank = 'EIB' and not (n_operations_eib_eu between 0 and n_operations)),
             count(*) filter (where bank = 'EIB' and not (n_not_priced_eib_eu between 0 and least(n_not_priced, n_operations_eib_eu))),
             count(*) filter (where bank <> 'EIB' and (n_operations_eib_eu is not null or n_not_priced_eib_eu is not null))
      from {parquet('unallocated.parquet')}""").fetchone()
    checks.require(regional == (0, 0, 0), f"EIB regional operations split into EU and outside ({regional})")
    bank_totals = con.execute(f"""
      with p as (select bank, year, sum(usd_nominal) nominal from {parquet('projects.parquet')}
                 where iso3 is null and record_level = 'bank-year total' group by all),
           u as (select bank, year, usd_nominal_bank_total nominal from {parquet('unallocated.parquet')}
                 where usd_nominal_bank_total is not null)
      select count(*) from p full join u using (bank, year) where abs(coalesce(p.nominal, 0) - coalesce(u.nominal, 0)) > 0.01
    """).fetchone()[0]
    checks.require(bank_totals == 0, f"regional rows carry the bank-wide report totals in their own columns ({bank_totals} off)")
    priced_2026 = con.execute(f"""
      select count(*) from {parquet('dyad.parquet')} where year = 2026 and (usd_2025 is not null or ppp_2025 is not null)
    """).fetchone()[0]
    checks.require(priced_2026 == 0, f"no constant-2025/PPP amount for 2026 ({priced_2026} found)")
    # CAF's IATI files link to its old website, which no longer serves those
    # addresses (the scraper's adapters/caf.caf_project_url rewrites them).
    old_caf = con.execute(f"""
      select count(*) from {parquet('projects.parquet')}
      where bank = 'CAF' and regexp_matches(url, '^https?://(www\\.)?caf\\.com/es/proyectos/')
    """).fetchone()[0]
    checks.require(old_caf == 0, f"no CAF link uses CAF's old project addresses ({old_caf} found)")

    print("7. Guarantee and recipient splits")
    # The filters rebuild totals from the lending cube; with both at All the
    # cube must give back exactly the unfiltered country and regional rows.
    cube_off = con.execute(f"""
      with c as (select bank, year, sum(usd_nominal) nominal, sum(usd_2025) c2025, sum(n_operations) n, sum(n_records) r
                 from {parquet('sector_cy.parquet')} group by all),
           d as (select bank, year, sum(usd_nominal) nominal, sum(usd_2025) c2025, sum(n_operations) n, sum(n_records) r
                 from {parquet('dyad.parquet')} group by all),
           u as (select bank, year, sum(usd_nominal) nominal, sum(usd_2025) c2025, sum(n_operations) n, sum(n_records) r
                 from {parquet('unallocated.parquet')} group by all)
      select c.bank, c.year, c.nominal, coalesce(d.nominal, 0) + coalesce(u.nominal, 0)
      from c left join d using (bank, year) left join u using (bank, year)
      where abs(coalesce(c.nominal, 0) - coalesce(d.nominal, 0) - coalesce(u.nominal, 0)) > 1
         or abs(coalesce(c.c2025, 0) - coalesce(d.c2025, 0) - coalesce(u.c2025, 0)) > 1
         or coalesce(c.n, 0) <> coalesce(d.n, 0) + coalesce(u.n, 0)
         or coalesce(c.r, 0) <> coalesce(d.r, 0) + coalesce(u.r, 0)
    """).fetchall()
    checks.require(not cube_off, f"the lending cube adds up to the country and regional rows per bank-year "
                                 f"({len(cube_off)} off; first: {cube_off[:3]})")
    labels = con.execute(f"""
      select count(*) filter (where guarantee not in ('Sovereign', 'Non-sovereign')),
             count(*) filter (where recipient_sector not in ('Public', 'Private')),
             count(*) filter (where (guarantee is null) <> (guarantee_basis is null)),
             count(*) filter (where (recipient_sector is null) <> (recipient_basis is null))
      from {parquet('projects.parquet')}""").fetchone()
    checks.require(labels == (0, 0, 0, 0), f"labels take only their stated values, each with its basis ({labels})")
    # The IBRD and IDA lend only to governments or under their guarantee.
    world_bank = con.execute(f"""
      select bank, count(*), count(*) filter (where guarantee = 'Sovereign' and recipient_sector = 'Public')
      from {parquet('projects.parquet')} where bank in ('IBRD', 'IDA') group by 1 order by 1""").fetchall()
    for bank, n, sovereign_public in world_bank:
        checks.require(n == sovereign_public, f"{bank}: {sovereign_public:,} of {n:,} operations sovereign and public")
    labelled = {bank: sum(v for k, v in entry.get("guarantee", {}).get("n", {}).items() if k)
                for bank, entry in meta.get("splits", {}).items()}
    print("  note banks with no guarantee label: " + (", ".join(sorted(b for b, n in labelled.items() if not n)) or "none"))
    failed = [c for c in meta.get("split_checks", []) if not c["kept"]]
    print(f"  note {len(meta.get('split_checks', []))} hand checks in meta.json; not in use: "
          + (", ".join(f"{c['bank']} ({c['agreed']} of {c['sampled']})" for c in failed) or "none"))

    print("8. Votes held by borrowing members (the thesis's Table 4 column)")
    # Every bank-year with shareholders has the share when the bank's
    # eligibility is coded, and none when it is not: a gap means the build
    # lost a bank (a code it could not relabel, say), not that data are missing.
    coded = sorted(b["bank"] for b in banks if b["has_eligibility"])
    votes = con.execute(f"""
      select count(*) filter (where bank in (select unnest(?)) and n_shareholders > 0 and borrower_vote_pct is null),
             count(*) filter (where bank not in (select unnest(?)) and borrower_vote_pct is not null),
             count(*) filter (where borrower_vote_pct < 0 or borrower_vote_unknown_pct < 0
                              or borrower_vote_pct + borrower_vote_unknown_pct > 100.01),
             count(*) filter (where borrower_vote_pct is not null),
             list(distinct bank) filter (where bank in (select unnest(?)) and n_shareholders > 0 and borrower_vote_pct is null)
      from {parquet('bank_stats.parquet')}""", [coded, coded, coded]).fetchone()
    checks.require(votes[0] == 0, f"every bank-year with shareholders has the share where eligibility is coded "
                                  f"({votes[3]} bank-years; missing: {sorted(votes[4] or []) or 'none'})")
    checks.require(votes[1] == 0, f"no share where eligibility is not coded ({votes[1]} found)")
    checks.require(votes[2] == 0, f"borrower and unknown shares within 0-100% ({votes[2]} outside)")

    check_flows(con, checks, banks, meta)

    print("Deltas against the thesis panel (eligible view, 2002-2025; informational)")
    live = thesis_sample(con, DATA)
    for bank, (n, usd, _ppp) in sorted(live.items()):
        expected = THESIS["banks"][ELIG_CODE.get(bank, bank)]
        print(f"  {bank:6} obs {n:5} ({n - expected['n_obs']:+4})   constant-2025 {usd / 1e6:13,.0f}m "
              f"({(usd / expected['usd_2025'] - 1) * 100:+6.2f}%)")
    total = sum(v[1] for v in live.values())
    print(f"  all    obs {sum(v[0] for v in live.values()):5}           constant-2025 {total / 1e6:13,.0f}m "
          f"({(total / THESIS['total']['usd_2025'] - 1) * 100:+6.2f}%)")


def check_flows(con: duckdb.DuckDBPyConnection, checks: Checks, banks: list[dict], meta: dict) -> None:
    """9. MDB disbursements and bilateral ODA, against the scraper's CRS tables."""
    print("9. Disbursements and bilateral ODA (OECD CRS)")
    flows = meta.get("flows")
    checks.require(bool(flows), "meta.json describes the flows (meta.flows)")
    if not flows:
        return
    disb, cov = parquet("disbursements.parquet"), parquet("disbursement_coverage.parquet")
    bil, sec = parquet("bilateral.parquet"), parquet("bilateral_sectors.parquet")
    scraper_disb = SCRAPER / "output" / "disbursements_by_year.csv"
    scraper_bil = SCRAPER / "output" / "bilateral_oda.csv"
    debt_sector = flows["debt_relief_left_out"]["sector"]
    con.execute("create or replace temp table bank_ids(bank_id varchar, bank varchar)")
    con.executemany("insert into bank_ids values (?, ?)", sorted((b["bank_id"], b["bank"]) for b in banks))

    # A bank-year no source covers has no rows: it is "not covered", never 0.
    outside = con.execute(f"""select count(*) from {disb} d left join {cov} c using (bank, year)
                              where c.status is null or c.status not in ('covered', 'partial')""").fetchone()[0]
    checks.require(outside == 0, f"disbursements only in bank-years a source covers ({outside} rows outside)")
    # A negative amount is a correction the bank reported (money returned), kept as reported.
    zero, negative, returned = con.execute(f"""select count(*) filter (where usd_nominal is null or usd_nominal = 0),
                                                      count(*) filter (where usd_nominal < 0),
                                                      coalesce(sum(usd_nominal) filter (where usd_nominal < 0), 0)
                                               from {disb}""").fetchone()
    checks.require(zero == 0, f"no disbursement row is zero or missing ({zero} found)")
    print(f"  note {negative} country-years with negative disbursements (corrections reported to the CRS), "
          f"US${-returned / 1e6:,.1f} million in all")
    unknown = sorted({row[0] for row in con.execute(f"select bank from {disb} union select bank from {cov}").fetchall()}
                     - {b["bank"] for b in banks})
    checks.require(not unknown, f"every bank with flows is in banks.json (unknown: {unknown or 'none'})")
    duplicated = con.execute(f"select count(*) from (select bank, year from {cov} group by all having count(*) > 1)").fetchone()[0]
    checks.require(duplicated == 0, f"one coverage row per bank-year ({duplicated} duplicated)")
    orphans = con.execute(f"""select (select count(*) from {disb} where iso3 is null and ppp_2025 is not null)
                                   + (select count(*) from {bil} where iso3 is null
                                      and (approved_ppp_2025 is not null or disbursed_ppp_2025 is not null))""").fetchone()[0]
    checks.require(orphans == 0, f"no PPP amount without a country ({orphans} found)")
    differ = con.execute(f"""
      with site as (select bank, year, sum(usd_nominal) as usd from {disb} group by all),
           src as (select b.bank, cast(s.year as int) as year, sum(cast(s.disbursement_usd as double)) as usd
                   from read_csv('{scraper_disb}', all_varchar = true) s join bank_ids b using (bank_id) group by all)
      select count(*) from site full join src using (bank, year)
      where site.usd is null or src.usd is null or abs(site.usd - src.usd) > {TOLERANCE} * src.usd""").fetchone()[0]
    checks.require(differ == 0, f"disbursements match the scraper's per bank-year ({differ} bank-years differ)")
    # The site labels all of the EIB's CRS disbursements as lending outside the
    # EU: true while no recipient was an EU member state in the year concerned.
    countries = json.loads((DATA / "countries.json").read_text(encoding="utf-8"))
    eu = [(c["iso3"], c["eu"].get("from") or 0, c["eu"].get("to") or 9999) for c in countries if c.get("eu")]
    con.execute("create or replace temp table eu_years(iso3 varchar, eu_from int, eu_to int)")
    con.executemany("insert into eu_years values (?, ?, ?)", eu)
    inside = con.execute(f"""select count(*) filter (where e.iso3 is not null), count(*) filter (where d.eib_arm is distinct from 'Outside EU')
                             from {disb} d left join eu_years e on e.iso3 = d.iso3 and d.year >= e.eu_from and d.year < e.eu_to
                             where d.bank = 'EIB'""").fetchone()
    checks.require(inside == (0, 0), f"the EIB's disbursements are all outside the EU, and labelled so "
                                     f"({inside[0]} rows in a then EU member, {inside[1]} labelled otherwise)")

    statuses = con.execute(f"""select count(*) filter (where n > 1), count(*) filter (where bad)
                               from (select year, donor_code, count(distinct dac_status) as n,
                                            bool_or(dac_status not in ('DAC', 'non-DAC')) as bad
                                     from {bil} group by all)""").fetchone()
    checks.require(statuses == (0, 0), f"each donor-year is DAC or non-DAC, one or the other "
                                       f"({statuses[0]} with two, {statuses[1]} with another status)")
    # Bilateral ODA without debt relief, per year and DAC status, as in the
    # scraper's table; the sector split adds up to the same.
    differ = con.execute(f"""
      with site as (select year, dac_status, sum(approved_usd_nominal) as a, sum(disbursed_usd_nominal) as d from {bil} group by all),
           sectors as (select year, dac_status, sum(approved_usd_nominal) as a, sum(disbursed_usd_nominal) as d from {sec} group by all),
           src as (select cast(year as int) as year, dac_status, sum(cast(commitment_usd as double)) as a,
                          sum(cast(disbursement_usd as double)) as d
                   from read_csv('{scraper_bil}', all_varchar = true)
                   where sector_category_code is distinct from '{debt_sector}' group by all)
      select count(*) filter (where site.d is null or src.d is null or abs(site.a - src.a) > {TOLERANCE} * abs(src.a) + 1
                                    or abs(site.d - src.d) > {TOLERANCE} * abs(src.d) + 1),
             count(*) filter (where sectors.d is null or abs(sectors.a - site.a) > {TOLERANCE} * abs(site.a) + 1
                                    or abs(sectors.d - site.d) > {TOLERANCE} * abs(site.d) + 1)
      from site full join src using (year, dac_status) left join sectors using (year, dac_status)""").fetchone()
    checks.require(differ[0] == 0, f"bilateral ODA, less debt relief, matches the scraper's per year and DAC status ({differ[0]} differ)")
    checks.require(differ[1] == 0, f"the sector split adds up to bilateral ODA per year and DAC status ({differ[1]} differ)")
    donors = {d["donor_code"] for d in json.loads((DATA / "donors.json").read_text(encoding="utf-8"))}
    missing = sorted({row[0] for row in con.execute(f"select distinct donor_code from {bil}").fetchall()} - donors)
    checks.require(not missing, f"donors.json lists every donor ({len(donors)}; missing: {missing or 'none'})")


RECORDS_SHOWN = {"open", "granted"}
LOGOS_SHOWN = {"free", "cc-by", "cc-by-sa", "granted"}
ID_COLUMNS = {"project_id"}
TEXT_SUFFIXES = {".html", ".js", ".json", ".jsonld", ".md", ".txt", ".csv", ".css", ".xml", ".py", ".cff", ".yml", ".yaml"}
SKIP_DIRS = {"_npm", "_observablehq", "_node"}  # third-party libraries and Framework's runtime


def check_public(con: duckdb.DuckDBPyConnection, checks: Checks, dist: Path) -> None:
    """The public edition holds nothing that permissions.json withholds."""
    print(f"public edition: {dist}")
    permissions = json.loads((ROOT / "src" / "data" / "permissions.json").read_text(encoding="utf-8"))
    withheld = sorted(b for b, v in permissions["banks"].items() if v["records"] not in RECORDS_SHOWN)
    # A build names meta.json by its content hash; a source tree keeps it in src/data.
    meta_files = list(dist.glob("_file/data/meta.*.json")) or list(dist.glob("src/data/meta.json"))
    checks.require(len(meta_files) == 1, f"{dist.name} has one meta.json")
    meta = json.loads(meta_files[0].read_text(encoding="utf-8")) if meta_files else {}
    checks.require(bool(meta.get("build", {}).get("public")), "meta.json marks the build as public")
    checks.require(sorted(meta.get("build", {}).get("records_withheld", [])) == withheld,
                   f"meta.json withholds the records of {', '.join(withheld) or 'no bank'}, as permissions.json says")

    # What the withheld banks published, from the full (private) data. A link
    # that many operations share is a source's landing page (for example the
    # EBRD's project search), not a record, and is not looked for.
    quoted = ", ".join(f"'{b}'" for b in withheld) or "NULL"
    full = parquet("projects.parquet")
    con.execute(f"""create or replace temp table record_urls as
      select url from {full} where url is not null group by url
      having count(*) <= 3 and bool_and(bank in ({quoted}))""")
    con.execute(f"""create or replace temp table secret as
      select distinct value from (
        select project_id as value from {full} where bank in ({quoted}) and project_id is not null
        union all select url from record_urls
        union all select project_name from {full} where bank in ({quoted}) and length(project_name) >= 25)
      where value not in (select project_id from {full} where bank not in ({quoted}) and project_id is not null)
        and value not in (select project_name from {full} where bank not in ({quoted}) and project_name is not null)""")
    n_secret = con.execute("select count(*) from secret").fetchall()[0][0]
    print(f"  {n_secret} identifiers, links and names of withheld operations to look for")
    secret_ids = {r[0] for r in con.execute(f"select distinct project_id from {full} where bank in ({quoted}) and project_id is not null").fetchall()}
    secret_urls = {r[0] for r in con.execute("select url from record_urls").fetchall()}
    secret_names = {r[0] for r in con.execute(f"select distinct project_name from {full} where bank in ({quoted}) and length(project_name) >= 25").fetchall()}
    shared = {r[0] for r in con.execute(f"select distinct project_name from {full} where bank not in ({quoted}) and project_name is not null").fetchall()}
    secret_names -= shared
    shared_ids = {r[0] for r in con.execute(f"select distinct project_id from {full} where bank not in ({quoted}) and project_id is not null").fetchall()}
    secret_ids -= shared_ids
    # IDs with a letter or separator are distinctive; bare numbers are only matched in ID columns.
    distinctive_ids = {i for i in secret_ids if re.search(r"[A-Za-z]", i) and len(i) >= 5}

    leaks: list[str] = []
    # 1. Data files the site and the downloads serve.
    for path in sorted(dist.rglob("*.parquet")) + sorted(dist.rglob("*.csv")):
        if SKIP_DIRS & set(path.relative_to(dist).parts):
            continue
        source = (f"read_parquet('{path}')" if path.suffix == ".parquet"
                  else f"read_csv('{path}', all_varchar = true, header = true, sample_size = -1)")
        columns = con.execute(f"describe select * from {source}").fetchall()
        names = [c[0] for c in columns]
        rel = path.relative_to(dist)
        if "bank" in names and (ID_COLUMNS | {"project_name", "url"}) & set(names):
            n = con.execute(f"select count(*) from {source} where bank in ({quoted})").fetchall()[0][0]
            if n:
                leaks.append(f"{rel}: {n} operations of withheld banks")
        for name, kind, *_ in columns:
            if kind != "VARCHAR":
                continue
            target = "secret" if name in ID_COLUMNS else "(select value from secret where not regexp_matches(value, '^[0-9]+$'))"
            n = con.execute(f'select count(*) from {source} where "{name}" in (select value from {target})').fetchall()[0][0]
            if n:
                leaks.append(f"{rel}: column {name} holds {n} withheld identifiers, links or names")
    # 2. Every other text file (pages, scripts, metadata): links, distinctive
    #    identifiers and names. CSV files were checked cell by cell above.
    url_re = re.compile(r"https?://[^\s\"'<>()\\]+")
    token_re = re.compile(r"[A-Za-z0-9][A-Za-z0-9._/-]{3,}[A-Za-z0-9]")
    first_words = {}
    for name in secret_names:
        words = name.split()
        if len(words) >= 3:
            first_words.setdefault(" ".join(words[:3]), []).append(name)
    for path in sorted(dist.rglob("*")):
        rel = path.relative_to(dist)
        if not path.is_file() or path.suffix not in TEXT_SUFFIXES or path.suffix == ".csv" or SKIP_DIRS & set(rel.parts):
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        found = {u.rstrip(".,;") for u in url_re.findall(text)} & secret_urls
        found |= set(token_re.findall(text)) & distinctive_ids
        words = text.split()
        for k in range(len(words) - 2):
            for name in first_words.get(" ".join(words[k:k + 3]), ()):
                if name in text:
                    found.add(name)
        if found:
            leaks.append(f"{rel}: {len(found)} withheld identifiers, links or names, e.g. {sorted(found)[0][:60]}")
    # 3. Logos not cleared: no file in dist may be one of them.
    logo_hashes = {}
    for code, logo in permissions["logos"].items():
        if logo["status"] not in LOGOS_SHOWN:
            original = ROOT / "src" / "assets" / "logos" / logo["file"]
            logo_hashes[hashlib.sha256(original.read_bytes()).hexdigest()] = code
    for path in dist.rglob("*"):
        if path.is_file() and path.stat().st_size > 200:
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest in logo_hashes:
                leaks.append(f"{path.relative_to(dist)}: the {logo_hashes[digest]} logo, which is not cleared")
    for leak in leaks[:20]:
        print("    " + leak)
    checks.require(not leaks, f"nothing withheld is left in {dist.name} ({len(leaks)} problem(s))")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--baseline", action="store_true", help="Also rebuild and check the thesis baseline")
    parser.add_argument("--public", type=Path, metavar="DIST", help="Check a public edition's build instead")
    args = parser.parse_args()
    con = duckdb.connect()
    checks = Checks()
    if args.public:
        check_public(con, checks, args.public.resolve())
    else:
        if args.baseline:
            check_baseline(con, checks)
        check_live(con, checks)
    if checks.failures:
        print(f"\n{len(checks.failures)} check(s) failed")
        return 1
    print("\nall checks passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

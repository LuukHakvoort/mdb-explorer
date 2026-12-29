// Logic shared by the country, sources-of-finance and eligibility pages.

import * as Plot from "../../_npm/@observablehq/plot@0.6.19/2e9f152c.js";
import * as d3 from "../../_npm/d3@7.9.2/172963d6.js";
import {bankFilter, inEligibleView, EIB_EU} from "./data.f3727e89.js";
import {money, pct, count, andList} from "./format.a83124df.js";
import {swatches} from "./charts.bfda5e51.js";

/**
 * Lending rows [{year, key, value}] for one country (iso3) or, with iso3
 * empty, for all countries together (regional operations included in the
 * loans view). view: "loans" | "eligible".
 */
export function lendingRows({dyad, unallocated, iso3, basis, banks, set, splitEib, view, years}) {
  const shown = bankFilter(banks, set, {splitEib});
  const yearSet = new Set(years);
  const out = [];
  for (const d of dyad) {
    if (!shown.has(d) || !yearSet.has(d.year)) continue;
    if (iso3 && d.iso3 !== iso3) continue;
    if (view === "eligible" && !inEligibleView(d)) continue;
    for (const [key, value] of shown.values(d, basis)) if (value) out.push({year: d.year, key, value});
  }
  if (!iso3 && view === "loans") {
    for (const u of unallocated) {
      if (!shown.has(u) || !yearSet.has(u.year)) continue;
      for (const [key, value] of shown.values(u, basis)) if (value) out.push({year: u.year, key, value});
    }
  }
  return out;
}

/**
 * Whether a bank's data cover a year: its country figures (byCountry, for one
 * country or the eligible view, which counts country rows only), else its
 * bank-wide total. A bank known only from annual reports that give no country
 * split has no country coverage at all. Tables show "–" outside coverage, not $0.
 */
export function covers(bank, year, {byCountry = false} = {}) {
  if (!bank) return true;
  const start = byCountry ? bank.coverage_start_year : bank.totals_start_year ?? bank.coverage_start_year;
  const end = byCountry ? bank.coverage_end_year : bank.totals_end_year ?? bank.coverage_end_year;
  return start != null && end != null && year >= start && year <= end;
}

/**
 * One table row per year: each series' sum, or null where its bank's data do
 * not cover the year. covered(series, year), when given, decides that instead
 * (for disbursements: see disbursedCover).
 */
export function yearTable(rows, {years, series, banks, byCountry, covered}) {
  const info = new Map(banks.map((b) => [b.bank, b]));
  const isCovered = covered ?? ((s, y) => covers(info.get(s.bank), y, {byCountry}));
  const sums = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.year, (d) => d.key);
  return years.map((y) => Object.fromEntries([["year", y], ...series.map((s) => [s.label, isCovered(s, y) ? sums.get(y)?.get(s.key) ?? 0 : null])]));
}

// ---------------------------------------------------------------------------
// Disbursements, for the Approved / Disbursed switch

/**
 * Whether a series (a bank, or an EIB arm) has disbursements for a year, from
 * the disbursement_coverage table: covered or partial. The CRS's EIB rows are
 * its lending outside the EU, so the EU arm has none.
 */
export function disbursedCover(coverage) {
  const status = new Map(coverage.map((d) => [`${d.bank} ${d.year}`, d.status]));
  return (series, year) => series.key !== EIB_EU && ["covered", "partial"].includes(status.get(`${series.bank} ${year}`));
}

/**
 * Disbursement rows [{year, key, value}], as lendingRows() gives approvals,
 * for one country or (iso3 empty) all, amounts to no single country included.
 * Only the bank-years a source covers have rows: the others are not zero.
 */
export function disbursementRows({disbursements, iso3, basis, banks, set, splitEib, years}) {
  const shown = bankFilter(banks, set, {splitEib});
  const yearSet = new Set(years);
  const out = [];
  for (const d of disbursements) {
    if (!shown.has(d) || !yearSet.has(d.year) || (iso3 && d.iso3 !== iso3)) continue;
    for (const [key, value] of shown.values(d, basis)) if (value) out.push({year: d.year, key, value});
  }
  return out;
}

/**
 * The years each series has no disbursements for, among those that approved
 * anything in `years`, for a note: ["ADB 2002–2009", "IFC"] (every year
 * missing: the label alone).
 */
export function notDisbursed(series, years, {covered, approvedKeys}) {
  const runs = (ys) => ys.reduce((out, y) => {
    const last = out.at(-1);
    if (last && y === last[1] + 1) last[1] = y;
    else out.push([y, y]);
    return out;
  }, []).map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(", ");
  const parts = [];
  for (const s of series) {
    if (approvedKeys && !approvedKeys.has(s.key)) continue;
    const missing = years.filter((y) => !covered(s, y));
    if (!missing.length) continue;
    parts.push(missing.length === years.length ? s.label : `${s.label} ${runs(missing)}`);
  }
  return parts;
}

/** A note naming the shown banks whose reports give no country split, and the "–" key. */
export function coverageNote(banksShown, {byCountry, table}) {
  const totalsOnly = banksShown.filter((b) => b.coverage_start_year == null && b.totals_start_year != null).map((b) => b.bank);
  const parts = [];
  if (byCountry && totalsOnly.length) {
    parts.push(`${andList(totalsOnly)} publish${totalsOnly.length < 2 ? "es" : ""} only bank-wide totals, not lending by country, so ${totalsOnly.length < 2 ? "its" : "their"} lending counts in the all-countries totals but cannot be shown here.`);
  }
  if (table) parts.push("In the table, – marks years a bank’s published data do not cover; $0 means no approvals.");
  return parts.join(" ");
}

/** Banks a country was eligible for in some of `years` without receiving any lending then. */
export function eligibleWithoutLending({dyad, iso3, banks, set, splitEib, years}) {
  const shown = bankFilter(banks, set, {splitEib});
  const yearSet = new Set(years);
  const byBank = d3.group(dyad.filter((d) => d.iso3 === iso3 && shown.has(d) && yearSet.has(d.year) && d.eligible === 1 && d.in_coverage), (d) => shown.key(d));
  const out = [];
  for (const [bank, rows] of byBank) {
    const zero = rows.filter((d) => !(d.n_records > 0)).map((d) => d.year);
    if (zero.length) out.push({bank, years: zero, total: rows.length});
  }
  return out.sort((a, b) => b.years.length - a.years.length);
}

// ---------------------------------------------------------------------------
// Eligibility and membership heatmap

export const STATES = [
  {key: "eligible member", label: "Eligible borrowing member", color: "#2f7d4f"},
  {key: "eligible non-member", label: "Eligible without membership", color: "#86c39a"},
  {key: "revealed", label: "Lent to, though not eligible by the rules", color: "#e0b341"},
  {key: "blocked", label: "Borrowing member, not eligible that year", color: "#c98b7f"},
  {key: "member only", label: "Shareholder, not a borrower", color: "#6c8ebf"},
  {key: "unknown", label: "Not known (a test has no data)", color: "#d8cfe6"},
  {key: "not eligible", label: "Not a member, not eligible", color: "#e4e7eb"},
  {key: "not founded", label: "Bank not yet founded", color: "#f6f7f9"}
];
const STATE_COLOR = new Map(STATES.map((s) => [s.key, s.color]));
const STATE_LABEL = new Map(STATES.map((s) => [s.key, s.label]));

// d.member is eligibility test B, recipient status (a borrowing member), not
// shareholding; shareholding comes from the membership panel.
function stateOf(d, shareholder) {
  if (d.bank_exists === 0) return "not founded";
  if (d.eligible === 1) return d.member === 1 ? "eligible member" : "eligible non-member";
  if (d.eligibility_basis === "revealed") return "revealed";
  if (d.eligible == null) return "unknown";
  if (d.member === 1) return "blocked";
  if (shareholder) return "member only";
  return "not eligible";
}

const yes = (v) => (v === 1 ? "yes" : v === 0 ? "no" : "no data");

/**
 * One cell per bank x year for a country, with the eligibility components.
 * `bank` is the row's series key, so the EIB's arms get rows of their own
 * when they are drawn apart (see bankFilter).
 */
export function eligibilityCells({dyad, membership, iso3, banks, set, splitEib}) {
  const shown = bankFilter(banks, set, {splitEib});
  const shares = new Map(membership.filter((m) => m.iso3 === iso3).map((m) => [`${m.bank}|${m.year}`, m]));
  return dyad.filter((d) => d.iso3 === iso3 && shown.has(d)).map((d) => {
    const m = shares.get(`${d.bank}|${d.year}`);
    const shareholder = m?.member === 1;
    const since = m?.accession_date?.slice(0, 4) ?? d.member_since;
    return {
      bank: shown.key(d),
      year: d.year,
      state: stateOf(d, shareholder),
      lending: d.n_records > 0,
      covered: d.in_coverage,
      usd_nominal: d.usd_nominal,
      n_operations: d.n_operations,
      shareholder,
      vote: m?.voting_power_pct ?? null,
      capital: m?.capital_share_pct ?? null,
      detail: [
        `A. Bank exists: ${yes(d.bank_exists)}`,
        `B. Borrowing member: ${yes(d.member)}`,
        `C. In the bank’s mandate area: ${yes(d.in_mandate)}`,
        `D. Lending window open: ${yes(d.window_ok)}`,
        `E. Barred (sanctions, arrears, suspension): ${yes(d.barred)}`,
        `Shareholder: ${shareholder ? `yes${since ? ` (since ${since})` : ""}` : "no"}`,
        m?.voting_power_pct != null ? `Vote share: ${pct(m.voting_power_pct, 2)}` : null,
        d.elig_note ? `Note: ${d.elig_note}` : null,
        d.elig_source ? `Source: ${d.elig_source}` : null
      ].filter(Boolean)
    };
  });
}

export function eligibilityHeatmap(cells, {banks, width, years}) {
  const order = banks.map((b) => b.bank).filter((b) => cells.some((c) => c.bank === b));
  const legend = swatches(STATES.filter((s) => cells.some((c) => c.state === s.key)).map((s) => ({label: s.label, color: s.color})), {title: "Cell colours"});
  const marks = document.createElement("div");
  marks.className = "legend-row";
  marks.innerHTML = `<span>● received lending that year</span><span>○ outside the bank’s data coverage (lending unknown)</span>`;
  const plot = Plot.plot({
    width,
    height: 34 + order.length * 24,
    marginLeft: 58,
    marginTop: 26,
    padding: 0.06,
    x: {type: "band", domain: years, label: null, tickFormat: (y) => (years.length > 16 && y % 2 ? "" : String(y)), axis: "top"},
    y: {domain: order, label: null},
    color: {domain: STATES.map((s) => s.key), range: STATES.map((s) => s.color)},
    marks: [
      Plot.cell(cells, {x: "year", y: "bank", fill: (d) => STATE_COLOR.get(d.state), inset: 0.5, rx: 2}),
      Plot.dot(cells.filter((d) => d.lending), {x: "year", y: "bank", r: 3, fill: "#1f2933"}),
      Plot.dot(cells.filter((d) => !d.covered && d.state !== "not founded"), {x: "year", y: "bank", r: 3, stroke: "#5f6b76", fill: "none"}),
      Plot.tip(cells, Plot.pointer({
        x: "year",
        y: "bank",
        title: (d) => [
          `${d.bank}, ${d.year}: ${STATE_LABEL.get(d.state)}`,
          d.lending ? `Lending: ${d.n_operations ? `${count(d.n_operations)} operations, ` : ""}${money(d.usd_nominal, "usd_nominal")} nominal${d.n_operations ? "" : ", from annual-report totals"}` : d.covered ? "No lending this year" : "Outside the bank’s data coverage",
          ...d.detail
        ].join("\n")
      }))
    ]
  });
  const div = document.createElement("div");
  div.append(legend, marks, plot);
  return div;
}

/** How recipients are grouped into regions, for chart notes. */
export const REGION_NOTE = "Regions follow the World Bank’s current classification, which puts Afghanistan and Pakistan with the Middle East and North Africa; places it leaves out go with their neighbours (Anguilla and Montserrat with Latin America and the Caribbean, the Cook Islands and Niue with East Asia and the Pacific).";

export const REGIONAL = "Regional / multi-country";
export const NOT_SPLIT = "Not split by country";
/**
 * Recipient regions in a fixed order (most lending first), each with a fixed
 * colour: the dataviz palette's categorical slots 1-8 in order, validated for
 * neighbouring segments in light mode (orange, aqua, yellow and pink sit under
 * 3:1 on white, so the charts carry tooltips and a table), and grey for
 * lending that no report splits by country.
 */
export const REGION_SERIES = [
  ["Europe & Central Asia", "#257de0"], ["Latin America & Caribbean", "#f47230"], ["Sub-Saharan Africa", "#00b894"],
  ["Middle East & North Africa", "#f2a600"], ["East Asia & Pacific", "#ee7fac"], ["South Asia", "#008a17"],
  ["North America", "#6a4ce2"], [REGIONAL, "#ec4647"], [NOT_SPLIT, "#b4bec8"]
].map(([key, color]) => ({key, label: key, color}));

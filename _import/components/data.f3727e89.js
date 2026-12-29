// Data access for every page. Parquet files are read in the browser with
// hyparquet (pure JavaScript, no WebAssembly download); JSON files with fetch.
// Every file is served from this site: no request leaves GitHub Pages.

import {FileAttachment} from "../../_observablehq/stdlib.8ab8c2e4.js";
import {parquetReadObjects} from "../../_node/hyparquet@1.35.3/index.c684c029.js";
import {andList} from "./format.a83124df.js";

const PARQUET = {
  projects: FileAttachment({"name":"../../data/projects.parquet","mimeType":undefined,"path":"../../_file/data/projects.237cb946.parquet","lastModified":1798516389627,"size":2592175}, import.meta.url),
  dyad: FileAttachment({"name":"../../data/dyad.parquet","mimeType":undefined,"path":"../../_file/data/dyad.3007a090.parquet","lastModified":1798516389656,"size":477460}, import.meta.url),
  unallocated: FileAttachment({"name":"../../data/unallocated.parquet","mimeType":undefined,"path":"../../_file/data/unallocated.a8101180.parquet","lastModified":1798516389658,"size":17832}, import.meta.url),
  membership: FileAttachment({"name":"../../data/membership.parquet","mimeType":undefined,"path":"../../_file/data/membership.0bc231dd.parquet","lastModified":1798516389668,"size":448739}, import.meta.url),
  influence: FileAttachment({"name":"../../data/influence.parquet","mimeType":undefined,"path":"../../_file/data/influence.365cc449.parquet","lastModified":1798516389673,"size":801946}, import.meta.url),
  bank_stats: FileAttachment({"name":"../../data/bank_stats.parquet","mimeType":undefined,"path":"../../_file/data/bank_stats.3b5f7871.parquet","lastModified":1798516389676,"size":37861}, import.meta.url),
  cabei_private: FileAttachment({"name":"../../data/cabei_private.parquet","mimeType":undefined,"path":"../../_file/data/cabei_private.5902fb42.parquet","lastModified":1798516389677,"size":3905}, import.meta.url),
  sector_cy: FileAttachment({"name":"../../data/sector_cy.parquet","mimeType":undefined,"path":"../../_file/data/sector_cy.e0008293.parquet","lastModified":1798516389693,"size":1031512}, import.meta.url),
  currency_year: FileAttachment({"name":"../../data/currency_year.parquet","mimeType":undefined,"path":"../../_file/data/currency_year.a14a3bbb.parquet","lastModified":1798516389695,"size":27182}, import.meta.url),
  // From the OECD CRS: MDB disbursements, and bilateral donors' ODA.
  disbursements: FileAttachment({"name":"../../data/disbursements.parquet","mimeType":undefined,"path":"../../_file/data/disbursements.4e321fe5.parquet","lastModified":1798516389698,"size":221694}, import.meta.url),
  disbursement_coverage: FileAttachment({"name":"../../data/disbursement_coverage.parquet","mimeType":undefined,"path":"../../_file/data/disbursement_coverage.76381f7b.parquet","lastModified":1798516389700,"size":8342}, import.meta.url),
  bilateral: FileAttachment({"name":"../../data/bilateral.parquet","mimeType":undefined,"path":"../../_file/data/bilateral.4dc3bcf2.parquet","lastModified":1798516389715,"size":2726657}, import.meta.url),
  bilateral_sectors: FileAttachment({"name":"../../data/bilateral_sectors.parquet","mimeType":undefined,"path":"../../_file/data/bilateral_sectors.50d7ebaf.parquet","lastModified":1798516389729,"size":2231733}, import.meta.url),
  oda_recipients: FileAttachment({"name":"../../data/oda_recipients.parquet","mimeType":undefined,"path":"../../_file/data/oda_recipients.76e11fab.parquet","lastModified":1798516389732,"size":2325}, import.meta.url)
};

const JSON_FILES = {
  banks: FileAttachment({"name":"../../data/banks.json","mimeType":"application/json","path":"../../_file/data/banks.20c75cce.json","lastModified":1798516387038,"size":36854}, import.meta.url),
  countries: FileAttachment({"name":"../../data/countries.json","mimeType":"application/json","path":"../../_file/data/countries.3bfc4be7.json","lastModified":1798516390011,"size":34565}, import.meta.url),
  meta: FileAttachment({"name":"../../data/meta.json","mimeType":"application/json","path":"../../_file/data/meta.372916cf.json","lastModified":1798516390319,"size":39549}, import.meta.url),
  sectors: FileAttachment({"name":"../../data/sectors.json","mimeType":"application/json","path":"../../_file/data/sectors.182f8fe2.json","lastModified":1798516387038,"size":1795}, import.meta.url),
  donors: FileAttachment({"name":"../../data/donors.json","mimeType":"application/json","path":"../../_file/data/donors.26a31516.json","lastModified":1798516389539,"size":8538}, import.meta.url),
  thesis: FileAttachment({"name":"../../data/thesis_baseline.json","mimeType":"application/json","path":"../../_file/data/thesis_baseline.282b7fb1.json","lastModified":1798516386842,"size":5160}, import.meta.url),
  world: FileAttachment({"name":"../../data/world/countries-50m.json","mimeType":"application/json","path":"../../_file/data/world/countries-50m.04342cdc.json","lastModified":1798516386831,"size":756420}, import.meta.url),
  worldLow: FileAttachment({"name":"../../data/world/countries-110m.json","mimeType":"application/json","path":"../../_file/data/world/countries-110m.2516c915.json","lastModified":1798516386834,"size":107761}, import.meta.url)
};

const cache = new Map();

function once(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

/** Rows of one Parquet table as plain objects (cached per page). */
export function load(name) {
  const file = PARQUET[name];
  if (!file) throw new Error(`unknown table: ${name}`);
  return once(`parquet:${name}`, async () => parquetReadObjects({file: await file.arrayBuffer()}));
}

/** The URL a Parquet table is served at (for download links). */
export function parquetUrl(name) {
  return PARQUET[name].url();
}

export function json(name) {
  const file = JSON_FILES[name];
  if (!file) throw new Error(`unknown file: ${name}`);
  return once(`json:${name}`, () => file.json());
}

export const getBanks = () => json("banks");
export const getCountries = () => json("countries");
export const getMeta = () => json("meta");
export const getSectors = () => json("sectors");
export const getDonors = () => json("donors");
export const getWorld = () => json("world");
export const getWorldLow = () => json("worldLow");

/**
 * The thesis baseline, keyed by the site's bank labels. thesis_baseline.json
 * keeps the thesis's own codes (AsDB for the Asian Development Bank), while the
 * site's data use banks.json labels (ADB); translating here, once, means no
 * page can look a bank up under the wrong name.
 */
export function getThesis() {
  return once("thesis:site-labels", async () => {
    const [thesis, banks] = await Promise.all([json("thesis"), getBanks()]);
    const label = new Map(banks.map((b) => [b.elig_code ?? b.bank, b.bank]));
    const rekey = (table) => Object.fromEntries(Object.entries(table).map(([code, value]) => {
      if (code === "All banks") return [code, value];
      if (!label.has(code)) throw new Error(`thesis_baseline.json: bank code "${code}" has no entry in banks.json`);
      return [label.get(code), value];
    }));
    const tables = thesis.thesis_tables;
    return {
      ...thesis,
      banks: rekey(thesis.banks),
      thesis_tables: {
        ...tables,
        table1_observations: rekey(tables.table1_observations),
        table2_usd_2025_millions: rekey(tables.table2_usd_2025_millions)
      }
    };
  });
}

// ---------------------------------------------------------------------------
// Banks and lenders. Pages let the reader switch each bank on and off
// (bankInput in controls.js), the EIB as its two arms: its lending inside the
// EU and outside it (EIB Global). A chart draws the EIB as its two arms when
// "Split EIB" is on or only one arm is on, and as one series otherwise.

export const EIB_EU = "EIB (EU)";
export const EIB_GLOBAL = "EIB Global";
const EIB_GLOBAL_COLOR = "#7d93f2";
const ARM_KEY = {EU: EIB_EU, "Outside EU": EIB_GLOBAL};

/**
 * What can be switched on and off, in the thesis's order: every bank, the EIB
 * as its two arms unless eibArms is false (for data kept per bank, such as
 * shareholdings, bank statistics and the thesis tables).
 */
export function lenders(banks, {eibArms = true} = {}) {
  return banks.flatMap((b) => {
    const base = {bank: b.bank, thesis_sample: b.thesis_sample, group: b.group ?? "MDB"};
    if (b.bank !== "EIB" || !eibArms) return [{...base, key: b.bank, arm: null, label: b.bank, color: b.color, name: b.name}];
    return [
      {...base, key: EIB_EU, arm: "EU", label: EIB_EU, color: b.color, name: "European Investment Bank, inside the EU"},
      {...base, key: EIB_GLOBAL, arm: "Outside EU", label: EIB_GLOBAL, color: EIB_GLOBAL_COLOR, name: "European Investment Bank, outside the EU (EIB Global from 2022)"}
    ];
  });
}

/** Whether a lender (or bank) belongs to the named shortcut set: "all", "mdb", "other" or "thesis". */
export function inSet(l, set) {
  if (set === "thesis") return Boolean(l.thesis_sample);
  if (set === "mdb") return (l.group ?? "MDB") === "MDB";
  if (set === "other") return (l.group ?? "MDB") !== "MDB";
  return true;
}

/** The lender keys in `set`: a bankInput() value, "all", "mdb", "other" or "thesis". A bare "EIB" stands for both arms. */
function lenderKeys(banks, set) {
  if (!Array.isArray(set)) return new Set(lenders(banks).filter((l) => inSet(l, set)).map((l) => l.key));
  const keys = new Set(set);
  if (keys.has("EIB")) keys.add(EIB_EU).add(EIB_GLOBAL);
  return keys;
}

/**
 * The banks a page shows, from a bankInput() value (or "all" / "thesis"):
 *   banks         labels of the banks with anything on, for data kept per bank;
 *   euOn, globalOn  whether each EIB arm is on; split: whether the EIB is drawn as two;
 *   has(row)      whether a row of lending or eligibility data is shown. EIB rows
 *                 go by their eib_arm; a regional row has none (it can hold both
 *                 arms) and is shown when either is on, values() splitting it;
 *   key(row)      the series an arm-labelled row belongs to;
 *   values(row, basis)  [series key, value] pairs, arms that are off left out;
 *   value(row, basis)   their sum (null where the basis has no number);
 *   count(row, field)  the row's operations (or another count, such as
 *                 n_not_priced) in the arms that are on;
 *   series        what to draw, in order ({key, bank, arm, label, color, name});
 *   perBank       one entry per bank on, the EIB as one, for data kept per bank.
 */
export function bankFilter(banks, set = "all", {splitEib = false} = {}) {
  const keys = lenderKeys(banks, set);
  const euOn = keys.has(EIB_EU);
  const globalOn = keys.has(EIB_GLOBAL);
  const split = euOn !== globalOn || (splitEib && euOn && globalOn);
  const armOn = (arm) => (arm === "EU" ? euOn : globalOn);
  const bankOn = new Set(banks.filter((b) => (b.bank === "EIB" ? euOn || globalOn : keys.has(b.bank))).map((b) => b.bank));
  const has = (row) => (row.bank !== "EIB" ? keys.has(row.bank) : row.eib_arm ? armOn(row.eib_arm) : euOn || globalOn);
  const key = (row) => (row.bank === "EIB" && split ? ARM_KEY[row.eib_arm] ?? row.bank : row.bank);
  const values = (row, basis) => {
    const value = row[basis];
    if (row.bank !== "EIB") return keys.has(row.bank) ? [[row.bank, value]] : [];
    if (!euOn && !globalOn) return [];
    if (!split) return [["EIB", value]];
    let eu = null;
    let outside = null;
    if (value != null) {
      eu = row.eib_arm ? (row.eib_arm === "EU" ? value : 0) : row[`${basis}_eib_eu`] ?? 0;
      outside = value - eu;
    }
    return [...(euOn ? [[EIB_EU, eu]] : []), ...(globalOn ? [[EIB_GLOBAL, outside]] : [])];
  };
  const value = (row, basis) => (row[basis] == null ? null : values(row, basis).reduce((sum, [, v]) => sum + (v ?? 0), 0));
  const count = (row, field = "n_operations") => {
    const n = row[field];
    if (n == null) return n;
    if (row.bank !== "EIB") return keys.has(row.bank) ? n : 0;
    if (row.eib_arm) return armOn(row.eib_arm) ? n : 0;
    const eu = row[`${field}_eib_eu`] ?? 0;
    return (euOn ? eu : 0) + (globalOn ? n - eu : 0);
  };
  const eib = banks.find((b) => b.bank === "EIB");
  const series = [];
  for (const l of lenders(banks)) {
    if (!keys.has(l.key)) continue;
    if (l.bank !== "EIB" || split) series.push({key: l.key, bank: l.bank, arm: l.arm, label: l.label, color: l.color, name: l.name});
    else if (l.arm === "EU") series.push({key: "EIB", bank: "EIB", arm: null, label: "EIB", color: eib.color, name: eib.name});
  }
  const perBank = banks.filter((b) => bankOn.has(b.bank)).map((b) => ({key: b.bank, bank: b.bank, arm: null, label: b.bank, color: b.color, name: b.name}));
  return {keys, banks: bankOn, euOn, globalOn, split, has, key, values, value, count, series, perBank};
}

/** The series to draw (see bankFilter); set: a bankInput() value, "all" or "thesis". */
export function bankSeries(banks, {set = "all", splitEib = false} = {}) {
  return bankFilter(banks, set, {splitEib}).series;
}

/** The labels of the banks with anything switched on in `set` (see bankFilter). */
export function bankSet(banks, set) {
  return bankFilter(banks, set).banks;
}

/**
 * Split one dyad or regional row into [seriesKey, value] pairs for `basis`
 * ("usd_2025", "ppp_2025" or "usd_nominal"), every bank on. Values stay null
 * when the basis has no number for the row (2026 at constant prices, or PPP
 * for regional lending).
 */
export function seriesValues(row, basis, splitEib) {
  const value = row[basis];
  if (row.bank !== "EIB" || !splitEib) return [[row.bank, value]];
  if (value == null) return [[EIB_EU, null], [EIB_GLOBAL, null]];
  const eu = row[`${basis}_eib_eu`] ?? 0;
  return [[EIB_EU, eu], [EIB_GLOBAL, value - eu]];
}

/** The series key a project row belongs to. */
export function projectSeries(row, splitEib) {
  if (row.bank !== "EIB" || !splitEib) return row.bank;
  return row.eib_arm === "EU" ? EIB_EU : EIB_GLOBAL;
}

// --- The guarantee and recipient splits ------------------------------------

/** The last year with constant-price and PPP amounts (as in the dyad). */
const PRICED_LAST_YEAR = 2025;

/** Whether a lendingInput() value filters anything. */
export function splitActive(split) {
  return Boolean(split) && (split.guarantee !== "all" || split.recipient !== "all");
}

/** Whether a lending-cube or project row passes a lendingInput() value (a blank label never does). */
export function inSplit(row, split) {
  return (split.guarantee === "all" || row.guarantee === split.guarantee)
    && (split.recipient === "all" || row.recipient_sector === split.recipient);
}

function addInto(map, key, row) {
  let s = map.get(key);
  if (!s) {
    s = {n_operations: 0, n_records: 0, n_not_priced: 0, n_ppp_unpriced: 0, usd_nominal: 0, usd_2025: 0, ppp_2025: 0,
      usd_2025_concessional: 0, n_operations_eib_eu: 0, n_not_priced_eib_eu: 0, usd_nominal_eib_eu: 0,
      usd_2025_eib_eu: 0, ppp_2025_eib_eu: 0};
    map.set(key, s);
  }
  const eu = row.eib_arm === "EU";
  s.n_operations += row.n_operations ?? 0;
  s.n_records += row.n_records ?? 0;
  s.n_not_priced += row.n_not_priced ?? 0;
  s.n_ppp_unpriced += row.n_ppp_unpriced ?? 0;
  s.usd_2025_concessional += row.usd_2025_concessional ?? 0;
  for (const basis of ["usd_nominal", "usd_2025", "ppp_2025"]) {
    s[basis] += row[basis] ?? 0;
    if (eu) s[`${basis}_eib_eu`] += row[basis] ?? 0;
  }
  if (eu) {
    s.n_operations_eib_eu += row.n_operations ?? 0;
    s.n_not_priced_eib_eu += row.n_not_priced ?? 0;
  }
}

/**
 * Lending under a guarantee and recipient filter (a lendingInput() value),
 * rebuilt from the lending cube (sector_cy): {dyad, unallocated} with the same
 * columns as the full tables, or those tables themselves when both filters
 * are All. A bank-country-year without matching operations reads 0 inside the
 * bank's coverage and stays null ("not covered") outside it, as in the dyad.
 * The eligibility columns are kept as they are: a filter changes what was
 * lent, never who could borrow. Totals from annual reports and approvals not
 * listed individually state no guarantee or recipient, so a filter leaves
 * them out: the unlisted and bank-total parts of a filtered row are empty.
 */
const NO_UNLISTED = {usd_nominal_unlisted: null, usd_2025_unlisted: null, ppp_2025_unlisted: null};
const NO_BANK_TOTAL = {usd_nominal_bank_total: null, usd_2025_bank_total: null, ppp_2025_bank_total: null};

export function lending({dyad, unallocated, cube, split}) {
  if (!splitActive(split)) return {dyad, unallocated};
  const byCountry = new Map();
  const byRegion = new Map();
  for (const row of cube) {
    if (!inSplit(row, split)) continue;
    if (row.iso3 == null) addInto(byRegion, `${row.bank}|${row.year}`, row);
    else addInto(byCountry, `${row.bank}|${row.iso3}|${row.year}`, row);
  }
  const priced = (year, value) => (year > PRICED_LAST_YEAR ? null : value);
  const filteredDyad = dyad.map((d) => {
    if (d.n_operations == null) return d;
    const s = byCountry.get(`${d.bank}|${d.iso3}|${d.year}`);
    if (!s) {
      return {...d, n_operations: 0, n_records: 0, n_not_priced: 0, usd_nominal: 0, usd_2025: priced(d.year, 0), ppp_2025: priced(d.year, 0),
        usd_2025_concessional: null, usd_2025_eib_eu: null, usd_nominal_eib_eu: null, ppp_2025_eib_eu: null, ...NO_UNLISTED};
    }
    return {...d, ...NO_UNLISTED, n_operations: s.n_operations, n_records: s.n_records, n_not_priced: s.n_not_priced, usd_nominal: s.usd_nominal,
      usd_2025: priced(d.year, s.usd_2025), ppp_2025: priced(d.year, s.n_ppp_unpriced ? null : s.ppp_2025),
      usd_2025_concessional: s.usd_2025_concessional || null, usd_2025_eib_eu: s.usd_2025_eib_eu,
      usd_nominal_eib_eu: s.usd_nominal_eib_eu, ppp_2025_eib_eu: s.ppp_2025_eib_eu};
  });
  const groupings = new Map(unallocated.map((u) => [`${u.bank}|${u.year}`, u.groupings]));
  const filteredRegional = [...byRegion].filter(([, s]) => s.n_records > 0).map(([key, s]) => {
    const [bank, year] = [key.split("|")[0], Number(key.split("|")[1])];
    return {bank, year, n_operations: s.n_operations, n_records: s.n_records, n_not_priced: s.n_not_priced, usd_nominal: s.usd_nominal, ...NO_UNLISTED, ...NO_BANK_TOTAL,
      usd_2025: priced(year, s.usd_2025), ppp_2025: priced(year, s.ppp_2025 || null),
      usd_2025_eib_eu: s.usd_2025_eib_eu, usd_nominal_eib_eu: s.usd_nominal_eib_eu, ppp_2025_eib_eu: s.ppp_2025_eib_eu,
      groupings: groupings.get(key) ?? null,
      n_operations_eib_eu: bank === "EIB" ? s.n_operations_eib_eu : null,
      n_not_priced_eib_eu: bank === "EIB" ? s.n_not_priced_eib_eu : null};
  });
  return {dyad: filteredDyad, unallocated: filteredRegional};
}

/**
 * A chart note for an active guarantee or recipient filter: how much of the
 * lending in view (rows of the lending cube passing `has`, in `years`, and
 * in `iso3` when given) has no stated label, so the filter leaves it out, and
 * which banks most of it comes from. "" when nothing is left out.
 */
export function splitNote(cube, split, {has = () => true, years = null, iso3, basis = "usd_2025"} = {}) {
  if (!splitActive(split)) return "";
  const wanted = years ? new Set(years) : null;
  const priceBasis = basis === "usd_nominal" ? "usd_nominal" : "usd_2025";
  let total = 0;
  let unstated = 0;
  const byBank = new Map();
  for (const row of cube) {
    if ((wanted && !wanted.has(row.year)) || (iso3 !== undefined && row.iso3 !== iso3) || !has(row)) continue;
    const value = row[priceBasis] ?? 0;
    total += value;
    if ((split.guarantee !== "all" && !row.guarantee) || (split.recipient !== "all" && !row.recipient_sector)) {
      unstated += value;
      byBank.set(row.bank, (byBank.get(row.bank) ?? 0) + value);
    }
  }
  if (!total || !unstated) return "";
  const what = [split.guarantee !== "all" && "guarantee", split.recipient !== "all" && "recipient"].filter(Boolean).join(" or ");
  const top = [...byBank].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([bank]) => bank);
  const named = top.length < 2 ? top[0] : `${top.slice(0, -1).join(", ")} and ${top.at(-1)}`;
  const share = unstated / total;
  const pct = share < 0.01 ? "Under 1%" : share > 0.99 && share < 1 ? "Over 99%" : `${Math.round(share * 100)}%`;
  return `${pct} of the lending in view states no ${what}, mostly ${named}'s, and this filter leaves it out (see Methodology).`;
}

/**
 * The banks whose lending under an active filter is unknown rather than zero:
 * none of their lending in view (lending-cube rows passing `has`, in `years`)
 * carries the selected labels, and some of it states none. A chart by bank
 * leaves them out instead of drawing $0. A bank that labels all its lending
 * keeps a true $0 (the IBRD under Non-sovereign). Empty when no filter is active.
 */
export function unlabelledBanks(cube, split, {has = () => true, years = null} = {}) {
  const out = new Set();
  if (!splitActive(split)) return out;
  const wanted = years ? new Set(years) : null;
  const selected = new Set();
  const unstated = new Set();
  for (const row of cube) {
    if ((wanted && !wanted.has(row.year)) || !has(row) || !(row.n_records > 0)) continue;
    if (inSplit(row, split)) selected.add(row.bank);
    else if ((split.guarantee !== "all" && !row.guarantee) || (split.recipient !== "all" && !row.recipient_sector)) unstated.add(row.bank);
  }
  for (const bank of unstated) if (!selected.has(bank)) out.add(bank);
  return out;
}

/** A chart note naming the unlabelledBanks() a chart leaves out, in `banks` order; "" when none. */
export function unlabelledNote(unlabelled, split, banks) {
  const list = banks.map((b) => b.bank).filter((bank) => unlabelled.has(bank));
  if (!list.length) return "";
  const named = list.length < 2 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
  const label = [split.guarantee !== "all" && split.guarantee.toLowerCase(), split.recipient !== "all" && split.recipient.toLowerCase()].filter(Boolean).join(" and ");
  const what = [split.guarantee !== "all" && "guarantee", split.recipient !== "all" && "recipient"].filter(Boolean).join(" or ");
  const their = list.length < 2 ? "its" : "their";
  return `Left out: ${named}. None of ${their} lending in view is labelled ${label}, and some of it states no ${what}, so ${their} ${label} lending is unknown.`;
}

/** Whether a dyad row is in the thesis's "eligible" view. */
export function inEligibleView(row) {
  return row.eligible === 1 || row.eligibility_basis === "revealed";
}

/**
 * In the public edition (npm run build:public): which banks' operation-level
 * records the site leaves out (meta.build.records_withheld, from
 * src/data/permissions.json), as a sentence; null when none, and always null
 * in the private build. With `only`, a Set of bank codes, names only those.
 */
export function withheldNote(meta, only = null) {
  const withheld = (meta?.build?.records_withheld ?? []).filter((bank) => !only || only.has(bank));
  if (!withheld.length) return null;
  return `Operation-level records of ${andList(withheld)} are not shown on this site until ${withheld.length < 2 ? "that bank allows" : "those banks allow"} it (see Sources & licences); the totals and charts include their lending.`;
}

/**
 * A chart note naming the banks shown, or "" when every lender in `of`
 * (default: every bank) is on, so a filtered chart says so wherever it is
 * copied to. eibArms: whether `set` switches the EIB's arms one by one.
 */
export function bankNote(banks, set, {of = banks, eibArms = true} = {}) {
  const keys = lenderKeys(banks, set);
  const list = lenders(of, {eibArms});
  const on = (l) => keys.has(l.key) || (l.key === "EIB" && (keys.has(EIB_EU) || keys.has(EIB_GLOBAL)));
  const shown = list.filter(on);
  const left = list.filter((l) => !on(l));
  if (!left.length) return "";
  if (!shown.length) return "No bank is selected: switch one on above.";
  const join = (items) => {
    const labels = items.map((l) => l.label);
    return labels.length < 2 ? labels.join("") : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
  };
  const others = list.filter((l) => !inSet(l, "mdb"));
  const offOnly = (group) => group.length && left.length === group.length && left.every((l) => group.includes(l));
  if (offOnly(others)) return `Lenders shown: the multilateral development banks, without the other multilateral lenders (${join(others)}).`;
  const outside = list.filter((l) => !l.thesis_sample);
  if (offOnly(outside)) {
    return `Banks shown: the thesis’s ${of.filter((b) => b.thesis_sample).length}.`;
  }
  // With every other lender off, name what is off among the development banks.
  if (others.length && !others.some(on)) {
    const leftMdb = left.filter((l) => inSet(l, "mdb"));
    return shown.length > leftMdb.length ? `Banks shown: all development banks but ${join(leftMdb)}.` : `Banks shown: ${join(shown)}.`;
  }
  return shown.length > left.length ? `Banks shown: all but ${join(left)}.` : `Banks shown: ${join(shown)}.`;
}

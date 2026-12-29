// Price bases and number formats shared by every chart.

export const BASES = {
  usd_2025: {
    label: "Constant 2025 US$",
    long: "constant 2025 US dollars (deflated with the US GDP deflator)",
    prefix: "$",
    lastYear: 2025
  },
  ppp_2025: {
    label: "PPP, constant 2025 int-$",
    long: "constant 2025 international dollars at purchasing power parity (recipient-country PPP factors)",
    prefix: "int-$",
    lastYear: 2025
  },
  usd_nominal: {
    label: "Nominal US$",
    long: "current US dollars, converted at the IMF annual average exchange rate of the approval year",
    prefix: "$",
    lastYear: 2026
  }
};

export const BASIS_KEYS = Object.keys(BASES);

/** The basis described for charts that put approvals next to flows from the
 * OECD CRS, which converts other currencies itself (at annual averages too). */
export const flowBasisLong = (basis) => (basis === "usd_nominal" ? "current US dollars, at annual average exchange rates" : BASES[basis].long);

const UNITS = [
  [1e12, "tn"],
  [1e9, "bn"],
  [1e6, "m"],
  [1e3, "k"]
];

/** 6.01e12 -> "$6.01tn"; 4.2e8 -> "$420m". Null-safe. */
export function money(value, basis = "usd_2025", {digits} = {}) {
  if (value == null || !Number.isFinite(value)) return "–";
  const prefix = BASES[basis]?.prefix ?? "$";
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  for (const [div, unit] of UNITS) {
    if (abs >= div) {
      const v = abs / div;
      const d = digits ?? (v >= 100 ? 0 : v >= 10 ? 1 : 2);
      return `${sign}${prefix}${v.toFixed(d)}${unit}`;
    }
  }
  return `${sign}${prefix}${abs.toFixed(0)}`;
}

/** Axis tick formatter in the same units: "$2tn", "$1.5tn", "$500bn". */
export function moneyTick(basis = "usd_2025") {
  return (value) => {
    if (value === 0) return "0";
    const abs = Math.abs(value);
    for (const [div] of UNITS) {
      if (abs >= div) return money(value, basis, {digits: Number.isInteger(Math.round((abs / div) * 10) / 10) ? 0 : 1});
    }
    return money(value, basis, {digits: 0});
  };
}

export const integer = new Intl.NumberFormat("en-GB", {maximumFractionDigits: 0});
export const count = (n) => (n == null ? "–" : integer.format(n));
export const pct = (x, digits = 1) => (x == null || !Number.isFinite(x) ? "–" : `${x.toFixed(digits)}%`);
export const share = (x, digits = 1) => (x == null || !Number.isFinite(x) ? "–" : `${(100 * x).toFixed(digits)}%`);
// "A", "A and B", "A, B and C".
export const andList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
// A span of years: "2025", or "2023–2025".
export const yearSpan = (from, to) => (from === to ? `${from}` : `${from}–${to}`);

export function dateLong(iso) {
  if (!iso) return "–";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(+d)) return iso;
  return d.toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric", timeZone: "UTC"});
}

/** A note to show when a basis has no numbers for some selected years. */
export const PARTIAL_YEAR_NOTE = "2026 is a partial year. Amounts reported in euros or other non-dollar currencies (nearly all EIB and CEB lending, and a few ADB and NDB operations) cannot be converted until the IMF publishes its 2026 average exchange rates, so they are missing from the 2026 figures.";

export function basisNote(basis, years) {
  const last = BASES[basis].lastYear;
  const cut = years.filter((y) => y > last);
  if (cut.length) return `No ${BASES[basis].label} figures exist for ${cut.join(", ")} yet: the US deflator and PPP series end in ${last}. Switch to nominal US$ to see ${cut.length > 1 ? "those years" : "that year"}.`;
  if (years.includes(2026)) return PARTIAL_YEAR_NOTE;
  return "";
}

export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
}

// OECD DAC sector groups: display order (largest first) and colours.

const COLORS = {
  transport: "#4c6a9c",
  finance: "#883039",
  energy: "#e3a31c",
  production: "#578145",
  government: "#6d3e91",
  water: "#38aaba",
  multisector: "#8fbc5a",
  education: "#c15065",
  health: "#e56e5a",
  social: "#a2559c",
  programme: "#996d39",
  humanitarian: "#bc8e5a",
  other: "#8c8c8c",
  unallocated: "#cfcfcf"
};

const ORDER = Object.keys(COLORS);

/** [{key, label, color, codes}] for the groups in sectors.json, in display order. */
export function sectorSeries(sectors) {
  const byId = new Map(sectors.map((s) => [s.group_id, s]));
  return ORDER.filter((id) => byId.has(id) || id === "unallocated").map((id) => ({
    key: id,
    label: byId.get(id)?.group_name ?? "Unallocated / unspecified",
    color: COLORS[id],
    codes: byId.get(id)?.dac_codes ?? ["998"]
  }));
}

export const INSTRUMENTS = {
  loan: "Loans",
  unspecified: "Not specified by the bank",
  trade_finance: "Trade finance",
  grant: "Grants",
  technical_assistance: "Technical assistance",
  equity: "Equity",
  guarantee: "Guarantees",
  other: "Other"
};

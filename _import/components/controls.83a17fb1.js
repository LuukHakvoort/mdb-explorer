// Shared controls. Every control reads its start value from the page URL and
// writes changes back with history.replaceState, so any view can be shared as
// a link. Nothing is stored in cookies or browser storage.

import * as Inputs from "../../_observablehq/stdlib/inputs.a358a3bb.js";
import {BASES, BASIS_KEYS} from "./format.a83124df.js";
import {lenders, inSet, EIB_EU, EIB_GLOBAL} from "./data.f3727e89.js";

const WORLD_BANK_GROUP = ["IBRD", "IDA", "IFC", "MIGA"];
const IDB_GROUP = ["IDB", "IDB Invest"];

export const FIRST_YEAR = 2002;
export const LAST_YEAR = 2026;
export const YEARS = Array.from({length: LAST_YEAR - FIRST_YEAR + 1}, (_, i) => FIRST_YEAR + i);

export function param(key) {
  return new URLSearchParams(location.search).get(key);
}

export function setParam(key, value) {
  const params = new URLSearchParams(location.search);
  if (value == null || value === "") params.delete(key);
  else params.set(key, value);
  const query = params.toString();
  history.replaceState(history.state, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
}

/** Keep `key` in the URL in step with an input; `serialize` returns null for the default. */
export function sync(input, key, serialize = (v) => v) {
  input.addEventListener("input", () => setParam(key, serialize(input.value)));
  return input;
}

export function basisInput({value} = {}) {
  const start = BASIS_KEYS.includes(param("basis")) ? param("basis") : value ?? "usd_2025";
  const input = Inputs.radio(BASIS_KEYS, {label: "Prices", value: start, format: (k) => BASES[k].label});
  return sync(input, "basis", (v) => (v === "usd_2025" ? null : v));
}

/**
 * Switch banks on and off: one checkbox per bank, marked with its chart
 * colour, the EIB as two (its lending inside the EU, and EIB Global outside
 * it) unless eibArms is false, for data kept per bank. Shortcuts switch on
 * the multilateral development banks (the start), the other multilateral
 * lenders, the thesis's fourteen, the World Bank Group, the IDB Group, every
 * lender or none; Alt-click (Option-click) a bank to show it alone.
 *
 * The value is the list of lender keys switched on (see lenders() in
 * data.js); bankFilter() takes it as `set`. The URL keeps it in `key`: absent
 * for the development banks, or "all", "other", "thesis", "wbg", "idbg",
 * "none", or a comma-separated list in which the EIB's arms are EIB-EU and
 * EIB-Global.
 * thesisOnly offers only the banks of the thesis sample.
 */
export function bankInput(banks, {label = "Banks", key = "banks", thesisOnly = false, eibArms = true} = {}) {
  const list = thesisOnly ? banks.filter((b) => b.thesis_sample) : banks;
  const items = lenders(list, {eibArms});
  const all = items.map((l) => l.key);
  const keysOf = (test) => items.filter(test).map((l) => l.key);
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  // The shortcuts, by URL token; one is offered only where it differs from
  // every lender and holds more than one. The first (the MDBs) is the start.
  const groups = [
    {token: "mdb", text: (n) => `All MDBs ${n}`, keys: keysOf((l) => inSet(l, "mdb")), count: list.filter((b) => inSet(b, "mdb")).length},
    {token: "other", text: (n) => `Other lenders ${n}`, keys: keysOf((l) => inSet(l, "other")), count: list.filter((b) => inSet(b, "other")).length},
    {token: "thesis", text: (n) => `Thesis ${n}`, keys: keysOf((l) => l.thesis_sample), count: list.filter((b) => b.thesis_sample).length},
    {token: "wbg", text: () => "World Bank Group", keys: keysOf((l) => WORLD_BANK_GROUP.includes(l.bank))},
    {token: "idbg", text: () => "IDB Group", keys: keysOf((l) => IDB_GROUP.includes(l.bank))}
  ].filter((g, i) => (i === 0 ? g.keys.length > 0 : g.keys.length > 1 && !same(g.keys, all)));
  const home = groups[0]?.token === "mdb" ? groups[0].keys : all;
  const TOKEN = {[EIB_EU]: "EIB-EU", [EIB_GLOBAL]: "EIB-Global"};
  const fromToken = (t) => {
    const arm = Object.keys(TOKEN).find((k) => TOKEN[k] === t);
    if (eibArms) return t === "EIB" ? [EIB_EU, EIB_GLOBAL] : [arm ?? t];
    return [arm ? "EIB" : t];
  };

  const raw = param(key);
  let start = home;
  const named = groups.find((g) => g.token === raw);
  if (raw === "none") start = [];
  else if (raw === "all") start = all;
  else if (named) start = named.keys;
  else if (raw) {
    const wanted = new Set(raw.split(",").flatMap(fromToken));
    const found = all.filter((k) => wanted.has(k));
    if (found.length) start = found;
  }

  const root = document.createElement("fieldset");
  root.className = "bank-picker";
  const legend = document.createElement("legend");
  const tally = document.createElement("span");
  tally.className = "bank-picker-tally";
  legend.append(label, " ", tally);

  const presets = document.createElement("div");
  presets.className = "bank-picker-presets";
  const pressable = [];
  const preset = (text, keysOn, press) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.addEventListener("click", () => {
      root.value = keysOn;
      root.dispatchEvent(new Event("input", {bubbles: true}));
    });
    if (press) {
      button.dataset.keys = keysOn.join("|");
      pressable.push(button);
    }
    presets.append(button);
  };
  for (const g of groups) if (!same(g.keys, all)) preset(g.text(g.count), g.keys, true);
  preset(`All ${list.length}`, all, true);
  preset("None", [], false);

  const chips = document.createElement("div");
  chips.className = "bank-picker-chips";
  const boxes = items.map((l) => {
    const chip = document.createElement("label");
    chip.className = "bank-chip";
    chip.title = `${l.name}. Alt-click: show only ${l.label}.`;
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = l.key;
    box.checked = start.includes(l.key);
    const swatch = document.createElement("span");
    swatch.className = "bank-chip-swatch";
    swatch.style.setProperty("--bank-color", l.color);
    swatch.setAttribute("aria-hidden", "true");
    chip.append(box, swatch, l.label);
    chip.addEventListener("click", (event) => {
      if (!event.altKey) return;
      event.preventDefault();
      root.value = [l.key];
      root.dispatchEvent(new Event("input", {bubbles: true}));
    });
    chips.append(chip);
    return box;
  });

  function refresh() {
    const on = root.value;
    tally.textContent = on.length === all.length ? "(all on)" : `(${on.length} of ${all.length} on)`;
    for (const button of pressable) button.setAttribute("aria-pressed", String(button.dataset.keys === on.join("|")));
    for (const box of boxes) box.closest(".bank-chip").classList.toggle("is-off", !box.checked);
  }

  Object.defineProperty(root, "value", {
    get: () => boxes.filter((box) => box.checked).map((box) => box.value),
    set: (keysOn) => {
      const wanted = new Set(keysOn);
      for (const box of boxes) box.checked = wanted.has(box.value);
      refresh();
    }
  });
  root.append(legend, presets, chips);
  refresh();
  root.addEventListener("input", refresh);
  return sync(root, key, (on) => {
    if (same(on, home)) return null;
    if (!on.length) return "none";
    if (same(on, all)) return "all";
    const g = groups.find((g) => same(on, g.keys));
    if (g) return g.token;
    return on.map((k) => TOKEN[k] ?? k).join(",");
  });
}

export function splitEibInput() {
  const input = Inputs.toggle({label: "Split EIB: EU / EIB Global", value: param("eib") === "split"});
  return sync(input, "eib", (v) => (v ? "split" : null));
}

const GUARANTEES = ["all", "Sovereign", "Non-sovereign"];
const RECIPIENTS = ["all", "Public", "Private"];
const splitSlug = (v) => (v === "all" ? null : v.toLowerCase());
const fromSlug = (choices, slug) => choices.find((c) => c !== "all" && c.toLowerCase() === slug) ?? "all";

/**
 * Filter lending by its two splits (see the Methodology page): whether a
 * government guarantees it (Guarantee: All, Sovereign, Non-sovereign) and who
 * receives the money (Recipient: All, Public, Private). The value is
 * {guarantee, recipient}, each "all" or a label, which lending() and
 * splitNote() in data.js take. The URL keeps them in "guarantee" and
 * "recipient", absent for All.
 */
export function lendingInput() {
  const format = (k) => (k === "all" ? "All" : k);
  const guarantee = sync(Inputs.radio(GUARANTEES, {label: "Guarantee", value: fromSlug(GUARANTEES, param("guarantee")), format}), "guarantee", splitSlug);
  const recipient = sync(Inputs.radio(RECIPIENTS, {label: "Recipient", value: fromSlug(RECIPIENTS, param("recipient")), format}), "recipient", splitSlug);
  const form = Inputs.form({guarantee, recipient});
  form.classList.add("split-input");
  return form;
}

/**
 * Approved (commitments) or disbursed (gross disbursements in the calendar
 * year): two measures, never added together. The URL keeps it in "measure",
 * absent for approved.
 */
export const MEASURES = {approved: "Approved", disbursed: "Disbursed"};

export function measureInput() {
  const start = param("measure") === "disbursed" ? "disbursed" : "approved";
  const input = Inputs.radio(Object.keys(MEASURES), {label: "Measure", value: start, format: (k) => MEASURES[k]});
  return sync(input, "measure", (v) => (v === "approved" ? null : v));
}

export function viewInput() {
  const start = param("view") === "eligible" ? "eligible" : "loans";
  const input = Inputs.radio(["loans", "eligible"], {
    label: "View",
    value: start,
    format: (k) => (k === "loans" ? "All loans" : "Eligible countries")
  });
  return sync(input, "view", (v) => (v === "loans" ? null : v));
}

/** The "All countries" choice of a picker made with {allowWorld: true}; assign it to the input's value to select it. */
export const WORLD = Object.freeze({iso3: "", name: "All countries"});

/** A country picker; `countries` are {iso3, name} rows. */
export function countryInput(countries, {label = "Country", value, key = "iso3", allowWorld = false} = {}) {
  const options = [...countries].sort((a, b) => a.name.localeCompare(b.name, "en"));
  if (allowWorld) options.unshift(WORLD);
  const wanted = param(key) ?? value ?? "";
  const start = options.find((c) => c.iso3 === wanted) ?? options[0];
  const input = Inputs.select(options, {label, value: start, format: (c) => c.name});
  return sync(input, key, (c) => c.iso3 || null);
}

export function yearInput({label = "Year", value = 2025, key = "year"} = {}) {
  const fromUrl = Number(param(key));
  const start = YEARS.includes(fromUrl) ? fromUrl : value;
  const input = Inputs.range([FIRST_YEAR, LAST_YEAR], {label, step: 1, value: start});
  input.querySelector("input[type=range]")?.setAttribute("aria-label", label);
  return sync(input, key, (v) => (v === value ? null : String(v)));
}

/** A [from, to] year range, as two selects. */
export function yearRangeInput({value = [FIRST_YEAR, 2025], key = "years"} = {}) {
  const fromUrl = param(key)?.match(/^(\d{4})-(\d{4})$/);
  let [from, to] = fromUrl ? [Number(fromUrl[1]), Number(fromUrl[2])] : value;
  if (!YEARS.includes(from) || !YEARS.includes(to) || from > to) [from, to] = value;
  const input = Inputs.form([
    Inputs.select(YEARS, {label: "From", value: from, format: String}),
    Inputs.select(YEARS, {label: "To", value: to, format: String})
  ]);
  return sync(input, key, ([a, b]) => (a === value[0] && b === value[1] ? null : `${Math.min(a, b)}-${Math.max(a, b)}`));
}

export function yearsBetween([a, b]) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return YEARS.filter((y) => y >= lo && y <= hi);
}

/** A row of controls with a shared background. */
export function controlRow(...inputs) {
  const div = document.createElement("div");
  div.className = "controls";
  div.append(...inputs);
  return div;
}

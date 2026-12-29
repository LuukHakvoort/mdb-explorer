// Chart builders on top of Observable Plot. Each takes plain rows and returns
// an element; colours and order come from the bank series (data.js).

import * as Plot from "../../_npm/@observablehq/plot@0.6.19/2e9f152c.js";
import * as d3 from "../../_npm/d3@7.9.2/172963d6.js";
import {worldFeatures, zoomMap, NO_DATA} from "./worldmap.f82dbe57.js";
import {BASES, money, moneyTick, count, escapeHtml} from "./format.a83124df.js";
import {param, setParam} from "./controls.83a17fb1.js";

// Money disbursed is drawn hatched, money approved solid, so that every chart
// says which of the two it shows: stripes of the series' own colour at 45° over
// a lighter tint of it. A series (or a ranking's row) asks for it with
// `hatch: true`; its colour stays its own.
export const tint = (color) => d3.interpolateRgb(color, "#ffffff")(0.55);
export const hatchPattern = (color) => `repeating-linear-gradient(-45deg, ${color} 0 2px, ${tint(color)} 2px 6px)`;
let hatchCount = 0;
const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Fills for items with a colour and maybe `hatch`: the colour itself, or a
 * pattern's URL. `addTo(plot)` puts the patterns into the plot's SVG.
 */
function hatchFills(items) {
  const ids = new Map();
  for (const item of items) if (item.hatch && !ids.has(item.color)) ids.set(item.color, `hatch-${++hatchCount}`);
  const fill = (item) => (item.hatch ? `url(#${ids.get(item.color)})` : item.color);
  const addTo = (plot) => {
    const svg = plot?.tagName?.toLowerCase() === "svg" ? plot : plot?.querySelector?.("svg");
    if (!ids.size || !svg) return plot;
    const defs = document.createElementNS(SVG_NS, "defs");
    for (const [color, id] of ids) {
      const pattern = document.createElementNS(SVG_NS, "pattern");
      for (const [k, v] of Object.entries({id, patternUnits: "userSpaceOnUse", width: 6, height: 6, patternTransform: "rotate(45)"})) pattern.setAttribute(k, v);
      for (const [width, shade] of [[6, tint(color)], [2, color]]) {
        const rect = document.createElementNS(SVG_NS, "rect");
        rect.setAttribute("width", width);
        rect.setAttribute("height", 6);
        rect.setAttribute("fill", shade);
        pattern.append(rect);
      }
      defs.append(pattern);
    }
    svg.prepend(defs);
    return plot;
  };
  return {fill, addTo};
}

function swatchFill(sw, {color, pattern, hatch}) {
  sw.style.background = color;
  if (pattern || hatch) sw.style.backgroundImage = pattern ?? hatchPattern(color);
}

export function swatches(items, {title} = {}) {
  const div = document.createElement("div");
  div.className = "legend-row";
  div.setAttribute("role", "list");
  if (title) div.setAttribute("aria-label", title);
  for (const item of items) {
    const {label} = item;
    const entry = document.createElement("span");
    entry.setAttribute("role", "listitem");
    const sw = document.createElement("span");
    sw.className = "swatch";
    swatchFill(sw, item);
    entry.append(sw, label);
    div.append(entry);
  }
  return div;
}

// ---------------------------------------------------------------------------
// Series switched off in a legend. One set per page, shared by every stacked
// chart on it, so hiding a sector in one chart hides it in all of them; the
// URL keeps it in "hide" (series keys, comma-separated).

const hidden = new Set((param("hide") ?? "").split(",").filter(Boolean));
const hiddenEvents = new EventTarget();

function setHidden(keys) {
  hidden.clear();
  for (const k of keys) hidden.add(k);
  setParam("hide", hidden.size ? [...hidden].join(",") : null);
  hiddenEvents.dispatchEvent(new Event("change"));
}

/** Hide every series in `keys` but `key` (other charts' hidden series stay as they are). */
function showOnly(keys, key) {
  setHidden([...hidden].filter((k) => !keys.includes(k)).concat(keys.filter((k) => k !== key)));
}

/**
 * A legend whose items switch their series on and off: a click hides or shows
 * one, Alt-click (Option-click) shows it alone, and "Show all" brings every
 * one back.
 */
function toggleLegend(series) {
  const div = document.createElement("div");
  div.className = "legend-row legend-toggles";
  div.setAttribute("role", "group");
  div.setAttribute("aria-label", "Series shown: click to hide or show; double-click (or Alt/Option-click) to show one alone");
  for (const item of series) {
    const {key, label} = item;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "legend-toggle";
    button.setAttribute("aria-pressed", String(!hidden.has(key)));
    button.title = `${hidden.has(key) ? "Show" : "Hide"} ${label}. Double-click: show only ${label}.`;
    const sw = document.createElement("span");
    sw.className = "swatch";
    swatchFill(sw, item);
    button.append(sw, label);
    const keys = series.map((s) => s.key);
    // One click toggles; a double-click (its two clicks toggle twice, so they
    // cancel out) or Alt/Option-click shows the series alone.
    button.addEventListener("click", (event) => {
      if (event.altKey) showOnly(keys, key);
      else setHidden(hidden.has(key) ? [...hidden].filter((k) => k !== key) : [...hidden, key]);
    });
    button.addEventListener("dblclick", (event) => {
      event.preventDefault();
      showOnly(keys, key);
    });
    div.append(button);
  }
  if (series.some((s) => hidden.has(s.key))) {
    const all = document.createElement("button");
    all.type = "button";
    all.className = "legend-show-all";
    all.textContent = "Show all";
    all.addEventListener("click", () => setHidden([...hidden].filter((k) => !series.some((s) => s.key === k))));
    div.append(all);
  }
  return div;
}

// Each chart's Shares / Amounts choice, kept across redraws (a resize or a
// filter change) by the chart's id.
const modes = new Map();

function modeSwitch(id, mode, onChange) {
  const div = document.createElement("div");
  div.className = "chart-mode";
  div.setAttribute("role", "group");
  div.setAttribute("aria-label", "Show");
  for (const [value, text] of [["share", "Shares (%)"], ["amount", "Amounts"]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-pressed", String(mode === value));
    button.addEventListener("click", () => {
      if (mode === value) return;
      modes.set(id, value);
      onChange();
    });
    div.append(button);
  }
  return div;
}

/**
 * A chart that redraws itself when a legend switches a series on or off.
 * draw(visible) returns the plot for the visible series (or an empty note);
 * the legend lists `series` (those with data). With toggle false the legend is
 * a plain one and nothing can be hidden (for charts of banks, which the bank
 * picker switches). top: extra controls above the legend, as a function.
 */
function toggleChart(series, draw, {toggle = true, top} = {}) {
  const root = document.createElement("div");
  root.className = "toggle-chart";
  const render = () => {
    const visible = toggle ? series.filter((s) => !hidden.has(s.key)) : series;
    const legend = toggle ? toggleLegend(series) : swatches(series);
    const body = visible.length ? draw(visible) : emptyChart("Every series is hidden: switch one on in the legend above.");
    // A click on a segment shows its series alone; a click on it while it is
    // shown alone brings the others back. The plot's pointer (its tip) sets
    // the plot's value to the datum under the pointer.
    if (toggle && body?.tagName && !body.classList.contains("chart-empty")) {
      body.style.cursor = "pointer";
      body.addEventListener("click", () => {
        const key = body.value?.key;
        if (key == null) return;
        const keys = series.map((s) => s.key);
        if (visible.length === 1 && visible[0].key === key) setHidden([...hidden].filter((k) => !keys.includes(k)));
        else showOnly(keys, key);
      });
    }
    root.replaceChildren(...[top?.(), legend, body].filter(Boolean));
  };
  render();
  root.redraw = render;
  if (toggle) {
    let seen = false;
    const onChange = () => {
      if (root.isConnected) seen = true;
      else if (seen) return hiddenEvents.removeEventListener("change", onChange);
      render();
    };
    hiddenEvents.addEventListener("change", onChange);
  }
  return root;
}

function wrap(...nodes) {
  const div = document.createElement("div");
  div.append(...nodes.filter(Boolean));
  return div;
}

/**
 * What a chart shows instead of an empty frame. The cause (no bank switched
 * on, or filters that match nothing) is in the grapher's notes, which name the
 * banks shown.
 */
function emptyChart(text = "No lending for this selection.") {
  const p = document.createElement("p");
  p.className = "note-inline chart-empty";
  p.textContent = text;
  return p;
}

const someValue = (rows) => rows.some((d) => d.value != null && Number.isFinite(d.value) && d.value !== 0);

/** Sum rows into a dense year x series grid (missing cells are 0). */
export function denseGrid(rows, years, keys) {
  const sums = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.year, (d) => d.key);
  const out = [];
  for (const year of years) for (const key of keys) out.push({year, key, value: sums.get(year)?.get(key) ?? 0});
  return out;
}

/** Rows as percentages of each year's total; `all` (default: rows) gives the totals, so hidden series still count in them. */
function toPercent(rows, all = rows) {
  const totals = d3.rollup(all, (v) => d3.sum(v, (d) => d.value), (d) => d.year);
  return rows.map((d) => ({...d, value: totals.get(d.year) ? (100 * d.value) / totals.get(d.year) : 0}));
}

/**
 * Stacked area of value by year and series.
 * rows: [{year, key, value}]; series: [{key, label, color}] in stacking order.
 */
export function stackedArea(rows, {series, basis, width, height = 380, percent = false, years, format, tickFormat, empty, toggle = true}) {
  if (!series.length || !someValue(rows)) return emptyChart(empty);
  const yearList = years ?? [...new Set(rows.map((d) => d.year))].sort((a, b) => a - b);
  const full = denseGrid(rows, yearList, series.map((s) => s.key));
  return toggleChart(series, (shown) => stackedAreaPlot(full, shown, {basis, width, height, percent, yearList, format, tickFormat}), {toggle});
}

function stackedAreaPlot(full, series, {basis, width, height, percent, yearList, format, tickFormat}) {
  const keys = series.map((s) => s.key);
  const labels = new Map(series.map((s) => [s.key, s.label]));
  let data = full.filter((d) => keys.includes(d.key));
  if (percent) data = toPercent(data, full);
  const fmt = percent ? (v) => `${v.toFixed(1)}%` : format ?? ((v) => money(v, basis));
  const fills = hatchFills(series);
  const plot = Plot.plot({
    width,
    height,
    marginLeft: 64,
    x: {label: null, tickFormat: "d", ticks: Math.min(yearList.length, Math.round(width / 70))},
    y: {label: null, grid: true, tickFormat: percent ? (d) => `${d}%` : tickFormat ?? moneyTick(basis), domain: percent ? [0, 100] : undefined},
    color: {domain: keys, range: series.map(fills.fill)},
    marks: [
      Plot.areaY(data, Plot.stackY({x: "year", y: "value", z: "key", fill: "key", order: keys, fillOpacity: 0.92, curve: "linear"})),
      Plot.ruleY([0]),
      Plot.tip(data, Plot.pointerX(Plot.stackY({
        x: "year", y: "value", z: "key", order: keys,
        title: (d) => `${labels.get(d.key)}, ${d.year}\n${fmt(d.value)}`
      })))
    ]
  });
  return fills.addTo(plot);
}

/**
 * Stacked bars joined by translucent bands between years (as in OECD charts),
 * so that each series can be followed across years.
 */
export function connectedBars(rows, {series, basis, width, height = 420, percent = false, years, format, tickFormat, empty, toggle = true}) {
  if (!series.length || !someValue(rows)) return emptyChart(empty);
  const yearList = years ?? [...new Set(rows.map((d) => d.year))].sort((a, b) => a - b);
  const full = denseGrid(rows, yearList, series.map((s) => s.key));
  return toggleChart(series, (shown) => connectedBarsPlot(full, shown, {basis, width, height, percent, yearList, format, tickFormat}), {toggle});
}

function connectedBarsPlot(full, series, {basis, width, height, percent, yearList, format, tickFormat}) {
  const keys = series.map((s) => s.key);
  const labels = new Map(series.map((s) => [s.key, s.label]));
  const colors = new Map(series.map((s) => [s.key, s.color]));
  let data = full.filter((d) => keys.includes(d.key));
  if (percent) data = toPercent(data, full);
  const byYear = d3.group(data, (d) => d.year);
  const half = 0.34;
  const bars = [];
  const bands = [];
  for (const year of yearList) {
    let y0 = 0;
    for (const key of keys) {
      const value = byYear.get(year)?.find((d) => d.key === key)?.value ?? 0;
      const y1 = y0 + value;
      bars.push({year, key, value, y0, y1, x1: year - half, x2: year + half});
      bands.push({key, x: year - half, y0, y1}, {key, x: year + half, y0, y1});
      y0 = y1;
    }
  }
  const fmt = percent ? (v) => `${v.toFixed(1)}%` : format ?? ((v) => money(v, basis));
  const totals = d3.rollup(bars, (v) => d3.sum(v, (d) => d.value), (d) => d.year);
  const fills = hatchFills(series);
  const plot = Plot.plot({
    width,
    height,
    marginLeft: 64,
    x: {label: null, tickFormat: "d", domain: [yearList[0] - 0.6, yearList.at(-1) + 0.6], ticks: yearList.filter((y, i) => yearList.length < 14 || i % Math.ceil(yearList.length / Math.max(4, Math.round(width / 70))) === 0)},
    y: {label: null, grid: true, tickFormat: percent ? (d) => `${d}%` : tickFormat ?? moneyTick(basis), domain: percent ? [0, 100] : undefined},
    color: {domain: keys, range: series.map(fills.fill)},
    marks: [
      keys.map((key) => Plot.areaY(bands.filter((d) => d.key === key), {x: "x", y1: "y0", y2: "y1", fill: colors.get(key), fillOpacity: 0.28, curve: "linear"})),
      Plot.rect(bars, {x1: "x1", x2: "x2", y1: "y0", y2: "y1", fill: "key", insetTop: 0.3}),
      Plot.ruleY([0]),
      Plot.tip(bars, Plot.pointer({
        x: (d) => d.year, y: (d) => (d.y0 + d.y1) / 2,
        title: (d) => `${labels.get(d.key)}, ${d.year}\n${fmt(d.value)}${percent ? "" : ` of ${fmt(totals.get(d.year))}`}`
      }))
    ]
  });
  return fills.addTo(plot);
}

/**
 * Approved and disbursed side by side, per year, in one colour: approvals
 * solid, disbursements hatched. points: [{year, approved, disbursed}], with
 * disbursed null where no source covers the year: such a year is shaded as not
 * covered, never drawn as a zero. label names the panel (small multiples).
 */
export function pairedBars(points, {color, width, height = 320, basis, years, format, label, empty}) {
  const yearList = years ?? [...new Set(points.map((d) => d.year))].sort((a, b) => a - b);
  const byYear = new Map(points.map((d) => [d.year, d]));
  const data = yearList.map((year) => ({year, approved: byYear.get(year)?.approved ?? 0, disbursed: byYear.get(year)?.disbursed ?? null}));
  if (!data.some((d) => d.approved || d.disbursed)) return emptyChart(empty);
  const fmt = format ?? ((v) => money(v, basis));
  const hatched = {color, hatch: true};
  const fills = hatchFills([hatched]);
  const top = d3.max(data, (d) => Math.max(d.approved, d.disbursed ?? 0)) || 1;
  const bottom = Math.min(0, d3.min(data, (d) => d.disbursed ?? 0));
  const small = height < 220;
  const plot = Plot.plot({
    width,
    height,
    marginLeft: 64,
    marginTop: label ? 26 : 12,
    x: {label: null, tickFormat: "d", domain: [yearList[0] - 0.6, yearList.at(-1) + 0.6], ticks: yearList.filter((y, i) => i % Math.max(1, Math.ceil(yearList.length / Math.max(3, Math.round(width / 70)))) === 0)},
    y: {label: null, grid: true, tickFormat: moneyTick(basis), domain: [bottom, top], ticks: small ? 3 : undefined},
    marks: [
      Plot.rect(data.filter((d) => d.disbursed == null), {x1: (d) => d.year - 0.46, x2: (d) => d.year + 0.46, y1: bottom, y2: top, fill: "var(--no-data)"}),
      Plot.rect(data, {x1: (d) => d.year - 0.4, x2: (d) => d.year, y1: 0, y2: "approved", fill: color, insetRight: 0.5}),
      Plot.rect(data.filter((d) => d.disbursed != null), {x1: (d) => d.year, x2: (d) => d.year + 0.4, y1: 0, y2: "disbursed", fill: fills.fill(hatched), insetLeft: 0.5}),
      Plot.ruleY([0]),
      label ? Plot.text([label], {frameAnchor: "top-left", dy: -20, fontWeight: 600, fontSize: 13, fill: "currentColor"}) : null,
      Plot.tip(data, Plot.pointerX({
        x: "year", y: (d) => Math.max(d.approved, d.disbursed ?? 0),
        title: (d) => `${label ? `${label}, ` : ""}${d.year}\nApproved: ${fmt(d.approved)}\nDisbursed: ${d.disbursed == null ? "not covered" : fmt(d.disbursed)}`
      }))
    ]
  });
  return fills.addTo(plot);
}

/** Lines by series; rows: [{x, key, value}]. */
export function lineChart(rows, {series, width, height = 360, yFormat = (v) => v, yLabel = null, yDomain, xFormat = "d", dots = true, empty = "No data for this selection."}) {
  const keys = series.map((s) => s.key);
  const labels = new Map(series.map((s) => [s.key, s.label]));
  const data = rows.filter((d) => d.value != null && Number.isFinite(d.value));
  if (!series.length || !data.length) return emptyChart(empty);
  const plot = Plot.plot({
    width,
    height,
    marginLeft: 56,
    x: {label: null, tickFormat: xFormat},
    y: {label: yLabel, grid: true, tickFormat: yFormat, domain: yDomain},
    color: {domain: keys, range: series.map((s) => s.color)},
    marks: [
      Plot.lineY(data, {x: "x", y: "value", z: "key", stroke: "key", strokeWidth: 2}),
      dots ? Plot.dot(data, {x: "x", y: "value", fill: "key", r: 2.2}) : null,
      Plot.tip(data, Plot.pointer({x: "x", y: "value", title: (d) => `${labels.get(d.key)}, ${d.x}\n${yFormat(d.value)}`}))
    ]
  });
  return wrap(swatches(series), plot);
}

/** Horizontal ranking; rows: [{label, value, color?, hatch?, note?}]. */
export function rankBars(rows, {width, format = (v) => v, color = "#12355b", max, marginLeft}) {
  const data = rows.filter((d) => d.value != null).map((d) => ({...d, color: d.color ?? color}));
  const longest = d3.max(data, (d) => String(d.label).length) ?? 10;
  const fills = hatchFills(data);
  return fills.addTo(Plot.plot({
    width,
    height: Math.max(80, data.length * 22 + 30),
    marginLeft: marginLeft ?? Math.min(220, 12 + longest * 7),
    marginRight: 80,
    x: {axis: null, domain: [0, max ?? d3.max(data, (d) => d.value) ?? 1]},
    y: {label: null, domain: data.map((d) => d.label), tickSize: 0},
    marks: [
      Plot.barX(data, {y: "label", x: "value", fill: fills.fill, title: (d) => `${d.label}: ${format(d.value)}${d.note ? `\n${d.note}` : ""}`}),
      Plot.text(data, {y: "label", x: "value", text: (d) => format(d.value), textAnchor: "start", dx: 4, fill: "currentColor"})
    ]
  }));
}

/**
 * Horizontal bars, one per group (a bank, an arm), split by series: as shares
 * of each bar's lending (100% bars) or as amounts, switched above the chart.
 * Shares stay shares of all the bar's lending when series are hidden, so one
 * sector alone shows its share in each bar.
 * rows: [{group, key, value}]; series: [{key, label, color}]; groups: display
 * order. id keeps the Shares / Amounts choice across redraws (default: the
 * series and groups); mode: the first choice, "share" or "amount". A series
 * with `hatch: true` is drawn hatched (money disbursed).
 */
export function shareBars(rows, {series, groups, width, format = (v) => v, tickFormat, groupLabel = (g) => g, keepEmpty = false, emptyText = "no lending matches the filters", id, mode = "share", toggle = true}) {
  const totals = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.group);
  const sums = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.group, (d) => d.key);
  const order = (groups ?? [...totals.keys()]).filter((g) => keepEmpty || totals.get(g) > 0);
  if (!series.length || !order.length) return emptyChart();
  const all = [];
  for (const group of order) for (const {key} of series) {
    const value = sums.get(group)?.get(key) ?? 0;
    if (value > 0) all.push({group, key, value, share: (100 * value) / totals.get(group)});
  }
  const present = series.filter((s) => all.some((d) => d.key === s.key));
  const chartId = id ?? `${series.map((s) => s.key).join("|")}::${order.join("|")}`;
  let root;
  const draw = (shown) => {
    const current = modes.get(chartId) ?? mode;
    const keys = shown.map((s) => s.key);
    const labels = new Map(shown.map((s) => [s.key, s.label]));
    const data = all.filter((d) => keys.includes(d.key));
    const shownTotals = d3.rollup(data, (v) => d3.sum(v, (d) => d.value), (d) => d.group);
    const empty = order.filter((g) => !(shownTotals.get(g) > 0));
    const percent = current === "share";
    const longest = d3.max(order, (g) => String(groupLabel(g)).length) ?? 6;
    const fills = hatchFills(shown);
    const plot = Plot.plot({
      width,
      height: 34 + order.length * 26,
      marginLeft: Math.min(220, 16 + longest * 8),
      style: {fontSize: "12px"},
      marginRight: percent ? 22 : 24,
      x: percent
        ? {label: null, domain: [0, 100], tickFormat: (d) => `${d}%`, grid: true, axis: "top"}
        : {label: null, grid: true, axis: "top", nice: true, tickFormat: tickFormat ?? format, ticks: Math.max(2, Math.round(width / 130))},
      y: {label: null, domain: order, tickFormat: groupLabel},
      color: {domain: keys, range: shown.map(fills.fill)},
      marks: [
        Plot.barX(data, Plot.stackX({y: "group", x: percent ? "share" : "value", fill: "key", order: keys, inset: 0.5})),
        empty.length ? Plot.text(empty, {y: (g) => g, x: 0, text: () => (totals.get(empty[0]) > 0 ? "none in the sectors shown" : emptyText), textAnchor: "start", dx: 6, fill: "#5f6b76", fontStyle: "italic"}) : null,
        Plot.tip(data, Plot.pointer(Plot.stackX({
          y: "group", x: percent ? "share" : "value", z: "key", order: keys,
          title: (d) => `${groupLabel(d.group)}: ${labels.get(d.key)}\n${d.share.toFixed(1)}% (${format(d.value)})`
        })))
      ]
    });
    return fills.addTo(plot);
  };
  root = toggleChart(present, draw, {toggle, top: () => modeSwitch(chartId, modes.get(chartId) ?? mode, () => root.redraw())});
  return root;
}

/** Horizontal bars stacked by series, one bar per label: rows [{label, key, value}]. */
export function stackedRank(rows, {series, labels: order, width, format = (v) => v, empty, toggle = true}) {
  if (!series.length || !order.length || !someValue(rows)) return emptyChart(empty);
  const present = series.filter((s) => rows.some((d) => d.key === s.key && d.value > 0));
  return toggleChart(present, (shown) => stackedRankPlot(rows.filter((d) => shown.some((s) => s.key === d.key)), {series: shown, order, width, format}), {toggle});
}

function stackedRankPlot(rows, {series, order, width, format}) {
  const keys = series.map((s) => s.key);
  const names = new Map(series.map((s) => [s.key, s.label]));
  const totals = d3.rollup(rows, (v) => d3.sum(v, (d) => d.value), (d) => d.label);
  const longest = d3.max(order, (g) => String(g).length) ?? 6;
  const plot = Plot.plot({
    width,
    height: 30 + order.length * 22,
    marginLeft: Math.min(220, 14 + longest * 7),
    marginRight: 80,
    x: {axis: null},
    y: {label: null, domain: order, tickSize: 0},
    color: {domain: keys, range: series.map((s) => s.color)},
    marks: [
      Plot.barX(rows, Plot.stackX({y: "label", x: "value", fill: "key", order: keys, inset: 0.4})),
      Plot.text(order, {y: (d) => d, x: (d) => totals.get(d) ?? 0, text: (d) => format(totals.get(d) ?? 0), textAnchor: "start", dx: 4, fill: "currentColor"}),
      Plot.tip(rows, Plot.pointer(Plot.stackX({y: "label", x: "value", z: "key", order: keys, title: (d) => `${d.label}: ${names.get(d.key)}\n${format(d.value)} of ${format(totals.get(d.label))}`})))
    ]
  });
  return plot;
}

// ---------------------------------------------------------------------------
// World map

export {worldFeatures, POINT_PLACES} from "./worldmap.f82dbe57.js";

/** Log-spaced thresholds (1, 2.5, 5 steps) covering the positive values. */
export function thresholds(values, steps = 7) {
  const pos = values.filter((v) => v > 0).sort(d3.ascending);
  if (!pos.length) return [1];
  const lo = d3.quantile(pos, 0.05);
  const hi = d3.quantile(pos, 0.97);
  const ladder = [];
  for (let e = 3; e <= 13; e++) for (const m of [1, 2.5, 5]) ladder.push(m * 10 ** e);
  let cut = ladder.filter((t) => t >= lo && t <= hi);
  while (cut.length > steps) cut = cut.filter((_, i) => i % 2 === 0);
  return cut.length ? cut : [d3.median(pos)];
}

/**
 * Choropleth of values (Map iso3 -> number) on the zoomable world map
 * (worldmap.js). Countries with a zero are grey, countries absent from the
 * data lighter grey.
 */
export function choropleth(values, {world, countries, basis = "usd_2025", width, legendLabel, format, legendFormat, onSelect, selected, cuts: fixedCuts, binLabels, colorRange = ["#d6e6f4", "#08306b"]}) {
  const features = worldFeatures(world, countries);
  const names = new Map(countries.map((c) => [c.iso3, c.name]));
  const fmt = format ?? ((v) => money(v, basis));
  const cuts = fixedCuts ?? thresholds([...values.values()]);
  const colors = d3.quantize(d3.interpolateRgb(...colorRange), cuts.length + 1);
  const scale = d3.scaleThreshold(cuts, colors);
  const known = (iso3) => iso3 && values.has(iso3) && values.get(iso3) != null;
  const fill = (iso3) => {
    if (!known(iso3)) return NO_DATA;
    const v = values.get(iso3);
    return v > 0 ? scale(v) : "var(--zero)";
  };
  const tip = (iso3, f) => ({title: names.get(iso3) ?? f?.properties?.name ?? iso3, lines: [known(iso3) ? fmt(values.get(iso3)) : "No data"]});
  const label = legendLabel ?? BASES[basis]?.label;
  const map = zoomMap({features, names, width, fill, tip, onSelect, selected, ariaLabel: `Zoomable world map: ${label}. The table tab lists every country.`});
  const legend = thresholdLegend(cuts, colors, {label, labels: binLabels, format: legendFormat ?? ((v) => money(v, basis).replace(/\.0+(?=[a-z])/, ""))});
  return wrap(legend, map);
}

export function thresholdLegend(cuts, colors, {label, format, labels}) {
  const div = document.createElement("div");
  div.className = "legend-row";
  div.setAttribute("aria-label", `Colour key: ${label}`);
  const items = [
    {label: "No data", color: "var(--no-data)"},
    {label: "Zero", color: "var(--zero)"}
  ];
  if (labels) {
    labels.forEach((text, i) => items.push({label: text, color: colors[i]}));
  } else {
    items.push({label: `< ${format(cuts[0])}`, color: colors[0]});
    for (let i = 1; i < cuts.length; i++) items.push({label: `${format(cuts[i - 1])}–${format(cuts[i])}`, color: colors[i]});
    items.push({label: `≥ ${format(cuts.at(-1))}`, color: colors.at(-1)});
  }
  const strong = document.createElement("strong");
  strong.textContent = `${label}:`;
  div.append(strong);
  for (const item of items) {
    const span = document.createElement("span");
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.background = item.color;
    sw.style.border = "1px solid #c9d3dc";
    span.append(sw, item.label);
    div.append(span);
  }
  return div;
}

/**
 * A stat-tile sparkline; points: [{x, y}] in x order. A 2px line in the
 * de-emphasis colour over a zero baseline, the latest point in the accent.
 * Hover or keyboard focus shows the nearest point's x and value (arrow keys,
 * Home and End step through the points). `label` is the accessible summary;
 * the page must also give the values in a table.
 */
export function sparkline(points, {width = 300, height = 56, format = (v) => v, label, color = "#7d93a9", accent = "#b5477a"} = {}) {
  const m = {top: 7, right: 6, bottom: 5, left: 6};
  const x = d3.scaleLinear(d3.extent(points, (d) => d.x), [m.left, width - m.right]);
  const y = d3.scaleLinear([0, d3.max(points, (d) => d.y) || 1], [height - m.bottom, m.top]);
  const last = points.length - 1;
  const ns = "http://www.w3.org/2000/svg";
  const node = (name, attrs) => {
    const e = document.createElementNS(ns, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  const svg = node("svg", {viewBox: `0 0 ${width} ${height}`, width, height, "aria-hidden": "true", focusable: "false"});
  const baseline = node("line", {x1: m.left, x2: width - m.right, y1: y(0), y2: y(0), stroke: "#c2c2c2", "stroke-width": 1});
  const path = node("path", {d: d3.line((d) => x(d.x), (d) => y(d.y))(points), fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round"});
  const rule = node("line", {y1: m.top - 4, y2: height - m.bottom, stroke: "#c2c2c2", "stroke-width": 1, visibility: "hidden"});
  const latest = node("circle", {cx: x(points[last].x), cy: y(points[last].y), r: 4, fill: accent, stroke: "#fff", "stroke-width": 2});
  const marker = node("circle", {r: 4, stroke: "#fff", "stroke-width": 2, visibility: "hidden"});
  svg.append(baseline, path, rule, latest, marker);

  const wrap = document.createElement("div");
  wrap.className = "sparkline";
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", label);
  const tip = document.createElement("div");
  tip.className = "sparkline-tip";
  tip.hidden = true;
  wrap.append(svg, tip);

  let current = null;
  function show(i) {
    current = i;
    const d = points[i];
    const px = x(d.x);
    rule.setAttribute("x1", px);
    rule.setAttribute("x2", px);
    rule.setAttribute("visibility", "visible");
    marker.setAttribute("cx", px);
    marker.setAttribute("cy", y(d.y));
    marker.setAttribute("fill", i === last ? accent : color);
    marker.setAttribute("visibility", "visible");
    tip.textContent = `${d.x}: ${format(d.y)}`;
    tip.hidden = false;
    // Anchor the tip at the point, kept inside the tile at either end.
    const share = px / width;
    tip.style.left = `${100 * share}%`;
    tip.style.transform = `translateX(${-100 * share}%)`;
  }
  function hide() {
    current = null;
    rule.setAttribute("visibility", "hidden");
    marker.setAttribute("visibility", "hidden");
    tip.hidden = true;
  }
  wrap.addEventListener("pointermove", (event) => {
    const rect = svg.getBoundingClientRect();
    const px = ((event.clientX - rect.left) * width) / rect.width;
    show(d3.minIndex(points, (d) => Math.abs(x(d.x) - px)));
  });
  wrap.addEventListener("pointerleave", () => (document.activeElement === wrap ? show(current ?? last) : hide()));
  wrap.addEventListener("focus", () => show(current ?? last));
  wrap.addEventListener("blur", hide);
  wrap.addEventListener("keydown", (event) => {
    const step = {ArrowLeft: -1, ArrowRight: 1}[event.key];
    const jump = {Home: 0, End: last}[event.key];
    if (step == null && jump == null) return;
    event.preventDefault();
    show(jump ?? Math.max(0, Math.min(last, (current ?? last) + step)));
  });
  return wrap;
}

/** Small inline bars for side panels: rows [{label, value, color, hatch}] (hatch: money disbursed). */
export function miniBars(rows, {format = (v) => v, total} = {}) {
  const max = total ?? d3.max(rows, (d) => d.value) ?? 1;
  const list = document.createElement("div");
  list.setAttribute("role", "list");
  for (const d of rows) {
    const item = document.createElement("div");
    item.setAttribute("role", "listitem");
    item.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.2rem .6rem;font-size:.88rem;margin:.28rem 0";
    item.innerHTML = `<span>${escapeHtml(d.label)}${d.badge ? ` <span class="badge badge-gray">${escapeHtml(d.badge)}</span>` : ""}</span><b style="font-variant-numeric:tabular-nums">${escapeHtml(format(d.value))}</b>`;
    const bar = document.createElement("div");
    bar.style.cssText = `grid-column:1/-1;height:6px;border-radius:3px;background:${d.color ?? "#12355b"};width:${Math.max(1, (100 * d.value) / max)}%`;
    if (d.hatch) bar.style.backgroundImage = hatchPattern(d.color ?? "#12355b");
    item.append(bar);
    list.append(item);
  }
  return list;
}

export {count};

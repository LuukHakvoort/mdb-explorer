// Small charts for the home page's four main findings. They draw the thesis's
// own estimates (data/thesis_findings.json, whose _comment names the tables),
// not the site's live data. The four share one colour language:
//
//   blue  the bank lends more to countries that vote like its shareholders
//         (a negative effect of UN-vote distance, significant or credible);
//   rose  the reverse (a positive effect);
//   grey ring  no clear link: the 95% interval includes no effect.
//
// Blue #2370cd and rose #b5477a pass the dataviz palette validator on white
// (lightness, chroma, colour-blind separation, contrast). Each chart has a
// hover tip and a table of its numbers.

import * as Plot from "../../_npm/@observablehq/plot@0.6.19/2e9f152c.js";

export const ALIGNED = "#2370cd";
export const REVERSE = "#b5477a";
const RING = "#8d99a6";
const STEM = "#d5dbe2";

const MEASURES = [["hegemonic", "largest shareholder"], ["large", "large shareholders"], ["coalition", "all shareholders"]];
const PARTS = [["selection", "whether to lend"], ["amount", "how much"], ["overall", "overall"]];
const MARGINS = [["between", "between countries"], ["within", "within a country over time"]];
const MEASURE_NAME = Object.fromEntries(MEASURES);
const PART_NAME = Object.fromEntries(PARTS);
const MARGIN_NAME = Object.fromEntries(MARGINS);

/** A Bayesian effect [median, lower, upper] is credible when its interval excludes 1. */
const credible = ([, lo, hi]) => lo > 1 || hi < 1;
const tone = (aligned, clear) => (clear ? (aligned ? ALIGNED : REVERSE) : null);
const signed = (v, digits = 2) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}`;
const factor = ([m, lo, hi]) => `×${m.toFixed(2)} [${lo.toFixed(2)}, ${hi.toFixed(2)}]`;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) if (value != null) node.setAttribute(key, value);
  node.append(...children.filter((c) => c != null));
  return node;
}

/** The PPML/GPPML rows: each bank's coefficient with a 95% interval. */
function regressionRows(data, names) {
  return Object.entries(data.regression.banks).map(([bank, [beta, se, estimator]]) => {
    const lo = beta - 1.96 * se;
    const hi = beta + 1.96 * se;
    const clear = lo > 0 || hi < 0;
    return {bank, name: names[bank] ?? bank, beta, se, estimator, lo, hi, clear, color: tone(beta < 0, clear)};
  });
}

const verdict = (d) => (d.clear ? (d.color === ALIGNED ? "lends more to countries that vote like its largest shareholder" : "lends more to countries that vote differently") : "no clear link");

/** A small table of the numbers behind a chart, folded away. */
function numbers(caption, head, rows) {
  return el("details", {class: "finding-numbers"},
    el("summary", {}, "The numbers"),
    el("div", {class: "table-scroll"}, el("table", {},
      el("caption", {class: "sr-only"}, caption),
      el("thead", {}, el("tr", {}, ...head.map((h) => el("th", {scope: "col"}, h)))),
      el("tbody", {}, ...rows.map((r) => el("tr", {}, ...r.map((c, i) => el(i ? "td" : "th", i ? {} : {scope: "row"}, String(c))))))))
  );
}

// Plot labels each mark's <g> with aria-label ("dot", "tip", …), which ARIA
// does not allow on a <g> without a role. As in grapher.js, each chart is one
// image named after it instead, and "The numbers" holds its data as text. Tips
// are redrawn on every pointer move, hence the observer.
function tidy(node, label) {
  const pass = () => {
    for (const g of node.querySelectorAll("svg g[aria-label]")) g.removeAttribute("aria-label");
    for (const svg of node.querySelectorAll('svg[class^="plot-"]:not([role])')) {
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", label);
    }
  };
  pass();
  new MutationObserver(pass).observe(node, {subtree: true, childList: true});
  return node;
}

function figure(label, chart, caption, table) {
  return el("figure", {class: "finding-fig"}, tidy(chart, label), el("figcaption", {}, caption), table);
}

/** The legend the four charts share. */
export function findingsLegend() {
  const item = (cls, color, text) => el("li", {}, el("span", {class: `fl-mark ${cls}`, style: `--c: ${color}`, "aria-hidden": "true"}), text);
  return el("ul", {class: "findings-legend", "aria-label": "Colours in the four charts"},
    item("fl-fill", ALIGNED, "lends more to countries that vote like its shareholders"),
    item("fl-fill", REVERSE, "lends more to countries that vote differently"),
    item("fl-ring", RING, "no clear link"));
}

/** 01: each bank's effect, grouped by the thesis's five ownership groups. */
export function bankEffects(data, {width, names = {}}) {
  const rows = regressionRows(data, names);
  const byBank = new Map(rows.map((d) => [d.bank, d]));
  const order = [];
  const headers = [];
  for (const {group, banks} of data.groups) {
    const shown = banks.filter((b) => byBank.has(b));
    if (!shown.length) continue;
    headers.push({key: `§${group}`, group});
    order.push(`§${group}`, ...shown);
  }
  const chart = Plot.plot({
    width,
    height: order.length * 17 + 40,
    marginLeft: 50,
    marginRight: 10,
    marginTop: 4,
    marginBottom: 30,
    style: {fontSize: "11px"},
    x: {domain: [-1.25, 2.3], ticks: [-1, 0, 1, 2], tickFormat: (v) => signed(v, 0), label: null},
    y: {domain: order, tickFormat: (k) => (k.startsWith("§") ? "" : k), tickSize: 0, label: null},
    marks: [
      Plot.ruleX([0], {stroke: "#b8c2cc"}),
      Plot.text(headers, {y: "key", text: "group", frameAnchor: "left", textAnchor: "start", dx: -48, fontWeight: 600, fill: "#5f6b76"}),
      Plot.ruleY(rows, {y: "bank", x1: "lo", x2: "hi", stroke: (d) => d.color ?? RING, strokeWidth: 2}),
      Plot.dot(rows, {y: "bank", x: "beta", r: 4.5, fill: (d) => d.color ?? "white", stroke: (d) => d.color ?? RING, strokeWidth: 1.6}),
      Plot.tip(rows, Plot.pointerY({y: "bank", x: "beta",
        title: (d) => `${d.name}\n${d.estimator} coefficient ${signed(d.beta, 3)} (s.e. ${d.se.toFixed(3)})\n95% interval ${signed(d.lo)} to ${signed(d.hi)}: ${verdict(d)}`}))
    ]
  });
  return figure("Each bank's effect of UN-vote distance on lending, by ownership group",
    chart,
    "Coefficient on distance from the largest shareholder's UN votes, with its 95% interval (GPPML; the EIB's is PPML). Left of zero: less lending to countries that vote unlike that shareholder. CDB and NDB have no estimate. Thesis, Tables C.1–C.2.",
    numbers("Coefficients by bank", ["Bank", "Group", "Coefficient", "95% interval", "Estimator"],
      order.filter((k) => !k.startsWith("§")).map((b) => {
        const d = byBank.get(b);
        return [d.bank, data.groups.find((g) => g.banks.includes(b)).group, signed(d.beta, 3), `${signed(d.lo)} to ${signed(d.hi)}`, d.estimator];
      })));
}

/** 02: credible effects on whether a bank lends, against how much it lends. */
export function selectionVsAmount(data, {width, names = {}}) {
  const banks = data.groups.flatMap((g) => g.banks);
  const cells = MEASURES.flatMap(([m]) => MARGINS.map(([g]) => `${m}|${g}`));
  const narrow = width < 460;
  const panel = (part) => {
    const rows = banks.flatMap((bank) => cells.map((cell) => {
      const [m, g] = cell.split("|");
      const t = data.bayes[m][bank][g][part];
      const clear = credible(t);
      return {bank, cell, t, clear, color: tone(t[0] < 1, clear), name: names[bank] ?? bank, m, g};
    }));
    const chart = Plot.plot({
      width,
      height: cells.length * 13 + (narrow ? 44 : 24),
      marginLeft: 4,
      marginRight: 4,
      marginTop: 4,
      marginBottom: narrow ? 40 : 20,
      style: {fontSize: "10px"},
      x: {domain: banks, label: null, tickSize: 0, tickRotate: narrow ? -90 : 0},
      y: {domain: cells, axis: null},
      marks: [
        Plot.dot(rows, {x: "bank", y: "cell", r: 4, fill: (d) => d.color ?? "white", stroke: (d) => d.color ?? RING, strokeWidth: 1.3}),
        Plot.tip(rows, Plot.pointer({x: "bank", y: "cell",
          title: (d) => `${d.name}\n${PART_NAME[part]}, ${MARGIN_NAME[d.g]}, ${MEASURE_NAME[d.m]}\n${factor(d.t)}${d.clear ? "" : ": no clear link"}`}))
      ]
    });
    const n = rows.filter((d) => d.clear).length;
    tidy(chart, `${PART_NAME[part] === "how much" ? "How much it gets" : "Whether a country gets a loan"}: ${n} of ${rows.length} estimates clear`);
    return {rows, chart, n};
  };
  const sel = panel("selection");
  const amt = panel("amount");
  const head = (title, {n, rows}) => el("p", {class: "finding-panel-title"}, el("strong", {}, title), ` ${n} of ${rows.length} estimates clear`);
  const body = el("div", {}, head("Whether a country gets a loan:", sel), sel.chart, head("How much it gets:", amt), amt.chart);
  const row = (d, part) => [d.bank, PART_NAME[part], MARGIN_NAME[d.g], MEASURE_NAME[d.m], factor(d.t), d.clear ? "yes" : "no"];
  return figure("Credible effects of UN-vote distance on whether banks lend and on how much",
    body,
    "Each column is a bank, each dot one estimate: between and within countries, for three ways of weighting shareholders' votes. Filled: the 95% credible interval excludes no effect. Bayesian hurdle model, thesis Tables C.3–C.5.",
    numbers("Selection and amount effects by bank", ["Bank", "Effect on", "Comparison", "Shareholders", "Factor [95% interval]", "Clear"],
      [...sel.rows.map((d) => row(d, "selection")), ...amt.rows.map((d) => row(d, "amount"))]));
}

/** 03: clear effects between countries against within a country, for five banks. */
export function betweenWithin(data, {width, names = {}, banks = ["EIB", "IDA", "EBRD", "AfDB", "CAF"]}) {
  // Nine estimates per row, in three groups of three: one group per way of
  // weighting shareholders' votes, with a gap between groups.
  const combos = MEASURES.flatMap(([m]) => PARTS.map(([p]) => `${m}|${p}`));
  const columns = MEASURES.flatMap(([m], i) => [...(i ? [`gap${i}`] : []), ...PARTS.map(([p]) => `${m}|${p}`)]);
  const keys = ["§head", ...banks.flatMap((b) => [`${b}|between`, `${b}|within`])];
  const rows = keys.slice(1).flatMap((key) => {
    const [bank, g] = key.split("|");
    return combos.map((combo) => {
      const [m, p] = combo.split("|");
      const t = data.bayes[m][bank][g][p];
      const clear = credible(t);
      return {key, bank, g, m, p, combo, t, clear, color: tone(t[0] < 1, clear), name: names[bank] ?? bank};
    });
  });
  const counts = keys.slice(1).map((key) => ({key, n: rows.filter((d) => d.key === key && d.clear).length}));
  const heads = MEASURES.map(([m, name]) => ({combo: `${m}|amount`, text: name.replace(" shareholders", "").replace(" shareholder", "")}));
  const chart = Plot.plot({
    width: Math.min(width, 440),
    height: keys.length * 16 + 8,
    marginLeft: 104,
    marginRight: 48,
    marginTop: 2,
    marginBottom: 4,
    style: {fontSize: "11px"},
    x: {domain: columns, axis: null, padding: 0.15},
    y: {domain: keys, tickSize: 0, label: null, tickFormat: (k) => {
      if (k === "§head") return "";
      const [b, g] = k.split("|");
      return g === "between" ? `${b} · between` : "within";
    }},
    marks: [
      Plot.text(heads, {x: "combo", y: () => "§head", text: "text", fill: "#5f6b76", fontSize: 10}),
      Plot.dot(rows, {x: "combo", y: "key", r: 4.2, fill: (d) => d.color ?? "white", stroke: (d) => d.color ?? RING, strokeWidth: 1.3}),
      Plot.text(counts, {y: "key", text: (d) => `${d.n} of 9`, frameAnchor: "right", textAnchor: "start", dx: 6, fill: "#5f6b76"}),
      Plot.tip(rows, Plot.pointer({x: "combo", y: "key",
        title: (d) => `${d.name}, ${MARGIN_NAME[d.g]}\n${PART_NAME[d.p]}, ${MEASURE_NAME[d.m]}\n${factor(d.t)}${d.clear ? "" : ": no clear link"}`}))
    ]
  });
  return figure("Clear effects of UN-vote distance between countries and within a country, for five banks",
    chart,
    "Each row has nine estimates: for three ways of weighting shareholders' votes (largest, large, all), the effect on the decision to lend, on the amount and overall. Filled: the 95% credible interval excludes no effect. Between: differences across countries; within: changes in one country over time. Thesis Tables C.3–C.5.",
    numbers("Between and within effects", ["Bank", "Comparison", "Effect on", "Shareholders", "Factor [95% interval]", "Clear"],
      rows.map((d) => [d.bank, MARGIN_NAME[d.g], PART_NAME[d.p], MEASURE_NAME[d.m], factor(d.t), d.clear ? "yes" : "no"])));
}

/** 04: the G10's share of each bank's votes, with the bank's result from chart 01. */
export function westernShare(data, {width, names = {}}) {
  const rows = regressionRows(data, names)
    .map((d) => ({...d, g10: data.g10_share.banks[d.bank]}))
    .sort((a, b) => b.g10 - a.g10 || a.bank.localeCompare(b.bank));
  const chart = Plot.plot({
    width,
    height: rows.length * 19 + 32,
    marginLeft: 50,
    marginRight: 40,
    marginTop: 4,
    marginBottom: 26,
    style: {fontSize: "11px"},
    x: {domain: [0, 80], ticks: [0, 25, 50, 75], tickFormat: (v) => `${v}%`, label: null},
    y: {domain: rows.map((d) => d.bank), tickSize: 0, label: null},
    marks: [
      Plot.ruleY(rows, {y: "bank", x1: 0, x2: "g10", stroke: STEM, strokeWidth: 2}),
      Plot.dot(rows, {y: "bank", x: "g10", r: 4.5, fill: (d) => d.color ?? "white", stroke: (d) => d.color ?? RING, strokeWidth: 1.6}),
      Plot.text(rows, {y: "bank", x: "g10", text: (d) => `${Math.round(d.g10)}%`, textAnchor: "start", dx: 8, fill: "#5f6b76"}),
      Plot.tip(rows, Plot.pointerY({y: "bank", x: "g10",
        title: (d) => `${d.name}\nG10 share of votes: ${d.g10.toFixed(1)}%\n${verdict(d)} (chart 01)`}))
    ]
  });
  return figure("The G10's share of each bank's votes, coloured by the bank's result",
    chart,
    "Share of votes (or capital) held by the G10, averaged over 2002–2025, with each bank's result from the first chart. Thesis, Table 3 and Tables C.1–C.2.",
    numbers("G10 vote shares and results", ["Bank", "G10 share", "Result"],
      rows.map((d) => [d.bank, `${d.g10.toFixed(1)}%`, verdict(d)])));
}

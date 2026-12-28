// "Biggest lender" maps: each country shaded by the bank that approved the most
// for it, in that bank's colour across the site.
//
// With twenty-odd banks some neighbouring colours are hard to tell apart,
// for colour-blind readers above all, so colour is never the only cue: zoomed
// in, every country's label names its lender; the tooltip names it with its
// amount and share; clicking a bank in the key picks out its countries (the
// rest fade); the "By bank" small multiples give each bank a map of its own;
// and the table lists every country.

import * as d3 from "../../_npm/d3@7.9.2/172963d6.js";
import {zoomMap, worldFeatures, NO_DATA, POINT_PLACES} from "./worldmap.f82dbe57.js";

// Countries whose biggest lender is not the bank picked out in the key.
const FADED = "#e3e8ed";
// In the small multiples: countries with lending from other banks.
const OTHER_LENDING = "#d3d9df";

/**
 * Per country: {top: {key, value}, next, total, n, tie} from a Map iso3 ->
 * Map key -> amount. Ties go to the key first in `order`.
 */
export function topLenders(byCountry, order = []) {
  const rank = new Map(order.map((k, i) => [k, i]));
  const out = new Map();
  for (const [iso3, sums] of byCountry) {
    const list = [...sums].filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1] || (rank.get(a[0]) ?? 999) - (rank.get(b[0]) ?? 999));
    out.set(iso3, {
      top: list[0] ? {key: list[0][0], value: list[0][1]} : null,
      next: list[1] ? {key: list[1][0], value: list[1][1]} : null,
      total: d3.sum(list, (d) => d[1]),
      n: list.length,
      tie: list.length > 1 && list[0][1] === list[1][1]
    });
  }
  return out;
}

/** [{key, n}] for every bank that is the biggest lender somewhere, most countries first. */
export function winnersOf(top, order = []) {
  const rank = new Map(order.map((k, i) => [k, i]));
  const counts = d3.rollup([...top.values()].filter((d) => d.top), (v) => v.length, (d) => d.top.key);
  return [...counts].map(([key, n]) => ({key, n})).sort((a, b) => b.n - a.n || (rank.get(a.key) ?? 999) - (rank.get(b.key) ?? 999));
}

const countriesText = (n) => `${n} countr${n === 1 ? "y" : "ies"}`;

function swatch(background, border = false) {
  const sw = document.createElement("span");
  sw.className = "swatch";
  sw.style.background = background;
  if (border) sw.style.border = "1px solid #c9d3dc";
  return sw;
}

/**
 * The zoomable map with its key. top: topLenders() output; label(key) and
 * color(key): the bank's name and colour on the site; format(value) -> money
 * text.
 */
export function topLenderMap(top, {world, countries, width, label, color, format, order = [], onSelect, selected, period}) {
  const features = worldFeatures(world, countries);
  const names = new Map(countries.map((c) => [c.iso3, c.name]));
  const winners = winnersOf(top, order);
  let focus = null; // the bank picked out in the key
  const share = (v, total) => `${Math.round((100 * v) / total)}%`;
  const fill = (iso3) => {
    const d = top.get(iso3);
    if (!d || !d.top) return NO_DATA;
    if (focus && d.top.key !== focus) return FADED;
    return color(d.top.key);
  };
  const tip = (iso3, f) => {
    const d = top.get(iso3);
    const title = names.get(iso3) ?? f?.properties?.name ?? iso3;
    if (!d || !d.top) return {title, lines: ["No lending recorded from the banks shown"]};
    const lines = [`Biggest lender: ${label(d.top.key)}, ${format(d.top.value)} (${share(d.top.value, d.total)} of the total)`];
    if (d.next) lines.push(`${d.tie ? "Tied with" : "Next"}: ${label(d.next.key)}, ${format(d.next.value)} (${share(d.next.value, d.total)})`);
    lines.push(`${d.n} bank${d.n === 1 ? "" : "s"} lent ${format(d.total)} in all`);
    return {title, lines};
  };
  const labelOf = (iso3) => {
    const d = top.get(iso3);
    return [names.get(iso3) ?? iso3, d?.top ? label(d.top.key) : null];
  };
  const map = zoomMap({features, names, width, fill, tip, label: labelOf, onSelect, selected,
    ariaLabel: `Zoomable world map of each country's biggest lender ${period}, in each bank's colour. The table tab lists every country.`});

  const key = document.createElement("div");
  key.className = "legend-row top-key";
  const drawKey = () => {
    key.replaceChildren();
    const strong = document.createElement("strong");
    strong.textContent = "Biggest lender of (countries); click a bank to pick out its countries:";
    key.append(strong);
    for (const w of winners) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "top-chip";
      chip.dataset.key = w.key;
      const on = focus === w.key;
      chip.setAttribute("aria-pressed", String(on));
      chip.title = `${label(w.key)} is the biggest lender of ${countriesText(w.n)}. ${on ? "Click to show every bank again." : "Click to show its countries alone."}`;
      chip.append(swatch(color(w.key)), `${label(w.key)} (${w.n})`);
      chip.addEventListener("click", () => {
        focus = focus === w.key ? null : w.key;
        drawKey();
        map.update({fill});
        key.querySelector(`[data-key="${CSS.escape(w.key)}"]`)?.focus();
      });
      key.append(chip);
    }
    const none = document.createElement("span");
    none.append(swatch(NO_DATA, true), "No lending recorded");
    key.append(none);
    if (focus) {
      const faded = document.createElement("span");
      faded.append(swatch(FADED, true), "Another bank");
      key.append(faded);
    }
  };
  drawKey();
  const div = document.createElement("div");
  div.append(key, map);
  return div;
}

/**
 * Small multiples: one static world map per bank that is the biggest lender
 * somewhere, its countries in its colour, every other country with lending in
 * a light grey. Small countries won by the bank get a dot, so island states
 * stay visible. worldLow (1:110m) draws the panels; world (1:50m) places the dots.
 */
export function topLenderPanels(top, {world, worldLow, countries, width, label, color, order = []}) {
  const winners = winnersOf(top, order);
  const grid = document.createElement("div");
  grid.className = "top-panels";
  if (!winners.length) return grid;
  const columns = Math.max(1, Math.min(4, Math.floor(width / 250)));
  const panelWidth = Math.floor((width - (columns - 1) * 12) / columns);
  const sphere = {type: "Sphere"};
  const projection = d3.geoEqualEarth().rotate([-10, 0]).fitWidth(panelWidth - 2, sphere);
  const [[, y0], [, y1]] = d3.geoPath(projection).bounds(sphere);
  const height = Math.ceil(y1 - y0) + 2;
  projection.translate([projection.translate()[0] + 1, projection.translate()[1] - y0 + 1]);
  const path = d3.geoPath(projection);
  const names = new Map(countries.map((c) => [c.iso3, c.name]));
  const low = worldFeatures(worldLow, countries).filter((f) => f.properties.name !== "Antarctica");
  const fine = worldFeatures(world, countries).filter((f) => f.properties.iso3);
  // One anchor per country, from the 1:50m data (many small states are not in 1:110m).
  const anchors = new Map();
  for (const f of fine) {
    const area = d3.geoArea(f);
    const known = anchors.get(f.properties.iso3);
    if (!known || area > known.area) anchors.set(f.properties.iso3, {area, xy: projection(d3.geoCentroid(f)), px: path.area(f)});
  }
  for (const [iso3, coordinates] of Object.entries(POINT_PLACES)) {
    if (!anchors.has(iso3)) anchors.set(iso3, {area: 0, xy: projection(coordinates), px: 0});
  }
  const lowShapes = low.map((f) => ({iso3: f.properties.iso3, d: path(f)}));
  for (const w of winners) {
    const hue = color(w.key);
    const mine = new Set([...top].filter(([, d]) => d.top?.key === w.key).map(([iso3]) => iso3));
    const panel = document.createElement("figure");
    panel.className = "top-panel";
    const caption = document.createElement("figcaption");
    caption.append(swatch(hue), `${label(w.key)}: biggest lender of ${countriesText(w.n)}`);
    const svg = d3.create("svg").attr("viewBox", [0, 0, panelWidth, height]).attr("width", panelWidth).attr("height", height)
      .attr("role", "img").attr("aria-label", `${label(w.key)} is the biggest lender of ${countriesText(w.n)}: ${[...mine].map((iso3) => names.get(iso3) ?? iso3).sort().join(", ")}.`);
    svg.append("path").attr("d", path(sphere)).attr("fill", "#f8fbfd").attr("stroke", "#c9d3dc").attr("stroke-width", 0.5);
    svg.append("g").selectAll("path").data(lowShapes).join("path").attr("d", (d) => d.d)
      .attr("fill", (d) => (mine.has(d.iso3) ? hue : top.get(d.iso3)?.top ? OTHER_LENDING : NO_DATA))
      .attr("stroke", "white").attr("stroke-width", 0.3)
      .append("title").text((d) => names.get(d.iso3) ?? "");
    // Dots for the bank's small countries, which the panels' scale hides.
    const dots = [...mine].map((iso3) => ({iso3, ...anchors.get(iso3)})).filter((d) => d.xy && d.px < 6);
    svg.append("g").selectAll("circle").data(dots).join("circle")
      .attr("cx", (d) => d.xy[0]).attr("cy", (d) => d.xy[1]).attr("r", 2.6)
      .attr("fill", hue).attr("stroke", "white").attr("stroke-width", 0.8)
      .append("title").text((d) => names.get(d.iso3) ?? d.iso3);
    panel.append(caption, svg.node());
    grid.append(panel);
  }
  grid.style.gridTemplateColumns = `repeat(${columns}, ${panelWidth}px)`;
  return grid;
}

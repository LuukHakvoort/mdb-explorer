// A zoomable world map in SVG, shared by every flat map on the site.
//
// Zoom: the +, − and reset buttons; Ctrl or ⌘ with the scroll wheel (a
// trackpad pinch sends that too), so scrolling the page is never captured; two
// fingers on a touch screen, while one finger still scrolls the page; and, when
// the map has focus, the + and − keys, 0 to reset and the arrow keys to pan.
// "Find a country" zooms to any country and pins its tooltip.
//
// Small countries stay identifiable: those under SMALL_AREA square pixels at
// the world view carry a dot of constant size at their largest island, with a
// larger hover target, and once zoomed in the names (or the caller's labels)
// appear wherever they fit without overlapping. Borders keep their width at
// every zoom.

import * as d3 from "../../_npm/d3@7.9.2/172963d6.js";
import {feature} from "../../_node/topojson-client@3.1.0/index.a55369bb.js";

const NAME_TO_ISO3 = {"Kosovo": "XKX", "Somaliland": "SOM", "N. Cyprus": "CYP"};
// Places with no polygon at 1:50m: drawn as dots.
export const POINT_PLACES = {TUV: [179.2, -8.52]};

/** GeoJSON features from world-atlas, each with properties.iso3 set. */
export function worldFeatures(world, countries) {
  const byNumeric = new Map(countries.filter((c) => c.iso_numeric).map((c) => [String(c.iso_numeric).padStart(3, "0"), c.iso3]));
  const features = feature(world, world.objects.countries).features;
  for (const f of features) {
    f.properties.iso3 = (f.id && byNumeric.get(String(f.id))) || NAME_TO_ISO3[f.properties.name] || null;
  }
  return features;
}

export const NO_DATA = "var(--no-data)";
const SMALL_AREA = 14; // px² at the world view, for a 1000 px wide map
const DOT_R = 3.4; // px on screen, at every zoom
const HIT_R = 9; // px: a dot's hover and click target
const MAX_ZOOM = 40;
const LABEL_FONT = 11;
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let counter = 0;
let measureContext;

function textWidth(text, weight = 400) {
  measureContext ??= document.createElement("canvas").getContext("2d");
  measureContext.font = `${weight} ${LABEL_FONT}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  return measureContext.measureText(text).width;
}

/** The feature's largest polygon, as a feature of its own (France without its
 * overseas departments, the contiguous United States). */
function mainPart(f) {
  if (f.geometry?.type !== "MultiPolygon") return f;
  let best = null;
  let bestArea = -1;
  for (const coordinates of f.geometry.coordinates) {
    const part = {type: "Feature", properties: f.properties, geometry: {type: "Polygon", coordinates}};
    const area = d3.geoArea(part);
    if (area > bestArea) [best, bestArea] = [part, area];
  }
  return best ?? f;
}

/**
 * features: worldFeatures() output (Antarctica already dropped by the
 * caller, or here); names: Map iso3 -> name; fill(iso3, feature) -> colour
 * or null for no data; tip(iso3, feature) -> {title, lines} or null;
 * label(iso3) -> [name line, second line?] for the zoomed-in labels (default:
 * the name); onSelect(iso3) on click; selected: an iso3 to outline.
 * The returned element has update({fill, label, tip}) to recolour in place,
 * keeping the zoom, and zoomTo(iso3).
 */
export function zoomMap({features: all, names, width, fill, tip, label, onSelect, selected = null, ariaLabel}) {
  const features = all.filter((f) => f.properties.name !== "Antarctica");
  let fillOf = fill;
  let tipOf = tip ?? ((iso3, f) => ({title: names.get(iso3) ?? f?.properties?.name ?? iso3, lines: []}));
  let labelOf = label ?? ((iso3) => [names.get(iso3) ?? iso3]);

  const sphere = {type: "Sphere"};
  const projection = d3.geoEqualEarth().rotate([-10, 0]).fitWidth(width - 4, sphere);
  const [[, y0], [, y1]] = d3.geoPath(projection).bounds(sphere);
  const height = Math.ceil(y1 - y0) + 4;
  projection.translate([projection.translate()[0] + 2, projection.translate()[1] - y0 + 2]);
  const path = d3.geoPath(projection);

  const root = document.createElement("div");
  root.className = "zmap";
  root.dataset.zoom = "1";
  const bar = document.createElement("div");
  bar.className = "zmap-bar";
  const listId = `zmap-list-${++counter}`;
  const search = Object.assign(document.createElement("input"), {type: "search", placeholder: "Find a country…", className: "zmap-search"});
  search.setAttribute("list", listId);
  search.setAttribute("aria-label", "Find a country on the map");
  const datalist = document.createElement("datalist");
  datalist.id = listId;
  const findable = [...new Set([...features.map((f) => f.properties.iso3), ...Object.keys(POINT_PLACES)].filter((iso3) => iso3 && names.has(iso3)))]
    .map((iso3) => [names.get(iso3), iso3]).sort((a, b) => a[0].localeCompare(b[0], "en"));
  for (const [name] of findable) datalist.append(Object.assign(document.createElement("option"), {value: name}));
  const buttons = document.createElement("div");
  buttons.className = "zmap-buttons";
  const button = (text, title) => {
    const b = Object.assign(document.createElement("button"), {type: "button", textContent: text, title, className: "zmap-btn"});
    b.setAttribute("aria-label", title);
    buttons.append(b);
    return b;
  };
  const zoomInButton = button("+", "Zoom in");
  const zoomOutButton = button("−", "Zoom out");
  const resetButton = button("⟲", "Reset the view");
  const hint = document.createElement("span");
  hint.className = "zmap-hint";
  hint.textContent = "Hold Ctrl or ⌘ and scroll to zoom, or use the buttons; drag to move.";
  bar.append(search, datalist, buttons, hint);

  const frame = document.createElement("div");
  frame.className = "zmap-frame";
  const svg = d3.create("svg")
    .attr("viewBox", [0, 0, width, height]).attr("width", width).attr("height", height)
    .attr("role", "img").attr("tabindex", 0)
    .attr("aria-label", ariaLabel ?? "Zoomable world map. Use Find a country, the zoom buttons, or + and − with the arrow keys.");
  const tooltip = document.createElement("div");
  tooltip.className = "zmap-tip";
  tooltip.hidden = true;
  frame.append(svg.node(), tooltip);
  root.append(bar, frame);

  const layer = svg.append("g");
  layer.append("path").datum(sphere).attr("d", path).attr("fill", "#f8fbfd").attr("stroke", "#c9d3dc").attr("vector-effect", "non-scaling-stroke");
  const shapes = layer.append("g").attr("class", "zmap-countries").selectAll("path").data(features).join("path")
    .attr("d", path)
    .attr("stroke", "white").attr("stroke-width", 0.4).attr("vector-effect", "non-scaling-stroke");

  // Small countries: a dot at the largest island, and point places.
  const unit = (width / 1000) ** 2;
  const main = new Map();
  for (const f of features) {
    const iso3 = f.properties.iso3;
    if (!iso3) continue;
    const part = mainPart(f);
    const known = main.get(iso3);
    if (!known || d3.geoArea(part) > d3.geoArea(known.part)) main.set(iso3, {part, feature: f});
  }
  const small = [];
  for (const [iso3, {part, feature: f}] of main) {
    const area = path.area(f);
    if (area < SMALL_AREA * unit) small.push({iso3, feature: f, xy: projection(d3.geoCentroid(part)), area});
  }
  for (const [iso3, coordinates] of Object.entries(POINT_PLACES)) {
    if (!main.has(iso3)) small.push({iso3, feature: null, xy: projection(coordinates), area: 0});
  }
  const outlineLayer = layer.append("g").attr("class", "zmap-outline").attr("pointer-events", "none");
  const dots = layer.append("g").attr("class", "zmap-dots").selectAll("g").data(small.filter((d) => d.xy)).join("g")
    .attr("transform", (d) => `translate(${d.xy[0]},${d.xy[1]})`);
  dots.append("circle").attr("class", "zmap-hit").attr("r", HIT_R).attr("fill", "transparent");
  dots.append("circle").attr("class", "zmap-dot").attr("r", DOT_R)
    .attr("stroke", "#4d5966").attr("stroke-width", 0.7).attr("vector-effect", "non-scaling-stroke");
  const labelLayer = svg.append("g").attr("class", "zmap-labels").attr("pointer-events", "none");

  function paint() {
    shapes.attr("fill", (f) => fillOf(f.properties.iso3, f) ?? NO_DATA);
    dots.select(".zmap-dot").attr("fill", (d) => fillOf(d.iso3, d.feature) ?? NO_DATA);
  }
  paint();

  let transform = d3.zoomIdentity;
  let hovered = null;
  let pinned = null;
  let current = selected;

  function outline() {
    outlineLayer.selectAll("*").remove();
    for (const [iso3, stroke, widthPx] of [[current, "#111", 1.8], [hovered ?? pinned, "#1f2933", 1.2]]) {
      if (!iso3) continue;
      for (const f of features.filter((x) => x.properties.iso3 === iso3)) {
        outlineLayer.append("path").attr("d", path(f)).attr("fill", "none").attr("stroke", stroke)
          .attr("stroke-width", widthPx).attr("vector-effect", "non-scaling-stroke");
      }
      const dot = small.find((d) => d.iso3 === iso3 && d.xy);
      if (dot) {
        outlineLayer.append("circle").attr("cx", dot.xy[0]).attr("cy", dot.xy[1]).attr("r", (DOT_R + 2.5) / transform.k)
          .attr("fill", "none").attr("stroke", stroke).attr("stroke-width", widthPx).attr("vector-effect", "non-scaling-stroke");
      }
    }
  }

  function scaleMarks(k) {
    dots.select(".zmap-dot").attr("r", DOT_R / k);
    dots.select(".zmap-hit").attr("r", HIT_R / k);
    // A dot gives way once its country is big enough to see and point at.
    dots.attr("display", (d) => (d.feature && d.area * k * k > 80 * unit + 60 ? "none" : null));
    outlineLayer.selectAll("circle").attr("r", (DOT_R + 2.5) / k);
    root.dataset.zoom = String(Math.round(k * 100) / 100);
  }

  function placeLabels() {
    labelLayer.selectAll("*").remove();
    const k = transform.k;
    if (k < 1.9) return;
    const candidates = [];
    for (const [iso3, {part}] of main) {
      const [[a, b], [c, d]] = path.bounds(part);
      const [x, y] = transform.apply(path.centroid(part));
      candidates.push({iso3, x, y, w: (c - a) * k, h: (d - b) * k, dot: false});
    }
    for (const d of small) {
      if (!d.xy || (d.feature && d.area * k * k > 80 * unit + 60)) continue;
      const [x, y] = transform.apply(d.xy);
      candidates.push({iso3: d.iso3, x, y, w: 0, h: 0, dot: true});
    }
    candidates.sort((p, q) => q.w * q.h - p.w * p.h);
    const placed = [];
    const overlaps = (box) => placed.some((o) => box.x0 < o.x1 + 2 && box.x1 > o.x0 - 2 && box.y0 < o.y1 + 1 && box.y1 > o.y0 - 1);
    for (const c of candidates) {
      if (c.x < 0 || c.x > width || c.y < 0 || c.y > height) continue;
      const lines = (labelOf(c.iso3) ?? []).filter(Boolean);
      if (!lines.length) continue;
      const w = Math.max(...lines.map((t, i) => textWidth(t, i ? 600 : 400))) + 2;
      const h = lines.length * (LABEL_FONT + 2);
      let box;
      if (c.dot) {
        if (k < 3) continue;
        const left = c.x + DOT_R + 3;
        box = {x0: left, x1: left + w, y0: c.y - h / 2, y1: c.y + h / 2, anchor: "start", tx: left};
      } else {
        if (c.w < w * 0.9 || c.h < h * 1.1) continue;
        box = {x0: c.x - w / 2, x1: c.x + w / 2, y0: c.y - h / 2, y1: c.y + h / 2, anchor: "middle", tx: c.x};
      }
      if (box.x1 > width || box.x0 < 0 || box.y0 < 0 || box.y1 > height || overlaps(box)) continue;
      placed.push(box);
      const text = labelLayer.append("text").attr("class", "zmap-label").attr("text-anchor", box.anchor)
        .attr("x", box.tx).attr("y", box.y0 + LABEL_FONT - 1);
      lines.forEach((line, i) => text.append("tspan").attr("x", box.tx).attr("dy", i ? LABEL_FONT + 2 : 0)
        .attr("font-weight", i ? 600 : 400).text(line));
    }
  }

  let hintTimer;
  function flashHint() {
    root.classList.add("zmap-hint-on");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => root.classList.remove("zmap-hint-on"), 1600);
  }

  const zoom = d3.zoom()
    .scaleExtent([1, MAX_ZOOM])
    .translateExtent([[0, 0], [width, height]])
    .filter((event) => {
      if (event.type === "wheel") {
        if (event.ctrlKey || event.metaKey) return true;
        flashHint();
        return false;
      }
      // One finger scrolls the page (touch-action in style.css); two pan and pinch.
      if (event.type.startsWith("touch")) return event.touches.length >= 2;
      return !event.button && !event.ctrlKey;
    })
    .on("start", () => {
      labelLayer.attr("display", "none");
      hideTip();
    })
    .on("zoom", (event) => {
      transform = event.transform;
      layer.attr("transform", transform);
      scaleMarks(transform.k);
    })
    .on("end", () => {
      labelLayer.attr("display", null);
      placeLabels();
      if (pinned) pinTip(pinned);
    });
  svg.call(zoom).on("dblclick.zoom", null);
  const duration = () => (reducedMotion() ? 0 : 350);
  const zoomBy = (factor) => svg.transition().duration(duration()).call(zoom.scaleBy, factor);
  zoomInButton.addEventListener("click", () => zoomBy(2));
  zoomOutButton.addEventListener("click", () => zoomBy(0.5));
  resetButton.addEventListener("click", () => {
    pinned = null;
    search.value = "";
    outline();
    svg.transition().duration(duration()).call(zoom.transform, d3.zoomIdentity);
  });
  svg.on("keydown", (event) => {
    const step = 80 / transform.k;
    const keys = {
      "+": () => zoomBy(1.6), "=": () => zoomBy(1.6), "-": () => zoomBy(1 / 1.6), "_": () => zoomBy(1 / 1.6),
      "0": () => resetButton.click(),
      ArrowLeft: () => zoom.translateBy(svg, step, 0), ArrowRight: () => zoom.translateBy(svg, -step, 0),
      ArrowUp: () => zoom.translateBy(svg, 0, step), ArrowDown: () => zoom.translateBy(svg, 0, -step)
    };
    if (keys[event.key]) {
      event.preventDefault();
      keys[event.key]();
    }
  });

  function fillTip(iso3, f) {
    const content = tipOf(iso3, f);
    tooltip.replaceChildren();
    if (!content) return false;
    const title = document.createElement("strong");
    title.textContent = content.title;
    tooltip.append(title);
    for (const line of content.lines ?? []) {
      const div = document.createElement("div");
      div.textContent = line;
      tooltip.append(div);
    }
    return true;
  }
  function placeTip(x, y) {
    tooltip.hidden = false;
    const fw = frame.clientWidth;
    const tw = tooltip.offsetWidth;
    const th = tooltip.offsetHeight;
    let left = x + 14;
    if (left + tw > fw - 4) left = Math.max(4, x - tw - 14);
    let top = y - th - 10;
    if (top < 4) top = y + 16;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }
  function hideTip() {
    tooltip.hidden = true;
  }
  // Screen position of a country's label point, relative to the frame.
  function screenPoint(iso3) {
    const entry = main.get(iso3);
    const dot = small.find((d) => d.iso3 === iso3 && d.xy);
    const xy = dot ? dot.xy : entry ? path.centroid(entry.part) : null;
    if (!xy) return null;
    const [x, y] = transform.apply(xy);
    const scale = svg.node().getBoundingClientRect().width / width || 1;
    return [x * scale, y * scale];
  }
  function pinTip(iso3) {
    const point = screenPoint(iso3);
    if (point && fillTip(iso3, main.get(iso3)?.feature ?? null)) placeTip(...point);
  }

  const target = (event) => {
    const datum = d3.select(event.target).datum();
    if (!datum) return null;
    if (datum.iso3 !== undefined) return {iso3: datum.iso3, feature: datum.feature};
    if (datum.properties) return {iso3: datum.properties.iso3, feature: datum};
    return null;
  };
  svg.on("pointermove", (event) => {
    const hit = target(event);
    if (!hit || (!hit.iso3 && !hit.feature)) {
      if (hovered) {
        hovered = null;
        outline();
      }
      if (!pinned) hideTip();
      return;
    }
    if (hit.iso3 !== hovered) {
      hovered = hit.iso3;
      outline();
    }
    if (fillTip(hit.iso3, hit.feature)) {
      const [x, y] = d3.pointer(event, frame);
      placeTip(x, y);
    } else {
      hideTip();
    }
  });
  svg.on("pointerleave", () => {
    hovered = null;
    outline();
    if (pinned) pinTip(pinned);
    else hideTip();
  });
  svg.on("click", (event) => {
    const hit = target(event);
    if (!hit?.iso3) return;
    current = hit.iso3;
    // A map that selects nothing for the page pins the tooltip instead, so a
    // tap on a touch screen (which has no hover) shows the country's figures;
    // a second tap unpins it.
    if (!onSelect) {
      pinned = pinned === hit.iso3 ? null : hit.iso3;
      if (pinned) pinTip(pinned);
      else hideTip();
    }
    outline();
    onSelect?.(hit.iso3);
  });
  if (onSelect) svg.style("cursor", "pointer");

  function zoomTo(iso3) {
    const entry = main.get(iso3);
    const dot = small.find((d) => d.iso3 === iso3 && d.xy);
    let box;
    if (entry) box = path.bounds(entry.part);
    else if (dot) box = [[dot.xy[0] - 1, dot.xy[1] - 1], [dot.xy[0] + 1, dot.xy[1] + 1]];
    else return false;
    const [[a, b], [c, d]] = box;
    const k = Math.max(1, Math.min(MAX_ZOOM / 2, 0.35 / Math.max((c - a) / width, (d - b) / height)));
    const next = d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-(a + c) / 2, -(b + d) / 2);
    pinned = iso3;
    outline();
    svg.transition().duration(duration()).call(zoom.transform, next);
    if (!duration()) pinTip(iso3);
    return true;
  }
  // Names match without accents, punctuation or case, and "Saint" matches the
  // World Bank's "St." (St. Lucia, St. Kitts and Nevis).
  const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\bsaint\b/g, "st")
    .replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const plainNames = findable.map(([name, iso3]) => [plain(name), iso3]);
  search.addEventListener("change", () => {
    const query = plain(search.value);
    if (!query) return;
    const match = plainNames.find(([name]) => name === query) ?? plainNames.find(([name]) => name.startsWith(query))
      ?? plainNames.find(([name]) => name.includes(query));
    if (match) zoomTo(match[1]);
  });
  outline();

  root.update = ({fill: nextFill, label: nextLabel, tip: nextTip} = {}) => {
    if (nextFill) fillOf = nextFill;
    if (nextLabel) labelOf = nextLabel;
    if (nextTip) tipOf = nextTip;
    paint();
    placeLabels();
    if (pinned) pinTip(pinned);
  };
  root.zoomTo = zoomTo;
  return root;
}

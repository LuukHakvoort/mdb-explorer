// An Our-World-in-Data-style frame around a chart: title and subtitle, tabs
// (Chart | Map | Table), downloads (CSV of the data shown, SVG and PNG of the
// chart), a copy-link button, and a footnote with sources and caveats.

import {csvFormat} from "../../_npm/d3@7.9.2/172963d6.js";
import {citePanel} from "./cite.cafd6c10.js";

let counter = 0;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = el("a", {href: url, download: filename});
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadCsv(rows, filename) {
  download(new Blob([csvFormat(rows)], {type: "text/csv;charset=utf-8"}), filename.endsWith(".csv") ? filename : `${filename}.csv`);
}

function serializeSvg(svg) {
  const clone = svg.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const box = svg.getBoundingClientRect();
  if (!clone.getAttribute("width")) clone.setAttribute("width", Math.round(box.width));
  if (!clone.getAttribute("height")) clone.setAttribute("height", Math.round(box.height));
  // Plot uses currentColor; resolve it so the file renders the same elsewhere.
  clone.style.color = getComputedStyle(svg).color;
  clone.style.background = "white";
  clone.style.fontFamily = getComputedStyle(svg).fontFamily;
  return new XMLSerializer().serializeToString(clone);
}

function chartSvg(panel) {
  // The largest SVG in the panel is the chart (legends are smaller).
  const svgs = [...panel.querySelectorAll("svg")];
  return svgs.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] ?? null;
}

function downloadSvg(svg, filename) {
  download(new Blob([serializeSvg(svg)], {type: "image/svg+xml"}), `${filename}.svg`);
}

function downloadPng(svg, filename, scale = 2) {
  const text = serializeSvg(svg);
  const width = Number(svg.getAttribute("width")) || svg.clientWidth;
  const height = Number(svg.getAttribute("height")) || svg.clientHeight;
  const img = new Image();
  img.onload = () => {
    const canvas = el("canvas", {width: width * scale, height: height * scale});
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => blob && download(blob, `${filename}.png`), "image/png");
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
}

function downloadCanvas(canvas, filename) {
  canvas.toBlob((blob) => blob && download(blob, `${filename}.png`), "image/png");
}

// Observable Plot labels each mark's <g> with aria-label ("line", "tip", …),
// which ARIA does not allow on a <g> without a role and which tells a screen
// reader nothing. Each chart is exposed instead as one image named after the
// chart; the Table tab holds the same data as text. Charts re-render on resize
// and tips on every pointer move, hence an observer rather than a one-off pass.
function tidyCharts(container, name) {
  for (const g of container.querySelectorAll("svg g[aria-label]")) g.removeAttribute("aria-label");
  for (const svg of container.querySelectorAll('svg[class^="plot-"]:not([role])')) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", name);
  }
}

/**
 * grapher({title, subtitle, tabs: [{id, label, render}], rows, filename, source, notes})
 *
 * tabs[].render() returns a Node; it runs when the tab is first shown.
 * rows is the data behind the chart (an array, or a function returning one),
 * offered as CSV. source and notes are strings or Nodes for the footnote.
 */
export function grapher({title, subtitle, tabs, rows, filename = "mdb-explorer", source, notes = [], level = 2, initial}) {
  const id = `grapher-${++counter}`;
  const heading = el(`h${level}`, {id: `${id}-title`}, title);
  const root = el("section", {class: "grapher", "aria-labelledby": `${id}-title`});
  const head = el("div", {class: "grapher-head"}, heading, subtitle ? el("p", {class: "subtitle"}, subtitle) : null);
  const tablist = el("div", {class: "grapher-tabs", role: "tablist", "aria-label": `${title}: views`});
  const tools = el("div", {class: "grapher-tools"});
  const bar = el("div", {class: "grapher-bar"}, tablist, tools);
  const body = el("div", {class: "grapher-body"});
  const chartName = `${heading.textContent} (chart${tabs.some((t) => t.id === "table") ? "; the Table tab has the same data" : ""})`;
  new MutationObserver(() => tidyCharts(body, chartName)).observe(body, {childList: true, subtree: true});
  const panels = new Map();
  const buttons = [];
  let active = null;

  function show(tab, focus = false) {
    active = tab;
    for (const b of buttons) {
      const selected = b.dataset.tab === tab.id;
      b.setAttribute("aria-selected", selected ? "true" : "false");
      b.tabIndex = selected ? 0 : -1;
      if (selected && focus) b.focus();
    }
    for (const [tid, panel] of panels) panel.hidden = tid !== tab.id;
    let panel = panels.get(tab.id);
    if (!panel) {
      panel = el("div", {class: "grapher-panel", role: "tabpanel", id: `${id}-${tab.id}`, "aria-labelledby": `${id}-tab-${tab.id}`, tabindex: 0});
      try {
        panel.append(tab.render());
      } catch (error) {
        panel.append(el("p", {class: "note-inline"}, `This view could not be drawn: ${error.message}`));
        console.error(error);
      }
      panels.set(tab.id, panel);
      body.append(panel);
    }
    svgButton.hidden = pngButton.hidden = tab.id === "table";
  }

  tabs.forEach((tab, i) => {
    const button = el("button", {
      type: "button",
      role: "tab",
      id: `${id}-tab-${tab.id}`,
      "aria-controls": `${id}-${tab.id}`,
      "data-tab": tab.id,
      onclick: () => show(tab),
      onkeydown: (event) => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        show(tabs[(i + step + tabs.length) % tabs.length], true);
      }
    }, tab.label);
    buttons.push(button);
    tablist.append(button);
  });
  if (tabs.length < 2) tablist.style.visibility = "hidden";

  const safeName = filename.replace(/[^\w.-]+/g, "-");
  const csvButton = el("button", {type: "button", onclick: () => downloadCsv(typeof rows === "function" ? rows() : rows ?? [], safeName)}, "⤓ CSV");
  const svgButton = el("button", {type: "button", onclick: () => {
    const panel = panels.get(active.id);
    const canvas = panel.querySelector("canvas");
    const svg = chartSvg(panel);
    if (svg) downloadSvg(svg, safeName);
    else if (canvas) downloadCanvas(canvas, safeName);
  }}, "⤓ SVG");
  const pngButton = el("button", {type: "button", onclick: () => {
    const panel = panels.get(active.id);
    const svg = chartSvg(panel);
    const canvas = panel.querySelector("canvas");
    if (svg) downloadPng(svg, safeName);
    else if (canvas) downloadCanvas(canvas, safeName);
  }}, "⤓ PNG");
  const linkButton = el("button", {type: "button", title: "Copy a link to this view", onclick: async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      linkButton.textContent = "✓ Link copied";
    } catch {
      linkButton.textContent = "Copy from the address bar";
    }
    setTimeout(() => (linkButton.textContent = "🔗 Link"), 2000);
  }}, "🔗 Link");
  const citeBox = el("div", {class: "grapher-cite", id: `${id}-cite`, hidden: true});
  const citeButton = el("button", {type: "button", "aria-expanded": "false", "aria-controls": `${id}-cite`, title: "How to cite this chart"}, "❝ Cite");
  citeButton.addEventListener("click", async () => {
    const open = citeBox.hidden;
    citeBox.hidden = !open;
    citeButton.setAttribute("aria-expanded", String(open));
    // Rebuilt on every opening, so that the address carries the current settings.
    if (open) citeBox.replaceChildren(await citePanel({chartTitle: heading.textContent}));
  });
  if (rows !== undefined) tools.append(csvButton);
  tools.append(svgButton, pngButton, linkButton, citeButton);

  const foot = el("div", {class: "grapher-foot"});
  if (source) foot.append(el("p", {}, el("strong", {}, "Source: "), source));
  for (const note of [].concat(notes).filter(Boolean)) foot.append(el("p", {}, note));

  root.append(head, bar, body, citeBox, foot);
  show(tabs.find((t) => t.id === initial) ?? tabs[0]);
  return root;
}

/** An accessible HTML table; columns: [{key, label, format, num}]. */
export function dataTable(rows, columns, {caption, limit = 500} = {}) {
  const table = el("table", {class: "data"});
  if (caption) table.append(el("caption", {}, caption));
  table.append(el("thead", {}, el("tr", {}, columns.map((c) => el("th", {scope: "col", class: c.num ? "num" : null}, c.label)))));
  const tbody = el("tbody");
  for (const row of rows.slice(0, limit)) {
    tbody.append(el("tr", {}, columns.map((c, i) => {
      const raw = typeof c.key === "function" ? c.key(row) : row[c.key];
      const value = c.format ? c.format(raw, row) : raw ?? "–";
      const cell = el(i === 0 && c.header !== false ? "th" : "td", {scope: i === 0 && c.header !== false ? "row" : null, class: c.num ? "num" : null});
      cell.append(value instanceof Node ? value : document.createTextNode(String(value)));
      return cell;
    })));
  }
  table.append(tbody);
  const wrap = el("div", {style: "overflow-x:auto"}, table);
  if (rows.length > limit) wrap.append(el("p", {class: "note-inline"}, `Showing the first ${limit} of ${rows.length} rows; download the CSV for all of them.`));
  return wrap;
}

export {el};

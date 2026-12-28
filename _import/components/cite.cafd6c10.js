// "Cite" panels: how to cite the thesis, the data set and one chart, with
// copy buttons and .bib / .ris files for reference managers.

import {getMeta} from "./data.021bc1cf.js";
import {citation} from "./site.6e33f6a8.js";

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

function saveText(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const a = el("a", {href: url, download: filename});
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function copyButton(text, label = "Copy") {
  const button = el("button", {type: "button", class: "cite-copy"}, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "✓ Copied";
    } catch {
      button.textContent = "Select and copy the text";
    }
    setTimeout(() => (button.textContent = label), 2000);
  });
  return button;
}

function reference(label, ref) {
  const body = el("span", {class: "cite-ref"});
  body.innerHTML = ref.html.replace(/(https?:\/\/\S+)$/, (u) => `<a href="${u}">${u}</a>`);
  return el("div", {class: "cite-item"}, el("div", {class: "cite-label"}, label), el("p", {}, body, " ", copyButton(ref.text)));
}

/**
 * A panel with every way to cite the work. With chartTitle, the first entry
 * cites that chart at the current address (including the chosen settings).
 */
export async function citePanel({chartTitle, heading = "Cite this work", lead = "data"} = {}) {
  const meta = await getMeta();
  const c = citation(meta, {chartTitle, url: location.href});
  const root = el("div", {class: "cite-panel", role: "region", "aria-label": heading});
  const parts = [
    el("p", {class: "cite-intext"}, el("strong", {}, "In the text: "), c.inText, " or ", c.parenthetical, el("span", {class: "note-inline"}, " (APA 7th edition)")),
    chartTitle ? reference("This chart, with the settings you chose", c.chart) : null,
    ...(lead === "thesis"
      ? [reference("The thesis", c.thesis), reference("The data set", c.data)]
      : [reference("The data set", c.data), reference("The thesis", c.thesis)]),
    el("details", {}, el("summary", {}, "BibTeX"), el("pre", {class: "cite-bibtex"}, c.bibtex), copyButton(c.bibtex, "Copy BibTeX")),
    el("p", {class: "cite-files"},
      el("button", {type: "button", onclick: () => saveText(`${c.bibtex}\n`, "hakvoort-2026.bib", "application/x-bibtex")}, "⤓ BibTeX file (.bib)"),
      " ",
      el("button", {type: "button", onclick: () => saveText(c.ris, "hakvoort-2026.ris", "application/x-research-info-systems")}, "⤓ RIS file (Zotero, EndNote, Mendeley)")
    )
  ];
  root.append(...parts.filter(Boolean));
  return root;
}

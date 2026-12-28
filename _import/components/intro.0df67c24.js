// The home page's introduction: four short panels a visitor scrolls through
// before the front page.
//
//   1. The question: last year's approvals, counted up.
//   2. "These are banks like ...": the section holds while a wheel of the
//      institutions' logos turns with the scroll, and the sentence names the
//      one in front.
//   3. "These institutions may seem distant and unclear": the two words come
//      closer and sharpen as the visitor scrolls.
//   4. What the website is for, filling in word by word, and the ways in.
//
// The motion follows the scroll (no scroll-jacking): each pinned section gets
// its progress as --p (0 to 1) and --enter, and the wheel and words are set
// from it. Everything is ordinary text in reading order. With reduced motion
// the panels stand still and read as plain text; a skip link and the menu lead
// past them.

import {reducedMotion} from "./motion.78761e94.js";

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === "style") node.style.cssText = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

const listOf = (xs) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** `text` as one span per word (spaces kept as text, so it reads normally). */
function wordSpans(text, className = "w") {
  const parts = [];
  text.split(/(\s+)/).forEach((part, i) => {
    if (!part) return;
    parts.push(/\s/.test(part) ? document.createTextNode(part) : el("span", {class: className, style: `--i: ${Math.floor(i / 2)}`}, part));
  });
  return parts;
}

// Arms folded into their group's tile on the wheel, by group code.
const FOLDED = {WB: ["IBRD", "IDA", "IFC"], IDB: ["IDB", "IDB Invest"]};

/**
 * The institutions on the wheel: the development banks only (the sentence says
 * "banks like"), so the other multilateral lenders stay off it, and a group's
 * arms share one tile: IBRD, IDA and IFC as the World Bank Group, the IDB and
 * IDB Invest as the IDB Group.
 */
function institutions(banks) {
  const list = [];
  const mdbs = banks.filter((b) => (b.group ?? "MDB") === "MDB");
  const has = (code) => mdbs.some((b) => b.bank === code);
  for (const b of mdbs) {
    if (b.bank === "IBRD") {
      const arms = FOLDED.WB.filter(has);
      const group = arms.includes("IFC");
      list.push({code: "WB", name: group ? "World Bank Group" : "World Bank", note: listOf(arms), sentence: group ? "the World Bank Group" : "the World Bank", color: b.color});
      continue;
    }
    if (FOLDED.WB.includes(b.bank)) continue;
    if (b.bank === "IDB Invest" && has("IDB")) continue;
    if (b.bank === "IDB" && has("IDB Invest")) {
      list.push({code: "IDB", name: "IDB Group", note: listOf(FOLDED.IDB), sentence: "the Inter-American Development Bank", color: b.color});
      continue;
    }
    const sentence = b.bank === "CAF" ? "CAF, the Development Bank of Latin America and the Caribbean" : `the ${b.name}`;
    list.push({code: b.bank, name: b.name, note: b.bank, sentence, color: b.color});
  }
  return list;
}

/** White or dark ink on a tile of colour `hex`, whichever contrasts more. */
function inkOn(hex) {
  const c = hex.replace("#", "");
  const lin = (i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  const dark = 0.0185; // the luminance of #0b1f33
  return (1.05) / (L + 0.05) >= (L + 0.05) / (dark + 0.05) ? "#ffffff" : "#0b1f33";
}

/** Last year's approvals as the opening figure: "$313 billion". */
function figureText(usd) {
  const bn = usd / 1e9;
  return bn >= 1000 ? `$${(bn / 1000).toFixed(1)} trillion` : `$${Math.round(bn)} billion`;
}

/**
 * meta: meta.json (its last_year gives the figure); banks: banks.json;
 * logos: logo URLs by institution code (logos.js; a code without one gets a
 * coloured tile with the code); omit: institution codes left off the wheel, those
 * whose logo is not cleared (meta.build.logos_withheld); pdfUrl: the thesis PDF;
 * startHref: the front page below the introduction.
 */
export function intro({meta, banks, logos = {}, omit = [], pdfUrl, startHref = "#start", siteName, invalidation}) {
  const last = meta.last_year;
  const figure = figureText(last.usd_nominal);
  // An institution whose logo is not cleared is left off the wheel altogether
  // (in both editions), rather than shown as a code tile.
  const all = institutions(banks);
  const items = all.filter((item) => !omit.includes(item.code));
  const others = banks.filter((b) => (b.group ?? "MDB") !== "MDB");
  const still = reducedMotion();

  // 1. The question: one sentence, set on four lines.
  const value = el("span", {class: "intro-figure-value", "aria-hidden": "true"}, figure);
  const question = el("section", {class: "intro-panel intro-question"},
    el("p", {class: "intro-brand"}, siteName),
    el("div", {class: "intro-orbits", "aria-hidden": "true"}, orbits()),
    el("div", {class: "intro-question-text"},
      el("p", {class: "intro-ask"},
        el("span", {class: "intro-line"}, ...wordSpans("Are you aware that last year,")), " ",
        el("span", {class: "intro-line"}, ...wordSpans("multilateral development banks approved")), " ",
        el("span", {class: "intro-figure"}, el("span", {class: "sr-only"}, figure), value), " ",
        el("span", {class: "intro-line intro-line-after"}, ...wordSpans("in lending?"))
      ),
      el("p", {class: "intro-note"},
        `What the ${banks.length - others.length} multilateral development banks on this site approved in ${last.year}, in current US dollars: ${last.n_operations.toLocaleString("en-US")} operations, and approvals that some banks give only as totals in their annual reports. Lending here covers all their approvals: loans, but also grants, trade finance, equity and guarantees. There are more such banks: Ray (2021) counts 28.`)
    ),
    el("p", {class: "intro-cue", "aria-hidden": "true"}, "Scroll")
  );

  // 2. The banks, on a wheel.
  const nameText = el("span", {class: "intro-bank-name-text"}, items[0].sentence);
  // Each logo sits on a white card; the name beside it is the item's text, so
  // the logo itself is decorative.
  const tile = (item) => logos[item.code]
    ? el("span", {class: "wheel-tile wheel-tile-logo", "aria-hidden": "true", style: `--tile: ${item.color}`},
      el("img", {src: logos[item.code], alt: "", decoding: "async", draggable: "false"}))
    : el("span", {class: "wheel-tile", "aria-hidden": "true", style: `--tile: ${item.color}; --tile-ink: ${inkOn(item.color)}`}, item.code);
  const wheelItems = items.map((item) => el("li", {class: "wheel-item", "data-code": item.code},
    tile(item),
    el("span", {class: "wheel-name"}, item.name, el("span", {class: "wheel-note"}, ` (${item.note})`))
  ));
  const wheel = el("div", {class: "wheel"}, el("ul", {class: "wheel-list", "aria-label": "The institutions on this site"}, ...wheelItems));
  const banksPanel = el("section", {class: "intro-pin intro-banks"},
    el("div", {class: "intro-sticky"},
      el("div", {class: "intro-banks-grid"},
        el("div", {class: "intro-banks-text"},
          el("p", {class: "intro-line", "aria-hidden": "true"}, "These are banks like"),
          el("p", {class: "intro-bank-name", "aria-hidden": "true"}, nameText),
          el("p", {class: "sr-only"}, "These are banks like the World Bank."),
          el("p", {class: "intro-small"}, `The ${banks.filter((b) => (b.group ?? "MDB") === "MDB").length} development banks on this site belong to ${all.length} institutions, from the World Bank to the Council of Europe Development Bank.${others.length ? ` The site also covers ${others.length === 1 ? "one other multilateral lender" : `${["no", "one", "two", "three", "four", "five", "six"][others.length] ?? others.length} other multilateral lenders`}: ${listOf(others.map((o) => (/Fund$/.test(o.bank) ? `the ${o.bank}` : o.bank)))}.` : ""}`)
        ),
        wheel
      )
    )
  );

  // 3. Distant and unclear.
  const unclear = el("section", {class: "intro-pin intro-unclear"},
    el("div", {class: "intro-sticky"},
      el("p", {class: "intro-big"}, "These institutions may seem ", el("span", {class: "w-distant"}, "distant"), " and ", el("span", {class: "w-unclear"}, "unclear"), ".")
    )
  );

  // 4. What the website is for, and the ways in.
  const missionWords = wordSpans("This data website is meant to make their work more transparent and digestible, for researchers and the general public.", "mw");
  const mission = el("section", {class: "intro-pin intro-mission"},
    el("div", {class: "intro-sticky"},
      el("div", {class: "intro-mission-inner"},
        el("p", {class: "intro-big intro-reveal"}, ...missionWords),
        el("div", {class: "actions intro-actions"},
          el("a", {class: "button button-plain", href: startHref}, "Enter the website ", el("span", {"aria-hidden": "true"}, "↓")),
          el("a", {class: "button button-ghost", href: "./explorer/"}, "Go straight to the data ", el("span", {"aria-hidden": "true"}, "→")),
          el("a", {class: "button button-ghost", href: pdfUrl}, "Read the thesis")
        )
      )
    )
  );

  // The skip link past all this is the menu's (menu.js), the page's first Tab stop.
  const root = el("div", {class: `intro ${still ? "intro-still" : "intro-moving"}`, id: "intro"},
    question, banksPanel, unclear, mission
  );
  if (still) return root;

  // ---- Motion ------------------------------------------------------------
  // The figure counts up in whole billions (a trillion-scale figure just shows).
  if (last.usd_nominal < 1e12) countFrom(value, Math.round(last.usd_nominal / 1e9), figure, invalidation);

  const pins = [banksPanel, unclear, mission];
  // The wheel is a drum seen from the front, drawn flat: each item sits at an
  // angle around it, so it is moved up or down by sin(angle), squashed by
  // cos(angle) and faded towards the edges. The drum loops, and one scroll
  // through the section brings each institution to the front once.
  // The angle between neighbours is set by the room, not by the number of
  // institutions: neighbours sit GAP tile heights apart at the front, and only
  // the few that fit on the visible half of the drum are shown.
  const n = items.length;
  const GAP = 1.35;
  let step = (2 * Math.PI) / n;
  let front = 0;
  let radius = 0;
  const measure = () => {
    const h = wheelItems[0].offsetHeight || 76;
    radius = Math.max(h, (wheel.clientHeight || 460) / 2 - h / 2);
    step = Math.max((2 * Math.PI) / n, Math.asin(Math.min(1, (GAP * h) / radius)));
  };
  const turnWheel = (p) => {
    const at = p * (n - 1);
    const now = Math.round(at);
    wheelItems.forEach((item, i) => {
      // Places from the front, looping: in [-n/2, n/2).
      let d = (((i - at) % n) + n) % n;
      if (d >= n / 2) d -= n;
      const angle = clamp(d * step, -Math.PI, Math.PI);
      const c = Math.cos(angle);
      const depth = 0.8 + 0.2 * Math.max(0, c);
      item.style.transform = `translateY(${(radius * Math.sin(angle)).toFixed(1)}px) scale(${depth.toFixed(3)}, ${(depth * Math.max(0.02, c)).toFixed(3)})`;
      // Hidden at the back; the wheel's mask (style.css) fades the edges, so
      // the text keeps its full contrast wherever it can be read.
      item.style.opacity = c > 0.05 ? "1" : "0";
      item.style.zIndex = String(Math.round(50 + 50 * c));
      item.classList.toggle("is-front", i === now);
    });
    if (now !== front) {
      front = now;
      nameText.textContent = items[now].sentence;
      nameText.classList.remove("is-swapping");
      void nameText.offsetWidth; // restart the swap animation
      nameText.classList.add("is-swapping");
    }
  };
  const light = (p) => {
    const lit = Math.round(clamp(p * 1.3) * missionWords.filter((w) => w.nodeType === 1).length);
    let k = 0;
    for (const word of missionWords) if (word.nodeType === 1) word.classList.toggle("is-lit", k++ < lit);
    mission.classList.toggle("is-complete", p > 0.72);
  };
  const handlers = new Map([[banksPanel, turnWheel], [mission, light]]);

  let frame = 0;
  const update = () => {
    frame = 0;
    const vh = innerHeight || 1;
    const q = question.getBoundingClientRect();
    question.style.setProperty("--exit", clamp(-q.top / vh).toFixed(4));
    for (const pin of pins) {
      const r = pin.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      pin.style.setProperty("--p", p.toFixed(4));
      pin.style.setProperty("--enter", clamp(1 - r.top / vh).toFixed(4));
      handlers.get(pin)?.(p);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const resized = () => {
    measure();
    schedule();
  };
  addEventListener("scroll", schedule, {passive: true});
  addEventListener("resize", resized);
  requestAnimationFrame(() => {
    measure();
    update();
  });
  invalidation?.then(() => {
    removeEventListener("scroll", schedule);
    removeEventListener("resize", resized);
    if (frame) cancelAnimationFrame(frame);
  });
  return root;
}

/** Count `node` up to `to` billion after the opening words, ending on `final`. */
function countFrom(node, to, final, invalidation) {
  const unit = " billion";
  let frame = 0;
  const timer = setTimeout(() => {
    node.style.minWidth = `${node.getBoundingClientRect().width}px`;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1500);
      node.textContent = t === 1 ? final : `$${Math.round(to * (1 - (1 - t) ** 3))}${unit}`;
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }, 650);
  invalidation?.then(() => {
    clearTimeout(timer);
    if (frame) cancelAnimationFrame(frame);
    node.textContent = final;
  });
}

/** Slowly turning orbits behind the question: lending going round the world. */
function orbits() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "-100 -100 200 200");
  svg.setAttribute("focusable", "false");
  const rings = [[92, "orbit-a", 3], [70, "orbit-b", 2], [48, "orbit-c", 2]];
  for (const [r, cls, dots] of rings) {
    const g = document.createElementNS(ns, "g");
    g.setAttribute("class", `orbit ${cls}`);
    const ring = document.createElementNS(ns, "circle");
    ring.setAttribute("r", r);
    ring.setAttribute("class", "orbit-ring");
    g.append(ring);
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * 2 * Math.PI + r;
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", (r * Math.cos(a)).toFixed(2));
      dot.setAttribute("cy", (r * Math.sin(a)).toFixed(2));
      dot.setAttribute("r", i === 0 ? 3.2 : 2.2);
      dot.setAttribute("class", i === 0 ? "orbit-dot orbit-dot-accent" : "orbit-dot");
      g.append(dot);
    }
    svg.append(g);
  }
  return svg;
}

// The home page's menu: a three-line button in the top corner that opens a
// full-screen list of every page, so a visitor can skip the introduction and
// go straight to the data. Other pages have the sidebar instead.
//
// The button is a disclosure (aria-expanded). While the menu is open the rest
// of the page is inert and does not scroll, Tab stays inside the menu, and
// Escape or the button closes it and returns focus to the button.
//
// The skip link and the button come first in the page, so that they are the
// first two Tab stops, before the introduction.

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

/**
 * nav: the site's page groups (NAV in site.js); pdfUrl: the thesis PDF;
 * skipHref: where "Skip the introduction" leads. Returns the menu's root,
 * already added to the page; it removes itself when `invalidation` resolves.
 */
export function siteMenu({nav, pdfUrl, skipHref = "#start", invalidation}) {
  const skip = el("a", {class: "skip-intro", href: skipHref}, "Skip the introduction");
  const toggle = el("button", {type: "button", class: "menu-toggle", "aria-expanded": "false", "aria-controls": "site-menu", "aria-label": "Menu"},
    el("span", {class: "menu-toggle-lines", "aria-hidden": "true"}, el("span"), el("span"), el("span")));
  // The home page is the site's root, so every page is one relative step away.
  const href = (path) => `.${path}`;
  const panel = el("nav", {id: "site-menu", class: "menu-panel", "aria-label": "Site menu", hidden: true},
    el("div", {class: "menu-inner"},
      el("ul", {class: "menu-lead"},
        el("li", {}, el("a", {href: skipHref, "data-close": ""}, "Skip the introduction ", el("span", {"aria-hidden": "true"}, "↓"))),
        el("li", {}, el("a", {href: href("/explorer/")}, "Go straight to the data ", el("span", {"aria-hidden": "true"}, "→"))),
        el("li", {}, el("a", {href: pdfUrl}, "Read the thesis (PDF)"))
      ),
      el("div", {class: "menu-groups"},
        ...nav.map((group) => el("div", {class: "menu-group"},
          el("h2", {class: "menu-group-title"}, group.name),
          el("ul", {}, ...group.pages.map((page) => el("li", {}, el("a", {href: href(page.path)}, page.name))))
        ))
      )
    )
  );
  const root = el("div", {class: "site-menu"}, toggle, panel);

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";
  const others = () => [...document.body.children].filter((node) => node !== root && node.tagName !== "SCRIPT");  // the skip link too
  function open() {
    if (isOpen()) return;
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    panel.hidden = false;
    document.documentElement.classList.add("menu-is-open");
    for (const node of others()) node.inert = true;
    panel.querySelector("a")?.focus();
  }
  function close({focus = true} = {}) {
    if (!isOpen()) return;
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Menu");
    panel.hidden = true;
    document.documentElement.classList.remove("menu-is-open");
    for (const node of others()) node.inert = false;
    if (focus) toggle.focus();
  }
  toggle.addEventListener("click", () => (isOpen() ? close() : open()));
  // A link inside the page closes the menu first, so the page can scroll to it.
  panel.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link && link.hasAttribute("data-close")) close({focus: false});
  });
  root.addEventListener("keydown", (event) => {
    if (!isOpen()) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    // Keep Tab inside the menu: the button, then its links.
    const stops = [toggle, ...panel.querySelectorAll("a")];
    const i = stops.indexOf(document.activeElement);
    const next = event.shiftKey ? (i <= 0 ? stops.length - 1 : i - 1) : (i === stops.length - 1 ? 0 : i + 1);
    event.preventDefault();
    stops[next].focus();
  });

  document.body.prepend(skip, root);
  invalidation?.then(() => {
    close({focus: false});
    skip.remove();
    root.remove();
  });
  return root;
}

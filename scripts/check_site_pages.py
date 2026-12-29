"""Load every page of the built site in headless Chromium and fail on errors.

  * Serves dist/ under /mdb-explorer/ the way GitHub Pages does (extensionless
    URLs resolve to .html, folders to index.html).
  * Records console errors, uncaught exceptions and failed requests per page.
  * Fails on a missing value printed as text (null, NaN or undefined).
  * Fails if the browser requests anything from a host other than the local
    server: the site promises visitors that no third party is contacted.
  * Runs content checks on some pages (CONTENT_CHECKS): numbers a page must
    show and behaviour it must have, which error checks alone would miss. On
    the home page: the introduction's figure, the logo wheel, the menu and
    skip link, the four findings' charts and the thesis downloads.
  * On every page with bank pickers, switches banks off and on (Clear, the EIB
    Global arm alone, All) and fails on cell errors, NaN or undefined text.
  * Optionally saves a full-page screenshot of each page.
  * With --public, checks the public edition instead (dist-public/, built by
    npm run build:public). In both editions the logo wheel must show only
    the banks with a logo to show: none whose logo is not cleared
    (meta.build.logos_withheld), and none without a logo file.
  * With --base-url, checks the site served at that address (the live site)
    instead of serving a local build. The numbers it must show come from the
    local data of the edition named, so pass --public for the live site.

Usage:  python scripts/check_site_pages.py [--public] [--base-url URL] [--screenshots DIR] [--only PATH ...]
Needs Playwright with Chromium (pip install playwright; playwright install chromium).
"""

from __future__ import annotations

import argparse
import functools
import hashlib
import http.server
import json
import re
import socketserver
import sys
import threading
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
DATA = ROOT / "src" / "data"  # the data the build was made from
THESIS_PDF = ROOT / "src" / "assets" / "thesis.pdf"
BASE = "/mdb-explorer/"

PAGES = [
    "", "explorer/", "explorer/?measure=disbursed", "explorer/globe", "explorer/globe?measure=disbursed&year=2015",
    "explorer/country", "explorer/country?iso3=UKR&year=2023", "explorer/country?iso3=KEN&measure=disbursed&period=all",
    "explorer/finance", "explorer/finance?iso3=IND", "explorer/disbursements", "explorer/disbursements?iso3=KEN",
    "explorer/bilateral", "explorer/bilateral?measure=disbursed&iso3=ETH", "explorer/eligibility", "explorer/sectors",
    "explorer/currencies", "explorer/eib", "explorer/shareholders", "explorer/statistics",
    "data/downloads", "data/methodology", "data/sources", "about/privacy", "about/legal",
    "about/accessibility",
]


class PagesHandler(http.server.SimpleHTTPRequestHandler):
    """GitHub Pages semantics: /base/a/b -> dist/a/b.html, /base/a/ -> dist/a/index.html."""

    def translate_path(self, path: str) -> str:
        path = urlsplit(path).path
        if not path.startswith(BASE):
            return str(DIST / "__missing__")
        rel = path[len(BASE):]
        target = DIST / rel
        if rel == "" or rel.endswith("/"):
            target = target / "index.html"
        elif not target.exists() and target.with_suffix(".html").exists():
            target = target.with_suffix(".html")
        return str(target)

    def log_message(self, *args) -> None:  # keep the output readable
        pass


class Server(socketserver.ThreadingTCPServer):
    # A page requests dozens of modules at once; the default backlog of 5
    # resets connections.
    request_queue_size = 256
    daemon_threads = True
    allow_reuse_address = True


def serve() -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(PagesHandler, directory=str(DIST))
    server = Server(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, server.server_address[1]


# ---------------------------------------------------------------------------
# Content checks: what a page must show or do, beyond loading without errors.
# Each takes the loaded page and the site's base URL and returns problems.


def check_then_and_now(page, base: str) -> list[str]:
    """Every thesis bank finds its current total (AsDB once came out as 0)."""
    table = page.locator("table", has=page.locator("th", has_text="Current data"))
    if table.count() != 1:
        return [f"then-and-now: expected one table headed 'Current data', found {table.count()}"]
    rows = table.locator("tbody tr")
    problems = []
    if rows.count() != 14:
        problems.append(f"then-and-now: {rows.count()} rows, expected the 14 thesis banks")
    for i in range(rows.count()):
        cells = [c.strip() for c in rows.nth(i).locator("th, td").all_inner_texts()]
        if cells and cells[-1].replace("\u2212", "-") == "-100.00%":
            problems.append(f"then-and-now: {cells[0]} has no current total (change {cells[-1]})")
    return problems


def check_globe(page, base: str) -> list[str]:
    """World view by default, a second click deselects, and Play keeps the globe."""
    problems: list[str] = []
    page.goto(f"{base}explorer/globe?year=2010", wait_until="networkidle")

    def says(text: str, timeout: int = 5000) -> bool:
        try:
            page.wait_for_function(
                "t => document.querySelector('.side-panel h2')?.textContent.trim() === t", arg=text, timeout=timeout
            )
            return True
        except Exception:
            return False

    if not says("All countries"):
        shown = page.locator(".side-panel h2")
        problems.append(f"globe: opens on '{shown.first.inner_text().strip() if shown.count() else '?'}', "
                        "expected 'All countries'")
    page.locator("select:has(option:text-is('India'))").select_option(label="India")
    if not says("India"):
        return problems + ["globe: picking India from the list did not show India"]
    page.wait_for_timeout(1200)  # the globe turns to India in 0.7 s
    canvas = page.locator(".globe-wrap canvas").first
    box = canvas.bounding_box()
    centre = {"x": box["width"] / 2, "y": box["height"] / 2}
    canvas.click(position=centre)
    if not says("All countries", 3000):
        problems.append("globe: clicking the selected country (India) again did not return to 'All countries'")
    canvas.click(position=centre)
    if not says("India", 3000):
        problems.append("globe: clicking India on the globe did not select it")

    original = canvas.element_handle()
    year = page.locator('input[type=range][aria-label="Year"]')
    start = int(year.input_value())
    page.get_by_role("button", name="Play").click()
    page.wait_for_timeout(4200)  # one step every 1.2 s
    pause = page.get_by_role("button", name="Pause")
    if pause.count():
        pause.click()
    moved = int(year.input_value()) - start
    if moved < 3:
        problems.append(f"globe: Play moved the year on by {moved}, expected at least 3")
    if not original.evaluate("el => el.isConnected"):
        problems.append("globe: Play rebuilt the globe (its canvas was replaced), so the view reset")

    # Switching a bank off reshades the same globe and says so in the panel.
    chip(page, "ADB").click()
    try:
        page.wait_for_function(
            "() => document.querySelector('.side-panel')?.textContent.includes('Banks shown: all development banks but ADB.')", timeout=5000
        )
    except Exception:
        problems.append("globe: switching ADB off did not show 'Banks shown: all development banks but ADB.' in the side panel")
    if not original.evaluate("el => el.isConnected"):
        problems.append("globe: switching a bank off rebuilt the globe, so the view reset")
    chip(page, "ADB").click()
    return problems


def chip(page, label: str, picker=None):
    """The bank chip with this exact label, in `picker` or the page's first picker."""
    root = picker or page.locator("fieldset.bank-picker").first
    return root.locator("label.bank-chip").filter(has_text=label).filter(
        has=page.locator(f'input[type=checkbox][value="{label}"]')
    ).first


OTHER_LENDERS = ["MIGA", "IFAD", "OPEC Fund", "Arab Fund"]


def check_finance_banks(page, base: str) -> list[str]:
    """A bank list in the URL opens the page on it, and Alt-click shows one bank alone."""
    problems: list[str] = []
    page.goto(f"{base}explorer/finance?banks=ADB,EIB-Global", wait_until="networkidle")
    page.wait_for_timeout(2500)
    picker = page.locator("fieldset.bank-picker").first
    on = picker.locator("input[type=checkbox]:checked").evaluate_all("els => els.map(e => e.value)")
    if on != ["ADB", "EIB Global"]:
        problems.append(f"finance: ?banks=ADB,EIB-Global opened with {on} on")
    if "Banks shown: ADB and EIB Global." not in page.locator("#observablehq-main").text_content():
        problems.append("finance: the chart notes do not say 'Banks shown: ADB and EIB Global.'")
    chip(page, "CAF").click(modifiers=["Alt"])
    page.wait_for_timeout(1500)
    on = picker.locator("input[type=checkbox]:checked").evaluate_all("els => els.map(e => e.value)")
    if on != ["CAF"]:
        problems.append(f"finance: Alt-click on CAF left {on} on")
    if "banks=CAF" not in page.url:
        problems.append(f"finance: after Alt-click on CAF the URL is {page.url}")
    # With no bank list in the URL the page opens on the development banks
    # only; the "Other lenders" shortcut switches to the other four.
    page.goto(f"{base}explorer/finance", wait_until="networkidle")
    page.wait_for_timeout(2500)
    picker = page.locator("fieldset.bank-picker").first
    pressed = picker.locator('.bank-picker-presets button[aria-pressed="true"]').all_text_contents()
    if not (len(pressed) == 1 and pressed[0].startswith("All MDBs")):
        problems.append(f"finance: with no bank list the pressed shortcut is {pressed}, not All MDBs")
    on = picker.locator("input[type=checkbox]:checked").evaluate_all("els => els.map(e => e.value)")
    if any(b in on for b in OTHER_LENDERS):
        problems.append(f"finance: the default view includes other lenders ({on})")
    picker.get_by_role("button", name=re.compile(r"^Other lenders")).click()
    page.wait_for_timeout(1500)
    on = picker.locator("input[type=checkbox]:checked").evaluate_all("els => els.map(e => e.value)")
    if on != OTHER_LENDERS or "banks=other" not in page.url:
        problems.append(f"finance: 'Other lenders' left {on} on, URL {page.url}")
    return problems


def grapher_named(page, title: str):
    return page.locator("section.grapher").filter(has=page.locator("h2, h3", has_text=title)).first


def check_finance_maps(page, base: str) -> list[str]:
    """The zoomable maps, the biggest-lender map in the banks' own colours and its key, and the region chart."""
    problems: list[str] = []
    page.goto(f"{base}explorer/finance", wait_until="networkidle")
    page.wait_for_timeout(3000)
    # The biggest-lender map opens on its map; zoom works and small states are dots.
    top = grapher_named(page, "biggest MDB lender")
    if not top.count():
        return ["finance: no biggest-lender chart"]
    zmap = top.locator(".zmap")
    if not zmap.count():
        return problems + ["finance: the biggest-lender chart has no zoomable map"]
    if zmap.locator(".zmap-dot").count() < 10:
        problems.append(f"finance: the biggest-lender map draws {zmap.locator('.zmap-dot').count()} small-state dots (expected 10 or more)")
    zmap.get_by_role("button", name="Zoom in").click()
    page.wait_for_timeout(900)
    if float(zmap.get_attribute("data-zoom") or 1) <= 1.5:
        problems.append(f"finance: Zoom in left the map at zoom {zmap.get_attribute('data-zoom')}")
    if not zmap.locator(".zmap-label").count():
        problems.append("finance: no country labels after zooming in")
    for query, name in (("Tuvalu", "Tuvalu"), ("Saint Lucia", "St. Lucia"), ("cote d'ivoire", "Côte d’Ivoire")):
        zmap.locator(".zmap-search").fill(query)
        zmap.locator(".zmap-search").dispatch_event("change")
        page.wait_for_timeout(1200)
        tip = zmap.locator(".zmap-tip").text_content() or ""
        if name not in tip or "Biggest lender" not in tip:
            problems.append(f"finance: finding {query!r} did not pin {name}'s tooltip ({tip[:120]!r})")
    zmap.get_by_role("button", name="Reset the view").click()
    page.wait_for_timeout(900)
    # A click (a tap on a touch screen, which has no hover) pins the country's tooltip.
    zmap.locator(".zmap-tip").evaluate("e => { e.hidden = true; }")
    zmap.locator(".zmap-countries path").nth(40).dispatch_event("click")
    page.wait_for_timeout(500)
    if not zmap.locator(".zmap-tip").is_visible():
        problems.append("finance: clicking a country on the biggest-lender map pins no tooltip")
    # Every country in its biggest lender's colour; a bank picked in the key keeps its colour, the rest fade.
    chips = top.locator(".top-chip")
    if chips.count() < 8:
        problems.append(f"finance: the key lists {chips.count()} banks (expected 8 or more)")
    paint = "els => [...new Set(els.map(e => getComputedStyle(e).fill))]"
    fills = zmap.locator(".zmap-countries path").evaluate_all(paint)
    swatches = chips.locator(".swatch").evaluate_all("els => els.map(e => getComputedStyle(e).backgroundColor)")
    missing = [s for s in swatches if s not in fills]
    if len(fills) < 8 or missing:
        problems.append(f"finance: the map uses {len(fills)} fills; key colours not on the map: {missing}")
    ida = top.locator('.top-chip[data-key="IDA"]')
    if ida.count():
        ida_colour = ida.locator(".swatch").evaluate("e => getComputedStyle(e).backgroundColor")
        ida.click()
        page.wait_for_timeout(600)
        focused = zmap.locator(".zmap-countries path").evaluate_all(paint)
        if ida_colour not in focused or len(focused) > 3 or top.locator('.top-chip[aria-pressed="true"]').count() != 1:
            problems.append(f"finance: picking out IDA left fills {focused}")
        top.locator('.top-chip[data-key="IDA"]').click()
        page.wait_for_timeout(600)
        if len(zmap.locator(".zmap-countries path").evaluate_all(paint)) != len(fills):
            problems.append("finance: clicking IDA again did not bring every bank's colour back")
    else:
        problems.append("finance: IDA is not in the biggest-lender key")
    # One year, and the small multiples.
    page.get_by_role("radio", name="In one year").check()
    page.wait_for_timeout(2000)
    top = grapher_named(page, "biggest MDB lender")
    if "in 2025" not in (top.locator("h3").text_content() or ""):
        problems.append(f"finance: 'In one year' titled the chart {top.locator('h3').text_content()!r}")
    if "top=year" not in page.url:
        problems.append(f"finance: 'In one year' is not in the URL ({page.url})")
    top.get_by_role("tab", name="By bank").click()
    page.wait_for_timeout(1200)
    panels = top.locator(".top-panel").count()
    chips_now = top.locator(".top-chip").count()
    if not panels:
        problems.append("finance: the By bank tab shows no maps")
    # The region chart: bars by region, the Amounts switch, the bank view and a table.
    region = grapher_named(page, "MDB lending by recipient region")
    if not region.count():
        return problems + ["finance: no region chart"]
    shown = region.locator(".grapher-panel:not([hidden])")
    bars = shown.locator("svg rect").count()
    if bars < 20:
        problems.append(f"finance: the region chart draws {bars} bar segments")
    labels = shown.locator("svg").first.text_content() or ""
    for name in ("Europe & Central Asia", "Sub-Saharan Africa", "Regional / multi-country", "Not split by country"):
        if name not in labels:
            problems.append(f"finance: the region chart has no bar for {name}")
    region.get_by_role("button", name="Amounts").click()
    page.wait_for_timeout(800)
    region.get_by_role("tab", name="By bank").click()
    page.wait_for_timeout(800)
    if "IDA" not in (region.locator(".grapher-panel:not([hidden]) svg").first.text_content() or ""):
        problems.append("finance: the region chart's By bank view has no IDA bar")
    region.get_by_role("tab", name="Table").click()
    page.wait_for_timeout(500)
    rows = region.locator(".grapher-panel:not([hidden]) table tbody tr").count()
    if rows < 10:
        problems.append(f"finance: the region table has {rows} rows")
    # With a country picked (and one year) the biggest-lender map is still there.
    page.goto(f"{base}explorer/finance?iso3=KEN&top=year", wait_until="networkidle")
    page.wait_for_timeout(2500)
    if not grapher_named(page, "biggest MDB lender").locator(".zmap").count():
        problems.append("finance: with a country picked the biggest-lender map is missing")
    return problems


def check_country_all_time(page, base: str) -> list[str]:
    """The country profile's All time switch: whole-period counters and table, kept in the URL."""
    problems: list[str] = []
    page.goto(f"{base}explorer/country?iso3=KEN", wait_until="networkidle")
    page.wait_for_timeout(2500)
    page.get_by_role("radio", name="All time").check()
    page.wait_for_timeout(1500)
    counters = page.locator(".counters").text_content() or ""
    if "biggest year" not in counters or "at some time in 2002–2026" not in counters:
        problems.append(f"country: All time counters read {counters[:200]!r}")
    if "period=all" not in page.url:
        problems.append(f"country: All time is not in the URL ({page.url})")
    if page.get_by_role("slider", name="Year").is_visible():
        problems.append("country: the year slider stays visible under All time")
    elig = grapher_named(page, "could borrow from")
    elig.get_by_role("tab", name="Table").click()
    page.wait_for_timeout(500)
    table = elig.locator(".grapher-panel:not([hidden]) table")
    caption = table.locator("caption").text_content() or ""
    if caption != "Eligibility, 2002–2026" or table.locator("tbody tr").count() < 5:
        problems.append(f"country: the All time eligibility table is {caption!r} with {table.locator('tbody tr').count()} rows")
    page.get_by_role("radio", name="One year").check()
    page.wait_for_timeout(1500)
    if "approved in 2025" not in (page.locator(".counters").text_content() or "") or "period=" in page.url:
        problems.append("country: back to One year, the counters or URL did not follow")
    return problems


def check_splits(page, base: str) -> list[str]:
    """The guarantee and recipient filter: it changes the totals, keeps itself in
    the URL, opens from it, and All / All gives back the unfiltered totals."""
    problems: list[str] = []

    def choice(group: int, text: str):
        radios = page.locator(".split-input form").nth(group)
        return radios.locator("label").filter(has=page.locator("input[type=radio]")).filter(
            has_text=re.compile(rf"^\s*{re.escape(text)}\s*$")).first

    def totals() -> list[str]:
        values = page.locator(".counters .counter .value").evaluate_all("els => els.map(e => e.textContent.trim())")
        return values[:2]

    page.goto(f"{base}explorer/", wait_until="networkidle")
    page.wait_for_timeout(2500)
    before = totals()
    choice(0, "Sovereign").click()
    page.wait_for_timeout(1500)
    if totals() == before:
        problems.append(f"splits: Guarantee = Sovereign left the totals at {before}")
    if "guarantee=sovereign" not in page.url:
        problems.append(f"splits: the URL does not keep the guarantee filter ({page.url})")
    choice(1, "Private").click()
    page.wait_for_timeout(1500)
    if "recipient=private" not in page.url:
        problems.append(f"splits: the URL does not keep the recipient filter ({page.url})")
    choice(0, "All").click()
    choice(1, "All").click()
    page.wait_for_timeout(1500)
    if totals() != before:
        problems.append(f"splits: All / All gave {totals()}, not the unfiltered {before}")
    if "guarantee=" in page.url or "recipient=" in page.url:
        problems.append(f"splits: All / All left the filter in the URL ({page.url})")
    page.goto(f"{base}explorer/?guarantee=non-sovereign", wait_until="networkidle")
    page.wait_for_timeout(2000)
    checked = page.locator(".split-input input[type=radio]:checked").evaluate_all(
        "els => els.map(e => e.parentElement.textContent.trim())")
    if checked != ["Non-sovereign", "All"]:
        problems.append(f"splits: ?guarantee=non-sovereign opened with {checked} checked")
    return problems


def check_thesis_downloads(page, base: str) -> list[str]:
    """Each thesis download link, and the permanent address, serve the thesis PDF (src/assets/thesis.pdf)."""
    want = hashlib.sha256(THESIS_PDF.read_bytes()).hexdigest()
    problems: list[str] = []

    def same(href: str) -> bool:
        response = page.request.get(urljoin(page.url, href))
        return response.ok and hashlib.sha256(response.body()).hexdigest() == want

    links = page.locator('a[download][href$=".pdf"]')
    if not links.count():
        return ["thesis: no download link for the thesis PDF"]
    for i in range(links.count()):
        link = links.nth(i)
        name = link.get_attribute("download") or ""
        if not name.endswith(".pdf"):
            problems.append(f"thesis: download link {i + 1} saves the file as '{name}'")
        if not same(link.get_attribute("href")):
            problems.append(f"thesis: download link {i + 1} does not serve src/assets/thesis.pdf")
    permanent = page.locator(".thesis-download .note-inline a[href$='.pdf']")
    if permanent.count() and not same(permanent.first.get_attribute("href")):
        problems.append("thesis: the permanent address does not serve src/assets/thesis.pdf")
    return problems


def check_intro(page, base: str) -> list[str]:
    """The opening figure is last year's total; the wheel shows every development
    bank with a logo to show (a file, not withheld), each with its logo loaded;
    the menu opens and closes from the keyboard; the skip link comes first."""
    problems: list[str] = []
    # A fresh load first: the first Tab of a visitor who has not clicked yet
    # (the bank-picker checks have moved the focus about).
    page.reload(wait_until="networkidle")
    page.wait_for_selector("a.skip-intro", state="attached")
    page.keyboard.press("Tab")
    first = page.evaluate("() => document.activeElement.className")
    if "skip-intro" not in first:
        problems.append(f"intro: the first Tab stop is '{first}', not the skip link")
    else:
        page.keyboard.press("Enter")
        page.wait_for_timeout(300)
        if page.evaluate("() => location.hash") != "#start":
            problems.append("intro: the skip link does not lead to #start")
    page.wait_for_selector(".wheel-tile-logo img", state="attached")
    page.wait_for_timeout(1500)
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    banks = json.loads((DATA / "banks.json").read_text(encoding="utf-8"))
    bn = meta["last_year"]["usd_nominal"] / 1e9
    want = f"${bn / 1000:.1f} trillion" if bn >= 1000 else f"${round(bn)} billion"
    got = (page.locator(".intro-figure .sr-only").text_content() or "").strip()
    if got != want:
        problems.append(f"intro: the opening figure reads '{got}', not last year's '{want}'")
    # The wheel shows the development banks only, a group's arms on one tile:
    # IBRD, IDA and IFC as the World Bank Group, IDB and IDB Invest as the IDB Group.
    mdbs = {b["bank"] for b in banks if b.get("group", "MDB") == "MDB"}
    folded = {"IDA", "IFC"} | ({"IDB Invest"} if "IDB" in mdbs else set())
    codes = {"WB" if b == "IBRD" else b for b in mdbs - folded}
    # Only those with a logo to show, in both editions: a bank whose logo is not
    # cleared, or that has no logo file, stays off the wheel.
    withheld = set(meta.get("build", {}).get("logos_withheld", []))
    with_file = set(re.findall(r"^\s+(?:\"([^\"]+)\"|(\w+)): FileAttachment", (ROOT / "src" / "components" / "logos.js").read_text(encoding="utf-8"), re.M))
    with_file = {x or y for x, y in with_file}
    want_wheel = (codes & with_file) - withheld
    on_wheel = set(page.locator(".wheel-item").evaluate_all("els => els.map((e) => e.dataset.code)"))
    if on_wheel & withheld:
        problems.append(f"intro: the wheel shows banks whose logo is withheld: {sorted(on_wheel & withheld)}")
    if on_wheel != want_wheel:
        problems.append(f"intro: the wheel shows {sorted(on_wheel)}, not {sorted(want_wheel)}")
    # Each one on the wheel shows its logo, loaded; none is a bare code tile.
    logos = page.evaluate("""() => [...document.querySelectorAll('.wheel-item')]
      .map((item) => [...item.querySelectorAll('.wheel-tile-logo img')].some((img) => img.complete && img.naturalWidth > 0))""")
    if len(logos) != len(want_wheel) or not all(logos):
        problems.append(f"intro: {sum(logos)} logos shown on the wheel, not {len(want_wheel)}")
    toggle = page.locator("button.menu-toggle")
    toggle.click()
    page.wait_for_timeout(400)
    state = page.evaluate("""() => ({
      expanded: document.querySelector('.menu-toggle').getAttribute('aria-expanded'),
      shown: !document.querySelector('#site-menu').hidden,
      focusInside: Boolean(document.activeElement.closest('#site-menu')),
      inert: [...document.body.children].filter((n) => n.inert).length,
    })""")
    if not (state["expanded"] == "true" and state["shown"] and state["focusInside"] and state["inert"]):
        problems.append(f"menu: opening it gave {state}")
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    state = page.evaluate("""() => ({
      hidden: document.querySelector('#site-menu').hidden,
      focusOnToggle: document.activeElement.classList.contains('menu-toggle'),
      inert: [...document.body.children].filter((n) => n.inert).length,
    })""")
    if not (state["hidden"] and state["focusOnToggle"] and not state["inert"]):
        problems.append(f"menu: Escape left {state}")
    return problems


def check_findings(page, base: str) -> list[str]:
    """The four main findings each have a chart and a table of its numbers."""
    problems: list[str] = []
    findings = page.locator("li.finding")
    if findings.count() != 4:
        return [f"findings: {findings.count()} findings, not 4"]
    for i in range(4):
        item = findings.nth(i)
        if not item.locator("figure.finding-fig svg").count():
            problems.append(f"findings: finding {i + 1} has no chart")
        if not item.locator(".finding-numbers tbody tr").count():
            problems.append(f"findings: finding {i + 1} has no table of numbers")
    if page.locator(".findings-legend li").count() != 3:
        problems.append("findings: the shared legend does not have its three entries")
    return problems


def check_home(page, base: str) -> list[str]:
    return check_findings(page, base) + check_thesis_downloads(page, base) + check_intro(page, base)


CONTENT_CHECKS = {
    "": check_home,
    "data/downloads": check_thesis_downloads,
    "explorer/": lambda page, base: check_then_and_now(page, base) + check_splits(page, base),
    "explorer/globe": check_globe,
    "explorer/finance": lambda page, base: check_finance_banks(page, base) + check_finance_maps(page, base),
    "explorer/country": check_country_all_time,
}


def check_bank_pickers(page, known_errors: set[str]) -> list[str]:
    """Clear, one EIB arm alone and All on every picker: no new cell errors, NaN or undefined."""
    problems: list[str] = []
    pickers = page.locator("fieldset.bank-picker")

    def look(step: str) -> None:
        page.wait_for_timeout(1500)
        for text in page.locator(".observablehq--error").all_inner_texts():
            if text.strip() not in known_errors:
                problems.append(f"banks {step}: cell error: {text.strip()[:300]}")
        main = page.locator("#observablehq-main").text_content() or ""
        for word in ("NaN", "undefined"):
            if f" {word}" in main or f"{word} " in main or f">{word}<" in main:
                problems.append(f"banks {step}: the page shows '{word}'")

    for i in range(pickers.count()):
        picker = pickers.nth(i)
        name = (picker.locator("legend").text_content() or "").split("(")[0].strip()
        picker.get_by_role("button", name="None", exact=True).click()
        look(f"{name} cleared")
        if "=none" not in page.url:
            problems.append(f"banks {name} cleared: the URL ({page.url}) does not record it")
        arm = chip(page, "EIB Global", picker)
        if arm.count():
            arm.click()
            look(f"{name} EIB Global alone")
        all_button = picker.locator(".bank-picker-presets button").filter(has_text=re.compile(r"^All \d+$")).first
        all_button.click()
        look(f"{name} all on")
        tally = picker.locator(".bank-picker-tally").text_content()
        if tally != "(all on)":
            problems.append(f"banks {name}: after '{all_button.text_content()}' the tally reads {tally}")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--only", nargs="*")
    parser.add_argument("--wait", type=int, default=6000, help="milliseconds to let each page settle")
    parser.add_argument("--public", action="store_true", help="check the public edition in dist-public/")
    parser.add_argument("--base-url", help="check the site at this address (for instance the live site) instead of a local build")
    args = parser.parse_args()
    if args.public:
        global DIST, DATA
        DIST, DATA = ROOT / "dist-public", ROOT / "build-public" / "src" / "data"
    build = "npm run build:public" if args.public else "npm run build"
    if args.base_url:
        parts = urlsplit(args.base_url)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            print(f"error: --base-url needs a full address such as https://example.org/mdb-explorer/, not {args.base_url!r}", file=sys.stderr)
            return 2
        if not (DATA / "meta.json").is_file():
            print(f"error: the checks compare against the local data; build it first ({build})", file=sys.stderr)
            return 2
        server = None
        origin = f"{parts.scheme}://{parts.netloc}"
        base = parts.path.rstrip("/") + "/"
    else:
        if not (DIST / "index.html").is_file():
            print(f"error: build the site first ({build})", file=sys.stderr)
            return 2
        server, port = serve()
        origin = f"http://127.0.0.1:{port}"
        base = BASE
    from playwright.sync_api import sync_playwright

    pages = args.only or PAGES
    failures = 0
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1366, "height": 900})
        for rel in pages:
            page = context.new_page()
            problems: list[str] = []
            third_party: set[str] = set()
            page.on("console", lambda m, problems=problems: m.type == "error" and problems.append(f"console: {m.text}"))
            page.on("pageerror", lambda e, problems=problems: problems.append(f"exception: {e}"))
            def on_failed(request, problems=problems):
                # Headless Chromium has no PDF viewer: it aborts the embedded thesis.
                if request.url.endswith(".pdf") and "ERR_ABORTED" in (request.failure or ""):
                    return
                problems.append(f"failed: {request.url} ({request.failure})")

            page.on("requestfailed", on_failed)

            def on_request(request, third_party=third_party):
                host = urlsplit(request.url)
                if host.scheme in ("data", "blob"):
                    return
                if f"{host.scheme}://{host.netloc}" != origin:
                    third_party.add(request.url)

            page.on("request", on_request)
            page.on("response", lambda r, problems=problems: r.status >= 400 and problems.append(f"HTTP {r.status}: {r.url}"))
            page.goto(f"{origin}{base}{rel}", wait_until="networkidle")
            page.wait_for_timeout(args.wait)
            # Observable Framework shows cell errors inline rather than throwing.
            for text in page.locator(".observablehq--error").all_inner_texts():
                problems.append(f"cell error: {text.strip()[:300]}")
            # An inline ${...} that never displays leaves its loading placeholder
            # (for instance an expression that mentions a variable named `view`,
            # which Framework then assumes displays itself).
            pending = page.locator("observablehq-loading").count()
            if pending:
                problems.append(f"{pending} inline expression(s) never rendered")
            # A missing value printed as text ("null–null", "NaN", "undefined").
            shown = page.locator("#observablehq-main").text_content() or ""
            for word in ("null", "NaN", "undefined"):
                hit = re.search(rf"(?<![\w-]){word}(?![\w-])", shown)
                if hit:
                    problems.append(f"the page shows '{word}': …{shown[max(0, hit.start() - 60):hit.end() + 30]}…")
            if page.locator("fieldset.bank-picker").count():
                known = {t.strip() for t in page.locator(".observablehq--error").all_inner_texts()}
                problems.extend(check_bank_pickers(page, known))
            if rel in CONTENT_CHECKS:
                problems.extend(CONTENT_CHECKS[rel](page, f"{origin}{base}"))
            if args.screenshots:
                name = (rel or "index").replace("/", "_").replace("?", "_").replace("&", "_").replace("=", "-") or "index"
                page.screenshot(path=str(args.screenshots / f"{name}.png"), full_page=True)
            status = "ok" if not problems and not third_party else "FAIL"
            print(f"{status:4} /{rel}")
            for problem in problems:
                print(f"       {problem}")
            for url in sorted(third_party):
                print(f"       third-party request: {url}")
            failures += bool(problems or third_party)
            page.close()
        browser.close()
    if server:
        server.shutdown()
    print(f"\n{len(pages) - failures} of {len(pages)} pages clean")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())

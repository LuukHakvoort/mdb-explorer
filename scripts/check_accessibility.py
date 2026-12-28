"""Run axe-core's WCAG 2.0 and 2.1 A and AA rules on every page of the built site.

  * Serves dist/ (with --public, dist-public/) the way GitHub Pages does, with
    the server of check_site_pages.py, on 127.0.0.1 only.
  * Audits every page twice: with no motion preference, and with "reduce",
    under which the introduction is drawn differently.
  * Audits the home page's introduction at several scroll depths too, at a
    desktop and a phone width: its pinned panels show different text as the
    visitor scrolls.
  * With --base-url, audits the site served at that address (the live site)
    instead of a local build.
  * Exits 1 on any violation.

Usage:  python scripts/check_accessibility.py [--public] [--base-url URL]
            [--motion both|no-preference|reduce] [--only PATH ...]
Needs Playwright with Chromium, and axe-core (installed by npm install as a
development dependency).
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import check_site_pages as site  # noqa: E402  (its pages, and its server)

AXE = ROOT / "node_modules" / "axe-core" / "axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]
RUN = """async (tags) => (await axe.run(document, {runOnly: {type: "tag", values: tags}, resultTypes: ["violations"]}))
  .violations.map((v) => ({id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({
    target: n.target.join(" "), summary: (n.failureSummary || "").split("\\n").slice(1, 2).join(" "), html: n.html.slice(0, 140)}))}))"""
# Where the introduction is audited: a section, and how far through it.
INTRO_DEPTHS = [(".intro-banks", 0.15), (".intro-banks", 0.55), (".intro-unclear", 0.3), (".intro-mission", 0.3), (".intro-mission", 0.9)]
SCROLL_TO = """([sel, p]) => { const el = document.querySelector(sel); if (!el) return false;
  const r = el.getBoundingClientRect();
  window.scrollTo({top: r.top + scrollY + p * Math.max(1, r.height - innerHeight), behavior: "instant"}); return true; }"""


def audit(page, axe: Path) -> list[dict]:
    if not page.evaluate("() => typeof window.axe === 'object'"):
        page.add_script_tag(path=str(axe))
    return page.evaluate(RUN, TAGS)


def report(label: str, violations: list[dict]) -> bool:
    found = ", ".join(f"{v['id']}({len(v['nodes'])})" for v in violations)
    print(f"{'FAIL' if violations else 'ok':4} {label}" + (f": {found}" if violations else ""))
    for v in violations:
        print(f"       {v['id']} [{v['impact']}] {v['help']}")
        for n in v["nodes"][:3]:
            print(f"         {n['target']} :: {n['summary']} :: {n['html']}"[:330])
    return bool(violations)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--public", action="store_true", help="audit the public edition in dist-public/")
    parser.add_argument("--base-url", help="audit the site at this address (for instance the live site) instead of a local build")
    parser.add_argument("--motion", choices=("both", "no-preference", "reduce"), default="both")
    parser.add_argument("--only", nargs="*", help="pages to audit, as in check_site_pages.py (default: all)")
    parser.add_argument("--wait", type=int, default=800, help="milliseconds to let each page settle")
    parser.add_argument("--axe", type=Path, default=AXE, help="axe.min.js (default: node_modules/axe-core)")
    args = parser.parse_args()
    if not args.axe.is_file():
        print(f"error: {args.axe} is missing; run npm install", file=sys.stderr)
        return 2
    server = None
    if args.base_url:
        parts = urlsplit(args.base_url)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            print(f"error: --base-url needs a full address, not {args.base_url!r}", file=sys.stderr)
            return 2
        root = f"{parts.scheme}://{parts.netloc}{parts.path.rstrip('/')}/"
    else:
        site.DIST = ROOT / ("dist-public" if args.public else "dist")
        if not (site.DIST / "index.html").is_file():
            print(f"error: build the site first ({'npm run build:public' if args.public else 'npm run build'})", file=sys.stderr)
            return 2
        server, port = site.serve()
        root = f"http://127.0.0.1:{port}{site.BASE}"
    from playwright.sync_api import sync_playwright

    pages = args.only if args.only is not None else site.PAGES
    motions = ["no-preference", "reduce"] if args.motion == "both" else [args.motion]
    audits = failures = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for motion in motions:
            context = browser.new_context(viewport={"width": 1280, "height": 900}, reduced_motion=motion)
            page = context.new_page()
            for rel in pages:
                page.goto(root + rel, wait_until="networkidle")
                page.wait_for_timeout(args.wait)
                failures += report(f"/{rel} (motion: {motion})", audit(page, args.axe))
                audits += 1
            context.close()
            if "" not in pages:
                continue
            for width in (1280, 390):
                context = browser.new_context(viewport={"width": width, "height": 860}, reduced_motion=motion)
                page = context.new_page()
                page.goto(root, wait_until="networkidle")
                page.wait_for_timeout(3000)
                for sel, depth in INTRO_DEPTHS:
                    label = f"/ scrolled to {sel} at {depth:.0%}, {width} px wide (motion: {motion})"
                    audits += 1
                    if not page.evaluate(SCROLL_TO, [sel, depth]):
                        print(f"FAIL {label}: no such section")
                        failures += 1
                        continue
                    page.wait_for_timeout(700)
                    failures += report(label, audit(page, args.axe))
                context.close()
        browser.close()
    if server:
        server.shutdown()
    print(f"\n{audits - failures} of {audits} audits clean")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())

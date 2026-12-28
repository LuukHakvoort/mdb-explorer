"""Open the built site on this computer only, for private use.

The site is not published yet: several banks allow only personal or
non-commercial use of their records (see src/data/sources.md). This serves
dist/ the way GitHub Pages would, under /mdb-explorer/, but listens on
127.0.0.1 only, so no other computer on the network can reach it.

    npm run build    # once, and again after every change
    npm run serve    # opens http://127.0.0.1:8000/mdb-explorer/

The server can keep running across builds. A build takes a few seconds and
replaces dist/ as it goes: reload any open page once it has finished.

Stop it with Ctrl+C.
"""

from __future__ import annotations

import argparse
import functools
import sys
from pathlib import Path
import webbrowser
from urllib.parse import urlsplit

from check_site_pages import BASE, DIST, PagesHandler, Server


class LocalHandler(PagesHandler):
    """PagesHandler, plus a redirect from / to the site's base path, and no stale pages."""

    def do_GET(self) -> None:
        if urlsplit(self.path).path in ("", "/"):
            self.send_response(302)
            self.send_header("Location", BASE)
            self.end_headers()
            return
        super().do_GET()

    def end_headers(self) -> None:
        # The browser must check with the server before it reuses a cached
        # copy (an unchanged file costs a "304 Not Modified"). Each build names
        # the site's modules after a hash of their content and deletes the old
        # names, so a page kept from an earlier build asks for modules that no
        # longer exist ("Failed to fetch dynamically imported module").
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve the built site on this computer only.")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--no-open", action="store_true", help="do not open a browser window")
    parser.add_argument("--dist", type=Path, default=DIST,
                        help="the build to serve (default dist/; dist-public/ for the public edition)")
    args = parser.parse_args()

    dist = args.dist.resolve()
    if not (dist / "index.html").exists():
        print(f"No build found in {dist}: run `npm run build` (or `npm run build:public`) first.", file=sys.stderr)
        return 1
    handler = functools.partial(LocalHandler, directory=str(dist))
    try:
        server = Server(("127.0.0.1", args.port), handler)
    except OSError:
        print(f"Port {args.port} is in use; try --port {args.port + 1}.", file=sys.stderr)
        return 1

    url = f"http://127.0.0.1:{args.port}{BASE}"
    print(f"Serving the site at {url} (this computer only). Press Ctrl+C to stop.", flush=True)
    if not args.no_open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())

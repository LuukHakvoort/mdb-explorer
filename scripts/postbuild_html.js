// Accessibility fixes to the page template of Observable Framework 1.13, which
// its configuration cannot change. Run after `observable build` (npm run build):
//
//   * <html lang="en">, so that screen readers read the pages as English
//     (WCAG 3.1.1);
//   * no maximum-scale=1 in the viewport tag, so that visitors can zoom in on
//     phones (WCAG 1.4.4);
//   * the sidebar's first list, which holds only the site title and the
//     sidebar's close button, is marked as not being a list: the button is a
//     <label>, which may not sit directly inside a list (WCAG 1.3.1). Moving
//     the label instead would break Framework's sticky sidebar header.
//
// Each fix must apply to every page it concerns (the sidebar fix concerns only
// pages with a sidebar; the home page has none); if Framework's template
// changes, the script fails rather than leave pages unfixed.

import {readdir, readFile, writeFile} from "node:fs/promises";
import {dirname, join, relative, resolve} from "node:path";
import {fileURLToPath} from "node:url";

// SITE_DIST: the build to fix (default dist/; the public edition uses dist-public/).
const DIST = resolve(dirname(fileURLToPath(import.meta.url)), "..", process.env.SITE_DIST ?? "dist");
const SKIP = new Set(["_file", "_import", "_npm", "_node", "_observablehq", "downloads"]);

const FIXES = [
  {name: "lang", find: /<html>/, replace: '<html lang="en">'},
  {name: "zoom", find: /(<meta name="viewport" content="width=device-width, initial-scale=1), maximum-scale=1(">)/, replace: "$1$2"},
  {
    name: "sidebar list",
    applies: (html) => html.includes('<nav id="observablehq-sidebar">'),
    find: /(<nav id="observablehq-sidebar">\s*<ol)(>\s*<label id="observablehq-sidebar-close"[^>]*><\/label>\s*<li class="observablehq-link[^"]*")(>)/,
    replace: '$1 role="none"$2 role="none"$3'
  }
];

async function* pages(dir) {
  for (const entry of await readdir(dir, {withFileTypes: true})) {
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name)) yield* pages(join(dir, entry.name));
    } else if (entry.name.endsWith(".html")) {
      yield join(dir, entry.name);
    }
  }
}

let count = 0;
const failures = [];
for await (const file of pages(DIST)) {
  let html = await readFile(file, "utf8");
  for (const fix of FIXES) {
    if (fix.applies && !fix.applies(html)) continue;
    if (!fix.find.test(html)) {
      failures.push(`${relative(DIST, file)}: ${fix.name}`);
      continue;
    }
    html = html.replace(fix.find, fix.replace);
  }
  await writeFile(file, html);
  count++;
}
if (failures.length) {
  console.error(`postbuild_html: these fixes found nothing to change (has Framework's template changed?):\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`postbuild_html: ${FIXES.length} accessibility fixes applied to ${count} pages`);

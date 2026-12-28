// Build the public edition of the site into dist-public/ (npm run build:public).
//
// The public edition is what may be published while some banks have not yet
// allowed their records to be republished (src/data/permissions.json):
//
//   1. src/ is copied to build-public/src/ (the private sources stay as they are);
//   2. the data are rebuilt into that copy with `build_site_data.py --public`:
//      the operations table keeps only the banks whose terms or answers allow
//      it, while every total is still computed from all operations;
//   3. the logos not yet cleared are replaced by empty placeholders, so their
//      files are not published (the wheel leaves those banks out, as the
//      private build does);
//   4. Observable Framework builds the copy (observablehq.public.config.js),
//      then the HTML fixes and the downloads run on dist-public/;
//   5. `check_site_data.py --public dist-public` fails the build if any withheld
//      record, link or logo is left anywhere in dist-public/.
//
// Nothing is published by this script: it only writes build-public/ and
// dist-public/ (both ignored by git). Preview with `npm run serve:public`.

import {execFileSync} from "node:child_process";
import {cpSync, existsSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {dirname, join, sep} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STAGE = join(ROOT, "build-public");
const SRC = join(STAGE, "src");
const OUT = join(ROOT, "dist-public");
const PYTHON = existsSync(join(ROOT, ".venv", "bin", "python")) ? join(ROOT, ".venv", "bin", "python") : "python3";
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"/>\n';
// A 1 x 1 transparent PNG.
const EMPTY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

function run(command, args, env = {}) {
  console.log(`\n$ ${[command, ...args].join(" ")}`);
  execFileSync(command, args, {cwd: ROOT, stdio: "inherit", env: {...process.env, OBSERVABLE_TELEMETRY_DISABLE: "1", ...env}});
}

rmSync(STAGE, {recursive: true, force: true});
rmSync(OUT, {recursive: true, force: true});
cpSync(join(ROOT, "src"), SRC, {recursive: true, filter: (path) => !path.includes(`${sep}.observablehq${sep}cache`)});
console.log("staged src/ in build-public/src/");

run(PYTHON, ["-I", join("scripts", "build_site_data.py"), "--public"], {SITE_DATA_DIR: join(SRC, "data")});

const meta = JSON.parse(readFileSync(join(SRC, "data", "meta.json"), "utf8"));
if (!meta.build?.public) throw new Error("the staged data are not a public build");
const permissions = JSON.parse(readFileSync(join(ROOT, "src", "data", "permissions.json"), "utf8"));
for (const code of meta.build.logos_withheld) {
  const file = permissions.logos[code]?.file;
  if (!file) throw new Error(`permissions.json names no logo file for ${code}`);
  writeFileSync(join(SRC, "assets", "logos", file), file.endsWith(".svg") ? EMPTY_SVG : EMPTY_PNG);
}
console.log(`logos left out: ${meta.build.logos_withheld.join(", ") || "none"}`);

run("npx", ["observable", "build", "--config", "observablehq.public.config.js"]);
run("node", [join("scripts", "postbuild_html.js")], {SITE_DIST: "dist-public"});
run("node", [join("scripts", "build_downloads.js")], {SITE_SRC: join("build-public", "src"), SITE_DIST: "dist-public"});
run(PYTHON, ["-I", join("scripts", "check_site_data.py"), "--public", "dist-public"]);

console.log(`\npublic edition built in dist-public/: records withheld for ${meta.build.records_withheld.join(", ") || "no bank"}`);

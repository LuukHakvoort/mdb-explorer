// Export the public edition to a separate repository, ready to publish
// (npm run publish:public). Nothing leaves this computer without --push.
//
//   node scripts/publish_public.js [--push] [--no-build] [--target DIR]
//
//   1. Stops if this repository has uncommitted or untracked files, so that what
//      is exported is a commit.
//   2. Builds the public edition (npm run build:public, which checks its data),
//      then loads every page (check_site_pages.py --public) and audits each for
//      accessibility (check_accessibility.py --public). These two need a Python
//      with Playwright: CHECK_PYTHON, or else .venv/bin/python or python3,
//      whichever has it. --no-build skips this step and uses the last build;
//      it cannot be combined with --push.
//   3. Writes the two trees to publish to build-public/export/:
//        main      the files this repository tracks, with src/ taken from the
//                  public stage build-public/src/ (the public data, and empty
//                  placeholders for the logos not cleared); nothing from private/.
//        gh-pages  the built site, dist-public/, plus .nojekyll: without it
//                  GitHub Pages leaves out the folders whose names start with _.
//   4. Scans both trees, and stops at anything that must not be published:
//        - a withheld bank's records, identifiers, links or names, or a logo
//          not cleared (check_site_data.py --public, on each tree);
//        - an email address other than the published contact;
//        - a path on this computer (a home or temporary folder);
//        - a file from private/, a secrets file, a git folder, a PDF other than
//          the thesis, or an office document;
//        - a file over 100 MB, which GitHub refuses;
//        - any line of private/publish_denylist.txt, if that file exists: the
//          strings that must never be published, kept out of this script.
//   5. Commits each tree to its branch in the export repository (by default
//      ../mdb-explorer-public, a bare repository made on first use) if it
//      changed. Its history is the public history: it starts at the first
//      export, and this repository's own history is never pushed.
//   6. With --push, pushes main and gh-pages to the export repository's origin.
//
// PUBLISH_TRAILER adds trailer lines (such as Co-Authored-By) to the commits.

import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {dirname, join, relative, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STAGE_SRC = join(ROOT, "build-public", "src");
const DIST = join(ROOT, "dist-public");
const EXPORT = join(ROOT, "build-public", "export");
const THESIS = join(ROOT, "src", "assets", "thesis.pdf");
const DENYLIST = join(ROOT, "private", "publish_denylist.txt");
const VENV_PYTHON = join(ROOT, ".venv", "bin", "python");
const PYTHON = existsSync(VENV_PYTHON) ? VENV_PYTHON : "python3"; // the data checks (DuckDB)
// The one address the site publishes, and the identity of the export commits.
const CONTACT = "luuk.hakvoort@hetnet.nl";
const AUTHOR = {name: "LuukHakvoort", email: CONTACT};
const MAX_BYTES = 100 * 1024 * 1024; // GitHub refuses larger files
const WARN_BYTES = 50 * 1024 * 1024; // and warns above this size
// Third-party libraries and Framework's runtime, as published by their authors.
const THIRD_PARTY = new Set(["_npm", "_node", "_observablehq", "node_modules"]);
// npm's record of those libraries, as the registry publishes it (its deprecation
// notices name the maintainers' addresses).
const THIRD_PARTY_FILES = new Set(["package-lock.json"]);
const TEXT = /(\.(html?|m?js|css|json|jsonld|md|txt|csv|tsv|xml|svg|py|cff|ya?ml|map)|(^|\/)(\.gitignore|\.nojekyll|LICENSE|README))$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const LOCAL_PATH = /(?<![\w.-])(?:\/Users\/|\/home\/|\/private\/(?:tmp|var)\/|~\/(?:Documents|Desktop|Downloads|Library)\/)|\b[A-Za-z]:\\+Users\\/;
const SECRET_FILE = /(^|\/)(\.env(\..*)?|[^/]*\.(pem|key|p12)|id_[a-z0-9]+|credentials[^/]*)$/i;
const OFFICE = /\.(docx?|xlsx?|pptx?|od[tsp])$/i;

const args = process.argv.slice(2);
const push = args.includes("--push");
const noBuild = args.includes("--no-build");
const at = args.indexOf("--target");
const TARGET = resolve(at >= 0 ? args[at + 1] ?? "" : join(ROOT, "..", "mdb-explorer-public"));
const unknown = args.filter((a, i) => !["--push", "--no-build", "--target"].includes(a) && !(at >= 0 && i === at + 1));

function fail(message) {
  console.error(`\nerror: ${message}`);
  process.exit(1);
}

function run(command, commandArgs, options = {}) {
  console.log(`\n$ ${[command, ...commandArgs].map((a) => (a.startsWith(ROOT + sep) ? relative(ROOT, a) : a)).join(" ")}`);
  try {
    execFileSync(command, commandArgs, {cwd: ROOT, stdio: "inherit", ...options});
  } catch {
    fail(`${command} ${commandArgs.join(" ")} failed`);
  }
}

function git(gitArgs, options = {}) {
  return execFileSync("git", gitArgs, {cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, ...options}).trim();
}

function* walk(dir, base = dir) {
  for (const entry of readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const path = join(dir, entry.name);
    const rel = relative(base, path).split(sep).join("/");
    if (entry.isDirectory()) yield* walk(path, base);
    else if (entry.isFile()) yield rel;
    else fail(`${rel} in ${relative(ROOT, base)} is neither a file nor a folder (a link?)`);
  }
}

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function hasPlaywright(python) {
  try {
    execFileSync(python, ["-I", "-c", "import playwright.sync_api"], {stdio: "ignore"});
    return true;
  } catch {
    return false;
  }
}

// --- 1. A commit, not a working tree --------------------------------------
if (unknown.length) fail(`unknown argument(s): ${unknown.join(" ")}`);
if (TARGET === ROOT || TARGET.startsWith(ROOT + sep)) fail("the export repository must be outside this one");
if (push && noBuild) fail("--push needs a fresh build and its checks: leave out --no-build");
const dirty = () => git(["status", "--porcelain", "--untracked-files=all"]);
if (dirty()) fail(`commit or remove these first, so that a commit is exported:\n${dirty()}`);
const head = git(["rev-parse", "--short", "HEAD"]);

// --- 2. Build and check ---------------------------------------------------
if (noBuild) {
  console.log("--no-build: using the last build in build-public/ and dist-public/, unchecked by the browser");
  if (!existsSync(join(STAGE_SRC, "data", "meta.json")) || !existsSync(join(DIST, "index.html"))) {
    fail("there is no public build: run without --no-build");
  }
} else {
  const checkPython = process.env.CHECK_PYTHON || [VENV_PYTHON, "python3"].find((p) => (p === "python3" || existsSync(p)) && hasPlaywright(p));
  if (!checkPython || !hasPlaywright(checkPython)) fail("the page checks need a Python with Playwright: set CHECK_PYTHON to one");
  run("npm", ["run", "build:public"]);
  run(checkPython, ["-I", join("scripts", "check_site_pages.py"), "--public"]);
  run(checkPython, ["-I", join("scripts", "check_accessibility.py"), "--public"]);
  if (dirty()) fail(`the build changed tracked files:\n${dirty()}`);
}
const meta = JSON.parse(readFileSync(join(STAGE_SRC, "data", "meta.json"), "utf8"));
if (!meta.build?.public) fail("build-public/src/ does not hold a public build");

// --- 3. The two trees -----------------------------------------------------
rmSync(EXPORT, {recursive: true, force: true});
const MAIN = join(EXPORT, "main");
const PAGES = join(EXPORT, "gh-pages");
const tracked = git(["ls-files", "-z"]).split("\0").filter(Boolean);
const trackedSet = new Set(tracked);
for (const file of tracked) {
  const from = file.startsWith("src/") ? join(STAGE_SRC, file.slice(4)) : join(ROOT, file);
  if (!existsSync(from)) fail(`${file} is missing from ${relative(ROOT, from)}`);
  mkdirSync(dirname(join(MAIN, file)), {recursive: true});
  cpSync(from, join(MAIN, file));
}
// A file the public build adds to src/ that this repository does not track
// would be missing from the published sources.
const stageOnly = [...walk(STAGE_SRC)].filter((f) => !f.startsWith(".observablehq/") && !trackedSet.has(`src/${f}`));
if (stageOnly.length) fail(`the public stage has files this repository does not track: ${stageOnly.join(", ")}`);
cpSync(DIST, PAGES, {recursive: true});
writeFileSync(join(PAGES, ".nojekyll"), "");

// --- 4. Scan --------------------------------------------------------------
const problems = [];
const warnings = [];
const thesis = sha256(readFileSync(THESIS));
const deny = existsSync(DENYLIST)
  ? readFileSync(DENYLIST, "utf8").split("\n").map((line) => line.trim().toLowerCase()).filter((line) => line && !line.startsWith("#"))
  : [];
const summary = {};
for (const [branch, tree] of [["main", MAIN], ["gh-pages", PAGES]]) {
  summary[branch] = {files: 0, bytes: 0};
  for (const rel of walk(tree)) {
    const where = `${branch}: ${rel}`;
    const parts = rel.split("/");
    const bytes = readFileSync(join(tree, rel));
    summary[branch].files += 1;
    summary[branch].bytes += bytes.length;
    if (parts.includes("private")) problems.push(`${where}: a file from private/`);
    if (parts.includes(".git")) problems.push(`${where}: a git folder`);
    if (SECRET_FILE.test(rel)) problems.push(`${where}: looks like a secrets file`);
    if (OFFICE.test(rel)) problems.push(`${where}: an office document`);
    if (/\.pdf$/i.test(rel) && sha256(bytes) !== thesis) problems.push(`${where}: a PDF other than the thesis`);
    if (bytes.length > MAX_BYTES) problems.push(`${where}: ${(bytes.length / 2 ** 20).toFixed(0)} MB, over GitHub's limit`);
    else if (bytes.length > WARN_BYTES) warnings.push(`${where}: ${(bytes.length / 2 ** 20).toFixed(0)} MB`);
    if (deny.length) {
      const lower = bytes.toString("latin1").toLowerCase();
      deny.forEach((line, i) => lower.includes(line) && problems.push(`${where}: holds entry ${i + 1} of private/publish_denylist.txt`));
    }
    if (!TEXT.test(rel) || parts.some((p) => THIRD_PARTY.has(p)) || THIRD_PARTY_FILES.has(rel)) continue;
    const text = bytes.toString("utf8");
    const emails = [...new Set(text.match(EMAIL) ?? [])].filter((e) => e.toLowerCase() !== CONTACT);
    if (emails.length) problems.push(`${where}: email address(es) ${emails.slice(0, 3).join(", ")}`);
    const local = LOCAL_PATH.exec(text);
    if (local) problems.push(`${where}: a local path (${text.slice(local.index, local.index + 40).split("\n")[0]})`);
  }
}
const {SITE_DATA_DIR, ...withFullData} = process.env; // the checks compare against the full data in src/data
for (const tree of [MAIN, PAGES]) run(PYTHON, ["-I", join("scripts", "check_site_data.py"), "--public", tree], {env: withFullData});
for (const warning of warnings) console.log(`warning: large file, ${warning}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s) in the export, so nothing was committed:`);
  for (const problem of problems.slice(0, 50)) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`\nscan clean: ${Object.entries(summary).map(([b, s]) => `${b} ${s.files} files, ${(s.bytes / 2 ** 20).toFixed(1)} MB`).join("; ")}`);

// --- 5. Commit --------------------------------------------------------------
if (!existsSync(TARGET)) run("git", ["init", "--bare", "--initial-branch=main", TARGET]);
else if (git(["rev-parse", "--is-bare-repository"], {env: {...process.env, GIT_DIR: TARGET}}) !== "true") {
  fail(`${TARGET} is not a bare git repository`);
}

function commitTree(branch, tree, message) {
  const index = join(EXPORT, `index-${branch}`);
  rmSync(index, {force: true});
  const env = {
    ...process.env, GIT_DIR: TARGET, GIT_WORK_TREE: tree, GIT_INDEX_FILE: index,
    GIT_AUTHOR_NAME: AUTHOR.name, GIT_AUTHOR_EMAIL: AUTHOR.email, GIT_COMMITTER_NAME: AUTHOR.name, GIT_COMMITTER_EMAIL: AUTHOR.email,
  };
  const g = (gitArgs, options = {}) => git(["-c", "core.autocrlf=false", ...gitArgs], {cwd: tree, env, ...options});
  g(["add", "--all", "--force", "--", "."]);
  const treeId = g(["write-tree"]);
  let parent = null;
  try {
    parent = g(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], {stdio: ["ignore", "pipe", "ignore"]});
  } catch {
    parent = null;
  }
  if (parent && g(["rev-parse", `${parent}^{tree}`]) === treeId) return {commit: parent, changed: false};
  const commit = g(["commit-tree", treeId, ...(parent ? ["-p", parent] : []), "-F", "-"], {input: message});
  g(["update-ref", `refs/heads/${branch}`, commit, parent ?? ""]);
  return {commit, changed: true};
}

const trailer = process.env.PUBLISH_TRAILER ? `\n\n${process.env.PUBLISH_TRAILER.trim()}\n` : "\n";
const date = new Date().toISOString().slice(0, 10);
const list = (xs) => (xs?.length ? xs.join(", ") : "none");
const main = commitTree("main", MAIN, [
  `Public edition of ${date}`,
  "",
  `From the working repository at ${head}.`,
  `Totals only, records withheld: ${list(meta.build.records_withheld)}.`,
  `Logos left out: ${list(meta.build.logos_withheld)}.`,
].join("\n") + trailer);
const pages = commitTree("gh-pages", PAGES, `The site built from main ${main.commit.slice(0, 7)}${trailer}`);
for (const [branch, result] of [["main", main], ["gh-pages", pages]]) {
  console.log(`${branch}: ${result.changed ? "committed" : "unchanged at"} ${result.commit.slice(0, 7)}`);
}
console.log(`export repository: ${TARGET}`);

// --- 6. Push ----------------------------------------------------------------
if (!push) {
  console.log("\nNot pushed. To publish: npm run publish:public -- --push");
  process.exit(0);
}
const targetEnv = {...process.env, GIT_DIR: TARGET};
let origin = "";
try {
  origin = git(["remote", "get-url", "origin"], {env: targetEnv, stdio: ["ignore", "pipe", "ignore"]});
} catch {
  fail(`the export repository has no origin; add it with: git --git-dir=${TARGET} remote add origin URL`);
}
console.log(`\npushing main and gh-pages to ${origin}`);
run("git", ["push", "origin", "refs/heads/main:refs/heads/main", "refs/heads/gh-pages:refs/heads/gh-pages"], {env: targetEnv});

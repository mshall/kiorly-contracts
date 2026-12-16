#!/usr/bin/env node
// Two small tools of the four-language contract. They import the BUILT package (run `npm run build` first when working inside this repo; consumers
// get dist from the tarball).
//
//   node scripts/i18n-tools.mjs pseudo <in.json> <out.json> [--mode expand|rtl] [--expansion 0.4]
//        Writes a pseudo-localised copy of a catalogue (accents + extra length, placeholders untouched). Load it as a fifth, fake language in a dev build.
//
//   node scripts/i18n-tools.mjs coverage <surfaces.json> [--md out.md] [--json out.json] [--fail-on-open]
//        L01 coverage matrix. surfaces.json: [{ "id", "repo", "sourceLocale", "files": { "ar": "path", "en": "path", ... },
//        "review": { "fr": "MACHINE_DRAFT" }, "doNotTranslate": ["Kiorly", ...] }]. Paths are relative to surfaces.json.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const here = dirname(new URL(import.meta.url).pathname);
const distCandidates = [resolve(here, "../dist/i18n.js"), resolve(here, "../../dist/i18n.js")];
let lib;
for (const c of distCandidates) { try { lib = await import(pathToFileURL(c).href); break; } catch { /* try the next */ } }
if (!lib) { console.error("i18n-tools: dist/i18n.js not found; run `npm run build` first"); process.exit(2); }

const [cmd, ...rest] = process.argv.slice(2);
const flag = (name, def) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : def; };
const has = (name) => rest.includes(name);

if (cmd === "pseudo") {
  const [inFile, outFile] = rest;
  if (!inFile || !outFile) { console.error("usage: pseudo <in.json> <out.json> [--mode expand|rtl] [--expansion 0.4]"); process.exit(2); }
  const tree = JSON.parse(readFileSync(inFile, "utf8"));
  const out = lib.pseudoLocalizeTree(tree, { mode: flag("--mode", "expand"), expansion: Number(flag("--expansion", "0.4")) });
  writeFileSync(outFile, JSON.stringify(out, null, 2) + "\n");
  console.log(`pseudo: wrote ${outFile}`);
} else if (cmd === "coverage") {
  const [specFile] = rest;
  if (!specFile) { console.error("usage: coverage <surfaces.json> [--md out.md] [--json out.json] [--fail-on-open]"); process.exit(2); }
  const base = dirname(resolve(specFile));
  const spec = JSON.parse(readFileSync(specFile, "utf8"));
  const surfaces = spec.map((s) => ({
    id: s.id, repo: s.repo, sourceLocale: s.sourceLocale, review: s.review, doNotTranslate: s.doNotTranslate,
    catalogues: Object.fromEntries(Object.entries(s.files).map(([l, p]) => [l, JSON.parse(readFileSync(resolve(base, p), "utf8"))])),
  }));
  const rows = lib.buildCoverageRows(surfaces);
  if (flag("--md")) writeFileSync(flag("--md"), lib.renderCoverageMarkdown(rows));
  if (flag("--json")) writeFileSync(flag("--json"), JSON.stringify(rows, null, 2) + "\n");
  if (!flag("--md") && !flag("--json")) process.stdout.write(lib.renderCoverageMarkdown(rows));
  const open = rows.filter((r) => !r.complete).length;
  console.log(`coverage: ${rows.length} rows, ${open} open`);
  if (has("--fail-on-open") && open > 0) process.exit(1);
} else {
  console.error("usage: i18n-tools.mjs pseudo|coverage ...");
  process.exit(2);
}

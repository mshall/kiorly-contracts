#!/usr/bin/env node
// Reproducibility check (D-F, W48): generates, builds and packs twice from the same checkout; the two tarballs must be byte-identical.
//   node scripts/repro-check.mjs                    compare two builds, print the sha256
//   node scripts/repro-check.mjs --expect <sha256>  also require that digest (prove a published tarball is rebuildable at its source commit)
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const expect = process.argv[2] === "--expect" ? (process.argv[3] ?? "").toLowerCase() : undefined;
if (process.argv[2] === "--expect" && !/^[0-9a-f]{64}$/.test(expect)) { console.error("--expect needs a 64 character lowercase hex sha256"); process.exit(2); }
const tmp = mkdtempSync(join(tmpdir(), "contracts-repro-"));
try {
  const shas = ["a", "b"].map((round) => {
    execFileSync("npm", ["run", "build", "--silent"], { cwd: root, stdio: ["ignore", "ignore", "inherit"] });
    const out = join(tmp, round); mkdirSync(out);
    const name = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--pack-destination", out], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim().split("\n").at(-1);
    return createHash("sha256").update(readFileSync(join(out, name))).digest("hex");
  });
  console.log(`build 1 sha256 ${shas[0]}\nbuild 2 sha256 ${shas[1]}`);
  if (shas[0] !== shas[1]) { console.error("NOT REPRODUCIBLE: two builds of the same source differ"); process.exit(1); }
  if (expect && expect !== shas[0]) { console.error(`MISMATCH: rebuilt ${shas[0]} but expected ${expect}`); process.exit(1); }
  console.log(expect ? "reproducible and equal to the expected digest" : "reproducible");
} finally { rmSync(tmp, { recursive: true, force: true }); }

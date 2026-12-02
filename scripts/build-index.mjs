#!/usr/bin/env node
/* ============================================================
   Civic Perks — rebuild index.json from the files

   Positions are published by the Worker, one file per cell per
   day, and the Worker does not spend a second request on the
   index. This script is how the index keeps up: it reads every
   dataset under `osm/`, writes the entry each one deserves, and
   leaves the file untouched when nothing changed — so the workflow
   that runs it commits only when it must.

   Run:  node scripts/build-index.mjs
   ============================================================ */

import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

const LICENSE = "ODbL-1.0";
const ATTRIBUTION = "© OpenStreetMap contributors";

async function walk(dir, found = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, found);
    else if (entry.name.endsWith(".json")) found.push(relative(".", path));
  }
  return found;
}

const root = process.cwd();
const files = (await walk(join(root, "osm"))).sort();
const datasets = [];

for (const path of files) {
  const text = await readFile(join(root, path), "utf8");
  const document = JSON.parse(text);
  datasets.push({
    path,
    day: String(document.at || "").slice(0, 10),
    bounds: document.bounds,
    count: Number(document.count) || 0,
    bytes: Buffer.byteLength(text, "utf8"),
    sha256: createHash("sha256").update(text).digest("hex"),
    at: document.at,
  });
}

const index = {
  version: 1,
  license: LICENSE,
  attribution: ATTRIBUTION,
  datasets,
};
const next = `${JSON.stringify(index, null, 2)}\n`;
const indexFile = join(root, "index.json");

let current = "";
try {
  current = await readFile(indexFile, "utf8");
} catch {
  /* a first dataset starts the index */
}

if (current === next) {
  console.log(`index up to date — ${datasets.length} dataset(s)`);
} else {
  await writeFile(indexFile, next, "utf8");
  console.log(`index rebuilt — ${datasets.length} dataset(s)`);
}

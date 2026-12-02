#!/usr/bin/env node
/* ============================================================
   Civic Perks — the mirror's own dataset check

   This repository is data only: no build, no dependencies, no
   secrets. The one job a workflow can do here is prove that the
   index and the files agree before anyone reads them.

   What it decides:
     - index.json parses and still carries the licence and the
       attribution ODbL requires;
     - every dataset the index names exists, with the byte count
       and the sha256 the index recorded;
     - every file under osm/ is named by the index;
     - every document carries licence + attribution itself, its
       count matches its elements, and its bounds are a real box;
     - no key names a private field (email, phone, website,
       address, postcode, contact, token, secret).

   Run:  node scripts/validate-datasets.mjs
   ============================================================ */

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const SENSITIVE = new Set([
  "address",
  "addr",
  "authorization",
  "contact",
  "cookie",
  "description",
  "email",
  "fax",
  "iban",
  "mail",
  "mobile",
  "password",
  "passwd",
  "phone",
  "postcode",
  "secret",
  "session",
  "ssn",
  "street",
  "token",
  "uid",
  "uri",
  "url",
  "user",
  "username",
  "website",
  "zip",
]);

const failures = [];
const fail = (message) => failures.push(message);

function sensitiveKeys(value, path = "$", found = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => sensitiveKeys(item, `${path}[${index}]`, found));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      const words = key.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      if (words.some((word) => SENSITIVE.has(word))) found.push(`${path}.${key}`);
      sensitiveKeys(child, `${path}.${key}`, found);
    }
  }
  return found;
}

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
const index = JSON.parse(await readFile(join(root, "index.json"), "utf8"));
if (index.license !== "ODbL-1.0") fail(`index licence is ${JSON.stringify(index.license)}`);
if (!String(index.attribution || "").includes("OpenStreetMap")) fail("index attribution is missing");
const listed = new Set();
const datasets = Array.isArray(index.datasets) ? index.datasets : [];
/* An empty repository is a valid state: the position records can be cleared, and the index then
   correctly names none of them. What must not happen is an index and files that disagree. */
if (!datasets.length) console.log("the repository holds no position dataset");

for (const entry of datasets) {
  const path = String(entry?.path || "");
  if (!path.startsWith("osm/") || path.includes("..")) {
    fail(`index names a path outside osm/: ${JSON.stringify(path)}`);
    continue;
  }
  listed.add(path);
  let text;
  try {
    text = await readFile(join(root, path), "utf8");
  } catch {
    fail(`${path} is named by the index but missing`);
    continue;
  }
  const bytes = Buffer.byteLength(text, "utf8");
  if (bytes !== entry.bytes) fail(`${path} is ${bytes} bytes, index says ${entry.bytes}`);
  const sha256 = createHash("sha256").update(text).digest("hex");
  if (sha256 !== entry.sha256) fail(`${path} sha256 ${sha256.slice(0, 12)}… does not match the index`);

  const document = JSON.parse(text);
  if (document.license !== "ODbL-1.0") fail(`${path} carries no ODbL licence`);
  if (!String(document.attribution || "").includes("OpenStreetMap")) fail(`${path} carries no attribution`);
  const elements = Array.isArray(document.elements) ? document.elements : [];
  if (Number(document.count) !== elements.length) {
    fail(`${path} count ${document.count} does not match ${elements.length} elements`);
  }
  const { south, west, north, east } = document.bounds || {};
  if (![south, west, north, east].every((edge) => Number.isFinite(Number(edge)))) {
    fail(`${path} bounds are not four numbers`);
  } else if (Number(south) >= Number(north) || Number(west) >= Number(east)) {
    fail(`${path} bounds are reversed`);
  }
  const private$ = sensitiveKeys(document);
  if (private$.length) fail(`${path} carries private keys: ${private$.slice(0, 3).join(", ")}`);
}

for (const path of await walk(join(root, "osm"))) {
  if (!listed.has(path)) fail(`${path} is in the repository but not in the index`);
}

if (failures.length) {
  console.error(`datasets INVALID — ${failures.length} problem(s)`);
  for (const message of failures) console.error(`  - ${message}`);
  process.exitCode = 1;
} else {
  console.log(`datasets valid — ${datasets.length} dataset(s), index and files agree`);
}

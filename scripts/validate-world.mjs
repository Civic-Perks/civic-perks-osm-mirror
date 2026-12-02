#!/usr/bin/env node
/* ============================================================
   Civic Perks — the world list check

   `world/places.json` is the one dataset here that is not a map
   answer: it is the cities and landmarks a person anywhere is
   likely to recognise, named in every language the app speaks.
   Its contract is narrower than a place answer and easier to
   break by hand, so the workflow checks it before it ships:

     - Wikidata's CC0 licence and attribution are still stated;
     - the 17 app languages are all declared and all filled;
     - ids are unique, points are on Earth, every country is ISO;
     - a place is a city or a landmark, never anything else;
     - no key names a private field.

   Run:  node scripts/validate-world.mjs
   ============================================================ */

import { readFile } from "node:fs/promises";

const LANGUAGES = [
  "en",
  "pt",
  "pt-br",
  "es",
  "es-419",
  "fr",
  "fr-ca",
  "de",
  "it",
  "nl",
  "ru",
  "ar",
  "he",
  "hi",
  "ja",
  "zh-Hans",
  "vi",
];
const KINDS = new Set(["city", "landmark"]);
const SENSITIVE = new Set([
  "address",
  "addr",
  "authorization",
  "contact",
  "cookie",
  "email",
  "mail",
  "password",
  "phone",
  "postcode",
  "secret",
  "session",
  "token",
  "uid",
  "uri",
  "url",
  "user",
  "username",
  "website",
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

const document = JSON.parse(await readFile(process.cwd() + "/world/places.json", "utf8"));

if (document.version !== 1) fail(`version is ${JSON.stringify(document.version)}`);
if (document.license !== "CC0-1.0") fail(`licence is ${JSON.stringify(document.license)}`);
if (!/wikidata/i.test(String(document.attribution || ""))) fail("the Wikidata attribution is missing");

const declared = Array.isArray(document.languages) ? document.languages : [];
for (const language of LANGUAGES) {
  if (!declared.includes(language)) fail(`language ${language} is not declared`);
}

const places = Array.isArray(document.places) ? document.places : [];
if (!places.length) fail("the list holds no place");
if (Number(document.count) !== places.length) {
  fail(`count ${document.count} does not match ${places.length} places`);
}

const ids = new Set();
const qids = new Set();
const countries = new Set();
for (const place of places) {
  const id = String(place?.id || "");
  if (!/^[a-z0-9-]+$/.test(id)) fail(`id ${JSON.stringify(id)} is not a slug`);
  if (ids.has(id)) fail(`id ${id} appears twice`);
  ids.add(id);
  if (qids.has(place.qid)) fail(`qid ${place.qid} appears twice`);
  qids.add(place.qid);
  if (!/^Q\d+$/.test(String(place.qid || ""))) fail(`${id} has no Wikidata id`);
  if (!KINDS.has(place.kind)) fail(`${id} is a ${JSON.stringify(place.kind)}`);

  const lat = Number(place?.point?.lat);
  const lon = Number(place?.point?.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) fail(`${id} has latitude ${lat}`);
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) fail(`${id} has longitude ${lon}`);

  const code = String(place?.country?.code || "");
  if (!/^[A-Z]{2}$/.test(code)) fail(`${id} has country code ${JSON.stringify(code)}`);
  countries.add(code);

  for (const language of LANGUAGES) {
    if (!String(place?.names?.[language] || "").trim()) fail(`${id} has no ${language} name`);
    if (!String(place?.country?.names?.[language] || "").trim()) {
      fail(`${id} has no ${language} country name`);
    }
  }
  const gap = Array.isArray(place.fallback) ? place.fallback : [];
  for (const language of gap) {
    if (!LANGUAGES.includes(language)) fail(`${id} names an unknown fallback ${language}`);
  }
}

const private$ = sensitiveKeys(document);
if (private$.length) fail(`private keys present: ${private$.slice(0, 3).join(", ")}`);

if (failures.length) {
  console.error(`world list INVALID — ${failures.length} problem(s)`);
  for (const message of failures.slice(0, 25)) console.error(`  - ${message}`);
  process.exitCode = 1;
} else {
  const cities = places.filter((place) => place.kind === "city").length;
  const landmarks = places.length - cities;
  console.log(
    `world list valid — ${places.length} places (${cities} cities, ${landmarks} landmarks), ` +
      `${countries.size} countries, ${LANGUAGES.length} languages`,
  );
}

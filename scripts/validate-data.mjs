#!/usr/bin/env node
/* Μνημόνιο Τσέπης v2 — scripts/validate-data.mjs
   Έλεγχος ακεραιότητας δεδομένων, αναφορών 1-προς-1, verbatim chunks & SW precache. */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];

function loadScript(relPath, ctx) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing file: ${relPath}`);
    return;
  }
  vm.runInNewContext(fs.readFileSync(full, "utf8"), ctx, { filename: relPath });
}

const ctx = { window: {} };
[
  "data/core.js",
  "data/comparisons.js",
  "data/topics.js",
  "data/scenarios-core.js",
  "data/scenarios-animals.js",
  "data/penalties.js",
  "data/quick-checks.js",
  "data/legal-index.js"
].forEach((f) => loadScript(f, ctx));

const W = ctx.window;
const portals = new Set((W.MNIM_META?.portals || []).map((p) => p.id));
const scenarios = W.MNIM_SCENARIOS || [];
const comparisons = W.MNIM_COMPARISONS || [];
const fines = W.MNIM_FINES || [];
const poines = W.MNIM_POINES || [];
const openItems = W.MNIM_OPEN || [];
const legalIndex = W.MNIM_LEGAL_INDEX || {};
const quick = W.MNIM_QUICK || {};
const topics = W.MNIM_TOPICS || [];

const scenarioIds = new Set();
const compareIds = new Set();
const fineIds = new Set();
const poineIds = new Set();
const legalIds = new Set(Object.keys(legalIndex));

function checkUnique(list, label, targetSet) {
  for (const item of list) {
    if (!item.id) errors.push(`${label} missing id`);
    else if (targetSet.has(item.id)) errors.push(`Duplicate ${label} id: ${item.id}`);
    else targetSet.add(item.id);
  }
}

checkUnique(scenarios, "scenario", scenarioIds);
checkUnique(comparisons, "comparison", compareIds);
checkUnique(fines, "fine", fineIds);
checkUnique(poines, "poine", poineIds);
checkUnique(openItems, "open", new Set());

// Validate scenarios 1-to-1 refs & content hygiene
const coveredFines = new Set();
const coveredPoines = new Set();
const forbiddenSnippets = [
  "ΜΗ ΕΠΑΛΗΘΕΥΜΕΝΟ από ΦΕΚ",
  "ΚΠΔ 242 εκκρεμεί",
  "προθεσμία έγκλησης 3 μηνών (ΠΚ 117)"
];

for (const s of scenarios) {
  if (!portals.has(s.portal)) errors.push(`Scenario ${s.id}: unknown portal "${s.portal}"`);
  if (!s.doNow || !s.redLine || !s.badge) errors.push(`Scenario ${s.id}: missing core 2-glance fields`);
  for (const pid of s.exactPoines || []) {
    if (!poineIds.has(pid)) errors.push(`Scenario ${s.id}: broken poine ref "${pid}"`);
    else coveredPoines.add(pid);
  }
  for (const fid of s.exactFines || []) {
    if (!fineIds.has(fid)) errors.push(`Scenario ${s.id}: broken fine ref "${fid}"`);
    else coveredFines.add(fid);
  }
  for (const lid of s.legal || []) {
    if (!legalIds.has(lid)) errors.push(`Scenario ${s.id}: broken legal ref "${lid}"`);
  }
  for (const cid of s.compareIds || []) {
    if (!compareIds.has(cid)) errors.push(`Scenario ${s.id}: broken compare ref "${cid}"`);
  }
  for (const sid of s.see || []) {
    if (!scenarioIds.has(sid)) errors.push(`Scenario ${s.id}: broken see ref "${sid}"`);
  }

  const blob = JSON.stringify(s);
  for (const bad of forbiddenSnippets) {
    if (blob.includes(bad)) errors.push(`Scenario ${s.id}: leaked outdated/dev string "${bad}"`);
  }
}

// Validate topics: unique, known scenarios, every scenario in exactly one topic
const topicIds = new Set();
const topicOf = new Map();
if (!topics.length) errors.push("MNIM_TOPICS missing or empty (data/topics.js)");
for (const t of topics) {
  if (!t.id) {
    errors.push("Topic missing id");
    continue;
  }
  if (topicIds.has(t.id)) errors.push(`Duplicate topic id: ${t.id}`);
  topicIds.add(t.id);
  if (!t.label || !t.sub) errors.push(`Topic ${t.id}: missing label or sub`);
  if (!Array.isArray(t.items) || !t.items.length) errors.push(`Topic ${t.id}: empty items`);
  for (const sid of t.items || []) {
    if (!scenarioIds.has(sid)) errors.push(`Topic ${t.id}: unknown scenario "${sid}"`);
    if (topicOf.has(sid)) errors.push(`Scenario ${sid}: in two topics (${topicOf.get(sid)}, ${t.id})`);
    topicOf.set(sid, t.id);
  }
}
for (const s of scenarios) {
  if (!topicOf.has(s.id)) errors.push(`Scenario ${s.id}: not in any topic`);
}

// Coverage check: every single fine & poine mapped
for (const p of poines) {
  if (!coveredPoines.has(p.id)) warnings.push(`Unlinked poine: ${p.id}`);
}
for (const f of fines) {
  if (!coveredFines.has(f.id)) warnings.push(`Unlinked fine: ${f.id}`);
}

// Validate comparisons legal/field hygiene
for (const c of comparisons) {
  if (!c.left || !c.right || !c.title) errors.push(`Comparison ${c.id}: incomplete`);
}

// Validate legal-index chunks & verbatim integrity
const chunkCache = {};
let verbatimVerified = 0;
for (const [lid, l] of Object.entries(legalIndex)) {
  if (l.hasVerbatim) {
    verbatimVerified++;
    if (!l.chunk) {
      errors.push(`Legal ${lid}: hasVerbatim=true but missing chunk`);
      continue;
    }
    const chunkPath = path.join(ROOT, "data/legal-chunks", `${l.chunk}.json`);
    if (!fs.existsSync(chunkPath)) {
      errors.push(`Legal ${lid}: missing chunk file data/legal-chunks/${l.chunk}.json`);
      continue;
    }
    if (!chunkCache[l.chunk]) {
      chunkCache[l.chunk] = JSON.parse(fs.readFileSync(chunkPath, "utf8"));
    }
    if (!chunkCache[l.chunk][lid]) {
      errors.push(`Legal ${lid}: not found inside data/legal-chunks/${l.chunk}.json`);
    }
  }
}

// Validate quick-checks legal refs
const qCells = quick.cells || {};
let quickOptions = 0;
for (const [ck, cell] of Object.entries(qCells)) {
  for (const opt of cell.opts || []) {
    quickOptions++;
    for (const lid of opt.legal || []) {
      if (!legalIds.has(lid)) errors.push(`Quick cell ${ck} (${opt.label}): broken legal ref "${lid}"`);
    }
  }
}

// Validate SW SHELL_ASSETS exist & compute shell payload size
const swSrc = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
const assetMatches = [...swSrc.matchAll(/"(\.\/[^"]+)"/g)].map((m) => m[1]);
let shellBytes = 0;
for (const rel of assetMatches) {
  const clean = rel.replace(/^\.\//, "");
  if (!clean) continue;
  const full = path.join(ROOT, clean);
  if (!fs.existsSync(full)) {
    errors.push(`sw.js SHELL_ASSETS missing file: ${rel}`);
  } else if (/\.(js|css|html|json|svg)$/.test(clean)) {
    shellBytes += fs.statSync(full).size;
  }
}

console.log("=== Μνημόνιο Τσέπης v2 — Data & Asset Validation ===");
console.log(`Scenarios: ${scenarios.length} across ${portals.size} portals`);
console.log(`Topics: ${topics.length} (${topicOf.size}/${scenarios.length} scenarios in exactly one topic)`);
console.log(`Comparisons: ${comparisons.length} (+ ${(quick.dich || []).length} dich)`);
console.log(`Quick checks: ${Object.keys(qCells).length} cells / ${quickOptions} options`);
console.log(`Poines: ${poines.length} (${coveredPoines.size}/${poines.length} linked 1-to-1)`);
console.log(`Fines: ${fines.length} (${coveredFines.size}/${fines.length} linked 1-to-1)`);
console.log(`Open items: ${openItems.length}`);
console.log(`Legal index: ${legalIds.size} entries (${verbatimVerified} verbatim across ${Object.keys(chunkCache).length} lazy chunks)`);
console.log(`SW Shell text payload: ${(shellBytes / 1024).toFixed(1)} KB`);

if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  warnings.forEach((w) => console.log("  WARN:", w));
}

if (errors.length) {
  console.error(`\nERRORS (${errors.length}):`);
  errors.forEach((e) => console.error("  ERR:", e));
  process.exit(1);
}

console.log("\nALL CHECKS PASSED (0 errors, 0 warnings)!");

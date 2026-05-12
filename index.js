#!/usr/bin/env node
/**
 * index.js — Entry point for the RISC-V Instruction Set Explorer
 *
 * Usage:
 *   node index.js [options]
 *
 * Options:
 *   --json-path <path>     Path to instr_dict.json (default: ./data/instr_dict.json)
 *   --manual-src <path>    Path to riscv-isa-manual/src/ (default: ./data/riscv-isa-manual/src)
 *   --tier1                Run only Tier 1 (parsing)
 *   --tier2                Run only Tier 2 (cross-reference)
 *   --tier3                Run only Tier 3 (graph)
 *   --dot-out <path>       Write DOT graph to file (default: ./output/sharing_graph.dot)
 *   --help                 Show this help
 *
 * If no tier flag is given, all tiers run in sequence.
 */

'use strict';

const path = require('path');
const fs   = require('fs');
const { loadInstrDict, groupByExtension, findMultiExtensionInstructions,
        printSummaryTable, printMultiExtensionReport } = require('./src/parser');
const { crossReference, printCrossRefReport }          = require('./src/crossref');
const { buildEdgeList, printTextGraph,
        generateDotGraph, writeDotFile }               = require('./src/graph');

// ─────────────────────── CLI parsing ───────────────────────

const args = process.argv.slice(2);
function getArg(flag) {
  const i = args.indexOf(flag);
  return i !== -1 && i + 1 < args.length ? args[i + 1] : null;
}
const hasFlag = f => args.includes(f);

if (hasFlag('--help')) {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n')
    .filter(l => l.startsWith(' *'))
    .map(l => l.replace(/^ \* ?/, ''))
    .join('\n'));
  process.exit(0);
}

const jsonPath   = getArg('--json-path')  || path.join(__dirname, 'data', 'instr_dict.json');
const manualSrc  = getArg('--manual-src') || path.join(__dirname, 'data', 'riscv-isa-manual', 'src');
const dotOut     = getArg('--dot-out')    || path.join(__dirname, 'output', 'sharing_graph.dot');

const runAll   = !hasFlag('--tier1') && !hasFlag('--tier2') && !hasFlag('--tier3');
const runTier1 = runAll || hasFlag('--tier1');
const runTier2 = runAll || hasFlag('--tier2');
const runTier3 = runAll || hasFlag('--tier3');

// ─────────────────────── Main ───────────────────────

console.log('\n╔══════════════════════════════════════════════════════════════╗');
console.log('║     RISC-V Instruction Set Explorer — Mentorship Challenge  ║');
console.log('╚══════════════════════════════════════════════════════════════╝\n');

// 1. Load instr_dict.json (needed by all tiers)
console.log(`  Loading: ${jsonPath}`);
let instrDict;
try {
  instrDict = loadInstrDict(jsonPath);
} catch (err) {
  console.error(`\n  ERROR: ${err.message}\n`);
  process.exit(1);
}
console.log(`  Loaded ${Object.keys(instrDict).length} instructions.\n`);

// ── TIER 1 ──────────────────────────────────────────────────
if (runTier1) {
  console.log('──────────── TIER 1: Instruction Set Parsing ────────────\n');
  const grouped = groupByExtension(instrDict);
  printSummaryTable(grouped);
  const multi = findMultiExtensionInstructions(instrDict);
  printMultiExtensionReport(multi);
}

// ── TIER 2 ──────────────────────────────────────────────────
if (runTier2) {
  console.log('──────────── TIER 2: Cross-Reference with ISA Manual ────\n');
  if (!fs.existsSync(manualSrc)) {
    console.warn(`  [WARN] ISA manual src not found at: ${manualSrc}`);
    console.warn('  Run: node scripts/fetch_manual.js  to download it automatically.\n');
  } else {
    const result = crossReference(instrDict, manualSrc);
    printCrossRefReport(result);
  }
}

// ── TIER 3 ──────────────────────────────────────────────────
if (runTier3) {
  console.log('──────────── TIER 3: Extension Sharing Graph ────────────\n');
  const edges = buildEdgeList(instrDict);
  printTextGraph(edges);

  // Write DOT file
  fs.mkdirSync(path.dirname(dotOut), { recursive: true });
  const dot = generateDotGraph(edges);
  writeDotFile(dot, dotOut);
}

console.log('  Done.\n');

/**
 * parser.js
 * Tier 1 — Instruction Set Parsing
 *
 * Reads instr_dict.json, groups instructions by extension tag,
 * prints a summary table, and identifies multi-extension instructions.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ──────────────────────────────────────────────
// 1. Load the instruction dictionary
// ──────────────────────────────────────────────

/**
 * Loads and validates instr_dict.json from the given path.
 * @param {string} filePath  Absolute or relative path to instr_dict.json
 * @returns {Object}  Parsed JSON object
 */
function loadInstrDict(filePath) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`instr_dict.json not found at: ${resolved}`);
  }
  const raw = fs.readFileSync(resolved, 'utf8');
  const data = JSON.parse(raw);
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Expected instr_dict.json to be a JSON object at the root level.');
  }
  return data;
}

// ──────────────────────────────────────────────
// 2. Group instructions by extension tag
// ──────────────────────────────────────────────

/**
 * Groups instruction entries by their extension tag(s).
 * An instruction that belongs to N extensions is counted in each.
 *
 * @param {Object} instrDict  The raw instruction dictionary
 * @returns {Map<string, string[]>}  extension → [mnemonic, ...]
 */
function groupByExtension(instrDict) {
  const map = new Map();

  for (const [mnemonic, entry] of Object.entries(instrDict)) {
    // Defensive: some entries may lack an `extension` field
    const extensions = Array.isArray(entry.extension) ? entry.extension : [];
    for (const ext of extensions) {
      if (!map.has(ext)) map.set(ext, []);
      map.get(ext).push(mnemonic);
    }
  }

  // Sort each list alphabetically for deterministic output
  for (const [ext, mnemonics] of map) {
    map.set(ext, mnemonics.sort());
  }

  return map;
}

// ──────────────────────────────────────────────
// 3. Identify multi-extension instructions
// ──────────────────────────────────────────────

/**
 * Returns instructions that belong to more than one extension tag.
 *
 * @param {Object} instrDict  The raw instruction dictionary
 * @returns {Array<{mnemonic: string, extensions: string[]}>}
 */
function findMultiExtensionInstructions(instrDict) {
  const results = [];
  for (const [mnemonic, entry] of Object.entries(instrDict)) {
    const extensions = Array.isArray(entry.extension) ? entry.extension : [];
    if (extensions.length > 1) {
      results.push({ mnemonic, extensions: [...extensions].sort() });
    }
  }
  return results.sort((a, b) => a.mnemonic.localeCompare(b.mnemonic));
}

// ──────────────────────────────────────────────
// 4. Pretty-print the summary table
// ──────────────────────────────────────────────

/**
 * Prints a formatted summary table to stdout.
 * Each row: extension | count | example mnemonic
 *
 * @param {Map<string, string[]>} groupedMap
 */
function printSummaryTable(groupedMap) {
  const COL_EXT   = 30;
  const COL_COUNT = 12;
  const COL_EX    = 24;

  const line = '─'.repeat(COL_EXT + COL_COUNT + COL_EX + 10);

  console.log('\n' + '='.repeat(line.length));
  console.log(' RISC-V Extension Summary (Tier 1)');
  console.log('='.repeat(line.length));
  console.log(
    padR('Extension Tag', COL_EXT) +
    padL('Instructions', COL_COUNT) +
    '   ' +
    padR('Example Mnemonic', COL_EX)
  );
  console.log(line);

  // Sort extensions alphabetically
  const sorted = [...groupedMap.entries()].sort(([a], [b]) => a.localeCompare(b));
  for (const [ext, mnemonics] of sorted) {
    const example = mnemonics[0].toUpperCase();
    console.log(
      padR(ext, COL_EXT) +
      padL(String(mnemonics.length), COL_COUNT) +
      '   ' +
      padR(example, COL_EX)
    );
  }

  console.log(line);
  console.log(
    padR(`TOTAL — ${sorted.length} extensions`, COL_EXT + COL_COUNT + 3 + COL_EX)
  );
  console.log('='.repeat(line.length) + '\n');
}

/**
 * Prints instructions that appear in multiple extensions.
 *
 * @param {Array<{mnemonic: string, extensions: string[]}>} multiList
 */
function printMultiExtensionReport(multiList) {
  const line = '─'.repeat(80);

  console.log('='.repeat(80));
  console.log(' Instructions Belonging to Multiple Extensions');
  console.log('='.repeat(80));

  if (multiList.length === 0) {
    console.log('  (none found)\n');
    return;
  }

  for (const { mnemonic, extensions } of multiList) {
    console.log(`  ${mnemonic.toUpperCase().padEnd(24)}  →  ${extensions.join(', ')}`);
  }

  console.log(line);
  console.log(`  Total: ${multiList.length} instruction(s) in multiple extensions\n`);
}

// ──────────────────────────────────────────────
// 5. Utility helpers
// ──────────────────────────────────────────────

function padR(str, len) { return String(str).padEnd(len); }
function padL(str, len) { return String(str).padStart(len); }

// ──────────────────────────────────────────────
// 6. Public API
// ──────────────────────────────────────────────

module.exports = {
  loadInstrDict,
  groupByExtension,
  findMultiExtensionInstructions,
  printSummaryTable,
  printMultiExtensionReport,
};

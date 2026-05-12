/**
 * crossref.js
 * Tier 2 — Cross-Reference with the ISA Manual
 *
 * Scans the official RISC-V ISA manual AsciiDoc sources (src/) and
 * cross-references extension names against those found in instr_dict.json.
 *
 * Normalization strategy:
 *   instr_dict.json uses:  rv_zba, rv64_zba, rv32_zknd, rv_i, rv64_i, …
 *   ISA manual uses:       Zba, Zicsr, M, F, …
 *
 *   We strip the leading "rv_", "rv64_", "rv32_" prefix and lowercase
 *   everything, then compare. e.g.:
 *     rv64_zba  → zba
 *     Zba       → zba
 *     rv_i      → i
 *     M         → m
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ──────────────────────────────────────────────
// 1. Normalization
// ──────────────────────────────────────────────

/**
 * Normalize an extension tag from instr_dict.json.
 * Strips "rv_", "rv32_", "rv64_" prefixes and lowercases.
 *
 * @param {string} tag
 * @returns {string}
 */
function normalizeJsonTag(tag) {
  return tag
    .replace(/^rv(32|64)?_/, '')
    .toLowerCase()
    .trim();
}

/**
 * Normalize an extension name found in the ISA manual.
 * Lowercases and strips whitespace only (manual names are already short).
 *
 * @param {string} name
 * @returns {string}
 */
function normalizeManualName(name) {
  return name.toLowerCase().trim();
}

// ──────────────────────────────────────────────
// 2. Extract unique normalized extension tags from instr_dict
// ──────────────────────────────────────────────

/**
 * Extracts unique raw extension tags from the instruction dictionary.
 *
 * @param {Object} instrDict
 * @returns {Set<string>}  Set of raw extension tags (e.g. "rv64_zba")
 */
function extractJsonExtensions(instrDict) {
  const raw = new Set();
  for (const entry of Object.values(instrDict)) {
    if (Array.isArray(entry.extension)) {
      for (const ext of entry.extension) raw.add(ext);
    }
  }
  return raw;
}

// ──────────────────────────────────────────────
// 3. Scan ISA Manual AsciiDoc sources
// ──────────────────────────────────────────────

/**
 * Regex patterns that capture extension references in AsciiDoc prose.
 * We look for common patterns such as:
 *   "Zba extension", "Zicsr", "the M extension", "_Zba_", etc.
 *
 * The pattern intentionally captures both single-letter extensions (M, F, D…)
 * and Z-extensions (Zba, Zbb, Zicsr, …).
 */
const EXTENSION_PATTERNS = [
  // Explicit "Xxx extension" or "Xxx Extension"
  /\b([A-Z][a-z][a-z0-9_]*|[A-Z])\s+[Ee]xtension\b/g,
  // _Xxx_ (AsciiDoc italic markup)
  /_([A-Z][a-z][a-z0-9_]*|[A-Z])_/g,
  // `Xxx` (inline code)
  /`([A-Z][a-z][a-z0-9_]*|[A-Z])`/g,
  // "ISA M", "ISA F" standalone uppercase extension letters
  /\b(RV(?:32|64)?[IMAFDQLCBJTPVNSHE]+)\b/g,
];

/**
 * Extract individual extension letters from a combined spec string like
 * "RV32IMAFDC".  Returns an array of normalized single letters.
 *
 * @param {string} combined  e.g. "RV32IMAFDC"
 * @returns {string[]}
 */
function splitCombinedSpec(combined) {
  // Strip leading "RV32" or "RV64" or "RV"
  const letters = combined.replace(/^RV(?:32|64)?/, '');
  return letters.split('').map(l => l.toLowerCase());
}

/**
 * Recursively find all *.adoc files under a directory.
 *
 * @param {string} dir
 * @returns {string[]}
 */
function findAdocFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findAdocFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.adoc')) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Scan all AsciiDoc files and return the set of normalized extension names
 * found in the manual.
 *
 * @param {string} manualSrcDir  Path to the `src/` directory of the ISA manual
 * @returns {Set<string>}  Normalized extension names (lowercase, e.g. "zba", "m")
 */
function scanManualExtensions(manualSrcDir) {
  const found = new Set();
  const adocFiles = findAdocFiles(manualSrcDir);

  if (adocFiles.length === 0) {
    console.warn(`  [WARN] No .adoc files found in: ${manualSrcDir}`);
  }

  for (const filePath of adocFiles) {
    const text = fs.readFileSync(filePath, 'utf8');

    for (const pattern of EXTENSION_PATTERNS) {
      pattern.lastIndex = 0; // reset for reuse
      let m;
      while ((m = pattern.exec(text)) !== null) {
        const capture = m[1];
        // Handle combined specs like RV32IMAFDC
        if (/^RV/i.test(capture)) {
          for (const letter of splitCombinedSpec(capture)) {
            if (letter) found.add(letter);
          }
        } else {
          found.add(normalizeManualName(capture));
        }
      }
    }
  }

  return found;
}

// ──────────────────────────────────────────────
// 4. Cross-reference and report
// ──────────────────────────────────────────────

/**
 * Cross-references extensions from instr_dict.json vs the ISA manual.
 *
 * @param {Object} instrDict       Parsed instruction dictionary
 * @param {string} manualSrcDir    Path to manual's src/ directory
 * @returns {{
 *   matched: string[],
 *   jsonOnly: string[],
 *   manualOnly: string[],
 *   jsonNormToRaw: Map<string, string[]>,
 *   manualExtensions: Set<string>
 * }}
 */
function crossReference(instrDict, manualSrcDir) {
  const rawJsonTags = extractJsonExtensions(instrDict);

  // Build normalized → raw[] map (multiple raw tags can collapse to one norm)
  const jsonNormToRaw = new Map();
  for (const raw of rawJsonTags) {
    const norm = normalizeJsonTag(raw);
    if (!jsonNormToRaw.has(norm)) jsonNormToRaw.set(norm, []);
    jsonNormToRaw.get(norm).push(raw);
  }

  const manualExtensions = scanManualExtensions(manualSrcDir);

  const jsonNorms   = new Set(jsonNormToRaw.keys());
  const matched     = [...jsonNorms].filter(n => manualExtensions.has(n)).sort();
  const jsonOnly    = [...jsonNorms].filter(n => !manualExtensions.has(n)).sort();
  const manualOnly  = [...manualExtensions].filter(n => !jsonNorms.has(n)).sort();

  return { matched, jsonOnly, manualOnly, jsonNormToRaw, manualExtensions };
}

// ──────────────────────────────────────────────
// 5. Pretty-print the cross-reference report
// ──────────────────────────────────────────────

/**
 * Prints the Tier 2 cross-reference report to stdout.
 *
 * @param {{
 *   matched: string[],
 *   jsonOnly: string[],
 *   manualOnly: string[],
 *   jsonNormToRaw: Map<string, string[]>,
 *   manualExtensions: Set<string>
 * }} result
 */
function printCrossRefReport(result) {
  const { matched, jsonOnly, manualOnly, jsonNormToRaw } = result;
  const LINE = '='.repeat(72);
  const line = '─'.repeat(72);

  console.log('\n' + LINE);
  console.log(' Tier 2 — ISA Manual Cross-Reference Report');
  console.log(LINE);

  // Summary counts
  console.log(`\n  Matched (in both)      : ${matched.length}`);
  console.log(`  JSON only              : ${jsonOnly.length}`);
  console.log(`  Manual only            : ${manualOnly.length}`);
  console.log(`\n  Summary: ${matched.length} matched, ${jsonOnly.length} in JSON only, ${manualOnly.length} in manual only\n`);

  // Matched
  console.log(line);
  console.log('  Extensions found in BOTH instr_dict.json AND the ISA manual:');
  console.log(line);
  if (matched.length === 0) {
    console.log('  (none)');
  } else {
    for (const norm of matched) {
      const rawList = jsonNormToRaw.get(norm) || [];
      console.log(`    ${norm.padEnd(20)}  (JSON tags: ${rawList.join(', ')})`);
    }
  }

  // JSON only
  console.log('\n' + line);
  console.log('  Extensions in instr_dict.json but NOT mentioned in the ISA manual:');
  console.log(line);
  if (jsonOnly.length === 0) {
    console.log('  (none)');
  } else {
    for (const norm of jsonOnly) {
      const rawList = jsonNormToRaw.get(norm) || [];
      console.log(`    ${norm.padEnd(20)}  (JSON tags: ${rawList.join(', ')})`);
    }
  }

  // Manual only
  console.log('\n' + line);
  console.log('  Extensions mentioned in the ISA manual but NOT in instr_dict.json:');
  console.log(line);
  if (manualOnly.length === 0) {
    console.log('  (none)');
  } else {
    for (const norm of manualOnly) {
      console.log(`    ${norm}`);
    }
  }

  console.log('\n' + LINE + '\n');
}

// ──────────────────────────────────────────────
// 6. Public API
// ──────────────────────────────────────────────

module.exports = {
  normalizeJsonTag,
  normalizeManualName,
  extractJsonExtensions,
  scanManualExtensions,
  crossReference,
  printCrossRefReport,
  findAdocFiles,
};

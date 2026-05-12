#!/usr/bin/env node
/**
 * scripts/fetch_data.js
 *
 * Downloads instr_dict.json from rpsene/riscv-extensions-landscape and
 * shallow-clones the RISC-V ISA manual repository so Tier 2 can scan it.
 *
 * Usage: node scripts/fetch_data.js
 */

'use strict';

const https      = require('https');
const fs         = require('fs');
const path       = require('path');
const { execSync } = require('child_process');

const DATA_DIR   = path.join(__dirname, '..', 'data');
const JSON_URL   = 'https://raw.githubusercontent.com/rpsene/riscv-extensions-landscape/main/src/instr_dict.json';
const JSON_DEST  = path.join(DATA_DIR, 'instr_dict.json');
const MANUAL_URL = 'https://github.com/riscv/riscv-isa-manual.git';
const MANUAL_DIR = path.join(DATA_DIR, 'riscv-isa-manual');

fs.mkdirSync(DATA_DIR, { recursive: true });

// ─── Download instr_dict.json ───────────────────────────────
function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, res => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        file.close();
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      }
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(); });
    }).on('error', err => { fs.unlink(dest, () => {}); reject(err); });
  });
}

(async () => {
  // Step 1 — Download instr_dict.json
  if (fs.existsSync(JSON_DEST)) {
    console.log(`  instr_dict.json already present — skipping download.`);
  } else {
    process.stdout.write('  Downloading instr_dict.json … ');
    await download(JSON_URL, JSON_DEST);
    console.log('done.');
  }

  // Step 2 — Shallow clone the ISA manual
  if (fs.existsSync(MANUAL_DIR)) {
    console.log('  riscv-isa-manual already present — skipping clone.');
  } else {
    console.log('  Cloning riscv-isa-manual (shallow) …');
    execSync(`git clone --depth 1 ${MANUAL_URL} "${MANUAL_DIR}"`, { stdio: 'inherit' });
    console.log('  Clone complete.');
  }

  console.log('\n  All data ready. Run: node index.js\n');
})().catch(err => {
  console.error(`\n  ERROR: ${err.message}\n`);
  process.exit(1);
});

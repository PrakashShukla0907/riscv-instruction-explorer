/**
 * tests/crossref.test.js
 * Unit tests — Tier 2 (crossref.js)
 */

'use strict';

const assert = require('assert');
const path   = require('path');
const os     = require('os');
const fs     = require('fs');
const {
  normalizeJsonTag,
  normalizeManualName,
  extractJsonExtensions,
  scanManualExtensions,
  crossReference,
} = require('../src/crossref');

let passed = 0, failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓  ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ✗  ${name}`);
    console.log(`       ${err.message}`);
    failed++;
  }
}

// ── normalizeJsonTag ─────────────────────────────────────────

console.log('\n  normalizeJsonTag()');

test('strips rv_ prefix', () => {
  assert.strictEqual(normalizeJsonTag('rv_i'), 'i');
  assert.strictEqual(normalizeJsonTag('rv_zba'), 'zba');
});

test('strips rv64_ prefix', () => {
  assert.strictEqual(normalizeJsonTag('rv64_zba'), 'zba');
  assert.strictEqual(normalizeJsonTag('rv64_zknd'), 'zknd');
});

test('strips rv32_ prefix', () => {
  assert.strictEqual(normalizeJsonTag('rv32_zkne'), 'zkne');
});

test('lowercases result', () => {
  assert.strictEqual(normalizeJsonTag('rv_Zba'), 'zba');
});

test('handles already-normalized names', () => {
  assert.strictEqual(normalizeJsonTag('m'), 'm');
});

// ── normalizeManualName ──────────────────────────────────────

console.log('\n  normalizeManualName()');

test('lowercases', () => {
  assert.strictEqual(normalizeManualName('Zba'), 'zba');
  assert.strictEqual(normalizeManualName('M'), 'm');
});

test('trims whitespace', () => {
  assert.strictEqual(normalizeManualName('  Zicsr '), 'zicsr');
});

// ── extractJsonExtensions ────────────────────────────────────

console.log('\n  extractJsonExtensions()');

const DICT = {
  add:       { extension: ['rv_i'] },
  addw:      { extension: ['rv64_i'] },
  aes64ks1i: { extension: ['rv64_zknd', 'rv64_zkn', 'rv64_zkne', 'rv64_zk'] },
  mystery:   {},
};

test('extracts all unique raw tags', () => {
  const tags = extractJsonExtensions(DICT);
  assert.ok(tags.has('rv_i'));
  assert.ok(tags.has('rv64_i'));
  assert.ok(tags.has('rv64_zknd'));
  assert.ok(tags.has('rv64_zk'));
});

test('ignores entries without extension', () => {
  const tags = extractJsonExtensions(DICT);
  assert.strictEqual([...tags].filter(t => t === undefined).length, 0);
});

test('returns empty set for empty dict', () => {
  assert.strictEqual(extractJsonExtensions({}).size, 0);
});

// ── scanManualExtensions ─────────────────────────────────────

console.log('\n  scanManualExtensions()');

function makeTmpManual(content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isa-'));
  fs.writeFileSync(path.join(dir, 'test.adoc'), content, 'utf8');
  return dir;
}

test('detects "Zba extension" pattern', () => {
  const dir = makeTmpManual('The Zba extension provides...');
  const found = scanManualExtensions(dir);
  assert.ok(found.has('zba'), `Expected zba, got: ${[...found].join(', ')}`);
  fs.rmSync(dir, { recursive: true });
});

test('detects _Zbb_ italic pattern', () => {
  const dir = makeTmpManual('The _Zbb_ extension defines...');
  const found = scanManualExtensions(dir);
  assert.ok(found.has('zbb'));
  fs.rmSync(dir, { recursive: true });
});

test('detects `Zicsr` code pattern', () => {
  const dir = makeTmpManual('Use `Zicsr` for CSR instructions.');
  const found = scanManualExtensions(dir);
  assert.ok(found.has('zicsr'));
  fs.rmSync(dir, { recursive: true });
});

test('detects combined RV32IMAFDC spec', () => {
  const dir = makeTmpManual('Compliant with RV32IMAFDC.');
  const found = scanManualExtensions(dir);
  assert.ok(found.has('i'), `Expected i in: ${[...found].join(', ')}`);
  assert.ok(found.has('m'));
  assert.ok(found.has('f'));
  fs.rmSync(dir, { recursive: true });
});

test('returns empty set for empty directory', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isa-empty-'));
  const found = scanManualExtensions(dir);
  assert.strictEqual(found.size, 0);
  fs.rmSync(dir, { recursive: true });
});

// ── crossReference ───────────────────────────────────────────

console.log('\n  crossReference()');

test('correctly partitions matched / jsonOnly / manualOnly', () => {
  const dict = { add: { extension: ['rv_i'] }, custom: { extension: ['rv_zcustom'] } };
  const dir  = makeTmpManual('The I extension. See also _Zbb_ extension usage.');
  const res  = crossReference(dict, dir);

  assert.ok(res.matched.includes('i'),        'i should be matched');
  assert.ok(res.jsonOnly.includes('zcustom'), 'zcustom should be json-only');
  assert.ok(res.manualOnly.includes('zbb'),   'zbb should be manual-only');
  fs.rmSync(dir, { recursive: true });
});

// ─── Summary ─────────────────────────────────────────────────

console.log(`\n  Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

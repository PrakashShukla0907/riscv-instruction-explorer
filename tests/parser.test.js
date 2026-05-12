/**
 * tests/parser.test.js
 * Unit tests — Tier 1 (parser.js)
 *
 * Run with: npm test
 */

'use strict';

const assert = require('assert');
const path   = require('path');
const fs     = require('fs');
const { loadInstrDict, groupByExtension, findMultiExtensionInstructions } = require('../src/parser');

// ─── Fixtures ────────────────────────────────────────────────

const FIXTURE_SIMPLE = {
  add: {
    encoding: '0000000----------000-----0110011',
    variable_fields: ['rd', 'rs1', 'rs2'],
    extension: ['rv_i'],
    match: '0x33',
    mask: '0xfe00707f',
  },
  addi: {
    encoding: '-----------------000-----0010011',
    variable_fields: ['rd', 'rs1', 'imm12'],
    extension: ['rv_i'],
    match: '0x13',
    mask: '0x707f',
  },
  addiw: {
    encoding: '-----------------000-----0011011',
    variable_fields: ['rd', 'rs1', 'imm12'],
    extension: ['rv64_i'],
    match: '0x1b',
    mask: '0x707f',
  },
  // Multi-extension instruction
  aes64ks1i: {
    encoding: '00110001---------001-----0010011',
    variable_fields: ['rd', 'rs1', 'rnum'],
    extension: ['rv64_zknd', 'rv64_zkn', 'rv64_zkne', 'rv64_zk'],
    match: '0x31001013',
    mask: '0xff00707f',
  },
};

const FIXTURE_EMPTY = {};
const FIXTURE_NO_EXT = {
  mystery: { encoding: '0000000', variable_fields: [] },
};

// ─── Tests ───────────────────────────────────────────────────

let passed = 0;
let failed = 0;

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

// ── groupByExtension ─────────────────────────────────────────

console.log('\n  groupByExtension()');

test('groups rv_i instructions correctly', () => {
  const map = groupByExtension(FIXTURE_SIMPLE);
  assert.ok(map.has('rv_i'), 'rv_i should exist');
  assert.deepStrictEqual(map.get('rv_i'), ['add', 'addi'], 'rv_i mnemonics should be sorted');
});

test('groups rv64_i instruction correctly', () => {
  const map = groupByExtension(FIXTURE_SIMPLE);
  assert.ok(map.has('rv64_i'), 'rv64_i should exist');
  assert.deepStrictEqual(map.get('rv64_i'), ['addiw']);
});

test('handles multi-extension instruction (aes64ks1i)', () => {
  const map = groupByExtension(FIXTURE_SIMPLE);
  for (const ext of ['rv64_zknd', 'rv64_zkn', 'rv64_zkne', 'rv64_zk']) {
    assert.ok(map.has(ext), `${ext} should exist`);
    assert.ok(map.get(ext).includes('aes64ks1i'), `aes64ks1i missing from ${ext}`);
  }
});

test('returns empty map for empty input', () => {
  const map = groupByExtension(FIXTURE_EMPTY);
  assert.strictEqual(map.size, 0);
});

test('skips entries without extension field', () => {
  const map = groupByExtension(FIXTURE_NO_EXT);
  assert.strictEqual(map.size, 0, 'should produce no extensions');
});

test('mnemonics within each extension are sorted alphabetically', () => {
  const map = groupByExtension(FIXTURE_SIMPLE);
  const rv_i = map.get('rv_i');
  const sorted = [...rv_i].sort();
  assert.deepStrictEqual(rv_i, sorted, 'mnemonics should be sorted');
});

// ── findMultiExtensionInstructions ───────────────────────────

console.log('\n  findMultiExtensionInstructions()');

test('identifies aes64ks1i as multi-extension', () => {
  const multi = findMultiExtensionInstructions(FIXTURE_SIMPLE);
  assert.strictEqual(multi.length, 1);
  assert.strictEqual(multi[0].mnemonic, 'aes64ks1i');
  assert.strictEqual(multi[0].extensions.length, 4);
});

test('returns empty for single-extension-only dict', () => {
  const dict = { add: { extension: ['rv_i'] } };
  const multi = findMultiExtensionInstructions(dict);
  assert.strictEqual(multi.length, 0);
});

test('returns sorted extensions per instruction', () => {
  const multi = findMultiExtensionInstructions(FIXTURE_SIMPLE);
  const exts = multi[0].extensions;
  assert.deepStrictEqual(exts, [...exts].sort());
});

test('returns empty for empty dict', () => {
  assert.strictEqual(findMultiExtensionInstructions(FIXTURE_EMPTY).length, 0);
});

// ── loadInstrDict ────────────────────────────────────────────

console.log('\n  loadInstrDict()');

test('throws on missing file', () => {
  assert.throws(() => loadInstrDict('/nonexistent/path.json'), /not found/);
});

test('throws on non-array/object root', () => {
  const tmp = path.join(require('os').tmpdir(), '_test_instr_dict.json');
  fs.writeFileSync(tmp, JSON.stringify([1, 2, 3]));
  assert.throws(() => loadInstrDict(tmp), /Expected/);
  fs.unlinkSync(tmp);
});

test('loads the real instr_dict.json if present', () => {
  const realPath = path.join(__dirname, '..', 'data', 'instr_dict.json');
  if (!fs.existsSync(realPath)) {
    console.log('       (skipped — run node scripts/fetch_data.js first)');
    return;
  }
  const dict = loadInstrDict(realPath);
  assert.ok(Object.keys(dict).length > 100, 'should have many instructions');
});

// ─── Summary ─────────────────────────────────────────────────

console.log(`\n  Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

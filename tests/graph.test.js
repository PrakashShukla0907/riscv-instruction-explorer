/**
 * tests/graph.test.js
 * Unit tests — Tier 3 (graph.js)
 */

'use strict';

const assert = require('assert');
const { buildSharingGraph, buildEdgeList, generateDotGraph } = require('../src/graph');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ✓  ${name}`); passed++; }
  catch (err) { console.log(`  ✗  ${name}\n       ${err.message}`); failed++; }
}

const DICT = {
  shared_ab: { extension: ['rv_a', 'rv_b'] },
  shared_ac: { extension: ['rv_a', 'rv_c'] },
  only_b:    { extension: ['rv_b'] },
  multi:     { extension: ['rv_a', 'rv_b', 'rv_c'] },
};

console.log('\n  buildSharingGraph()');

test('connects extensions sharing an instruction', () => {
  const g = buildSharingGraph(DICT);
  assert.ok(g.has('rv_a'));
  assert.ok(g.get('rv_a').has('rv_b'));
  assert.ok(g.get('rv_a').has('rv_c'));
  assert.ok(g.get('rv_b').has('rv_a'));
});

test('does not include self-edges', () => {
  const g = buildSharingGraph(DICT);
  for (const [k, v] of g) assert.ok(!v.has(k), `${k} should not have self-edge`);
});

test('single-extension instructions do not create nodes', () => {
  const d   = { lone: { extension: ['rv_x'] } };
  const g   = buildSharingGraph(d);
  assert.strictEqual(g.size, 0);
});

console.log('\n  buildEdgeList()');

test('produces correct number of edges for 3-way shared instruction', () => {
  const d = { m: { extension: ['rv_a', 'rv_b', 'rv_c'] } };
  const e = buildEdgeList(d);
  assert.strictEqual(e.length, 3, 'C(3,2)=3 pairs expected');
});

test('edge keys are sorted (a < b lexicographically)', () => {
  const edges = buildEdgeList(DICT);
  for (const { a, b } of edges) {
    assert.ok(a <= b, `expected a <= b, got ${a} > ${b}`);
  }
});

test('edge shared list is sorted', () => {
  const edges = buildEdgeList(DICT);
  for (const { shared } of edges) {
    assert.deepStrictEqual(shared, [...shared].sort());
  }
});

test('merges duplicate edges from different instructions', () => {
  const d = {
    inst1: { extension: ['rv_a', 'rv_b'] },
    inst2: { extension: ['rv_a', 'rv_b'] },
  };
  const edges = buildEdgeList(d);
  assert.strictEqual(edges.length, 1);
  assert.strictEqual(edges[0].shared.length, 2);
});

console.log('\n  generateDotGraph()');

test('output contains "graph" keyword', () => {
  const dot = generateDotGraph([{ a: 'rv_a', b: 'rv_b', shared: ['add'] }]);
  assert.ok(dot.includes('graph '), 'should be an undirected graph');
});

test('output contains both node and edge definitions', () => {
  const dot = generateDotGraph([{ a: 'rv_a', b: 'rv_b', shared: ['add', 'sub'] }]);
  assert.ok(dot.includes('"rv_a"'));
  assert.ok(dot.includes('"rv_b"'));
  assert.ok(dot.includes('label="2"'));
});

test('handles empty edge list', () => {
  const dot = generateDotGraph([]);
  assert.ok(dot.includes('graph riscv_sharing'));
  assert.ok(dot.includes('}'));
});

console.log(`\n  Results: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);

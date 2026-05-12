#!/usr/bin/env node
/**
 * tests/run_all.js
 * Test runner — executes all test files and prints a combined summary.
 */
'use strict';

const { execSync } = require('child_process');
const path = require('path');

const suites = [
  'parser.test.js',
  'crossref.test.js',
  'graph.test.js',
];

const LINE = '═'.repeat(60);
console.log('\n' + LINE);
console.log('  RISC-V Instruction Explorer — Test Suite');
console.log(LINE);

let allPassed = true;

for (const suite of suites) {
  const fullPath = path.join(__dirname, suite);
  console.log(`\n▶ Running ${suite}`);
  console.log('─'.repeat(60));
  try {
    execSync(`node "${fullPath}"`, { stdio: 'inherit' });
  } catch {
    allPassed = false;
  }
}

console.log('\n' + LINE);
if (allPassed) {
  console.log('  All test suites passed! ✓');
} else {
  console.log('  Some tests FAILED. See output above. ✗');
  process.exit(1);
}
console.log(LINE + '\n');

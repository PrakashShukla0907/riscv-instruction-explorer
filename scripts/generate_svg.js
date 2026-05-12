#!/usr/bin/env node
/**
 * scripts/generate_svg.js
 *
 * Reads output/sharing_graph.dot, parses nodes & edges,
 * lays them out in clusters and writes assets/sharing_graph.svg.
 *
 * No external dependencies — pure Node.js.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const DOT_PATH = path.join(__dirname, '..', 'output', 'sharing_graph.dot');
const SVG_OUT  = path.join(__dirname, '..', 'assets', 'sharing_graph.svg');

fs.mkdirSync(path.dirname(SVG_OUT), { recursive: true });

// ── 1. Parse the DOT file ────────────────────────────────────
const dot = fs.readFileSync(DOT_PATH, 'utf8');

const nodes = new Set();
const edges = [];   // { a, b, label }

for (const line of dot.split('\n')) {
  const edgeM = line.match(/"([^"]+)"\s*--\s*"([^"]+)"\s*\[label="(\d+)"\]/);
  if (edgeM) { edges.push({ a: edgeM[1], b: edgeM[2], label: edgeM[3] }); continue; }
  const nodeM = line.match(/^\s+"([^"]+)"\s*;/);
  if (nodeM) nodes.add(nodeM[1]);
}

// ── 2. Cluster assignment ─────────────────────────────────────
const CLUSTERS = [
  {
    id: 'vec',
    label: 'Vector Crypto (rv)',
    color: '#0d2137',
    members: ['rv_zvbb','rv_zvkn','rv_zvkned','rv_zvknha','rv_zvknhb','rv_zvks','rv_zvksed','rv_zvksh'],
  },
  {
    id: 'scalar',
    label: 'Scalar Crypto (rv)',
    color: '#1a3a5c',
    members: ['rv_zbb','rv_zbc','rv_zbkb','rv_zbkc','rv_zbkx','rv_zk','rv_zkn','rv_zknh','rv_zks','rv_zksed','rv_zksh'],
  },
  {
    id: 'rv64',
    label: 'RV64 Crypto',
    color: '#163354',
    members: ['rv64_zbb','rv64_zbkb','rv64_zk','rv64_zkn','rv64_zknd','rv64_zkne','rv64_zknh','rv64_zks'],
  },
  {
    id: 'rv32',
    label: 'RV32 Crypto',
    color: '#0f2540',
    members: ['rv32_zk','rv32_zkn','rv32_zknd','rv32_zkne','rv32_zknh'],
  },
];

// assign cluster to each node
const nodeCluster = new Map();
for (const c of CLUSTERS) for (const m of c.members) nodeCluster.set(m, c.id);
// fallback: unclustered nodes
for (const n of nodes) if (!nodeCluster.has(n)) nodeCluster.set(n, 'scalar');

// ── 3. Layout: hand-placed cluster positions ──────────────────
const NODE_W = 112, NODE_H = 28, PAD_X = 20, PAD_Y = 16;
const COLS = 3;

function layoutCluster(members, ox, oy) {
  const pos = new Map();
  members.forEach((m, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    pos.set(m, { x: ox + col * (NODE_W + PAD_X), y: oy + row * (NODE_H + PAD_Y) });
  });
  return pos;
}

const allPos = new Map();
const MARGIN = 60;
let curY = MARGIN;
const clusterBounds = new Map();

for (const c of CLUSTERS) {
  const members = c.members.filter(m => nodes.has(m));
  const rows = Math.ceil(members.length / COLS);
  const h = rows * (NODE_H + PAD_Y) - PAD_Y;
  const w = Math.min(members.length, COLS) * (NODE_W + PAD_X) - PAD_X;
  const ox = MARGIN;
  const oy = curY + 30; // 30 for cluster label
  const pos = layoutCluster(members, ox, oy);
  for (const [k, v] of pos) allPos.set(k, v);
  clusterBounds.set(c.id, { x: ox - 14, y: curY, w: w + 28, h: h + 44 });
  curY = oy + h + MARGIN;
}

const SVG_W = MARGIN * 2 + COLS * (NODE_W + PAD_X) + 80;
const SVG_H = curY;

// ── 4. Edge routing helpers ───────────────────────────────────
function cx(node) { return (allPos.get(node)?.x ?? 0) + NODE_W / 2; }
function cy(node) { return (allPos.get(node)?.y ?? 0) + NODE_H / 2; }

function edgePath(a, b) {
  const x1 = cx(a), y1 = cy(a), x2 = cx(b), y2 = cy(b);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const curv = Math.min(40, len * 0.35);
  const nx = -dy / len, ny = dx / len;
  const cpx = mx + nx * curv, cpy = my + ny * curv;
  return `M ${x1} ${y1} Q ${cpx} ${cpy} ${x2} ${y2}`;
}

// ── 5. Build SVG ─────────────────────────────────────────────
const lines = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_W}" height="${SVG_H}" viewBox="0 0 ${SVG_W} ${SVG_H}" font-family="Helvetica,Arial,sans-serif">`,
  `  <rect width="${SVG_W}" height="${SVG_H}" fill="#f8fafc"/>`,
  '',
  '  <defs>',
  '    <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">',
  '      <path d="M0,0 L0,6 L6,3 z" fill="#4a90d9" opacity="0.7"/>',
  '    </marker>',
  '  </defs>',
  '',
];

// cluster backgrounds
for (const c of CLUSTERS) {
  const b = clusterBounds.get(c.id);
  if (!b) continue;
  lines.push(`  <!-- cluster: ${c.id} -->`);
  lines.push(`  <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${c.color}" opacity="0.08" stroke="${c.color}" stroke-width="1.5" stroke-dasharray="6,3"/>`);
  lines.push(`  <text x="${b.x + 10}" y="${b.y + 17}" fill="${c.color}" font-size="11" font-weight="bold" opacity="0.7">${c.label}</text>`);
}

// edges
lines.push('');
lines.push('  <!-- edges -->');
for (const { a, b, label } of edges) {
  if (!allPos.has(a) || !allPos.has(b)) continue;
  const d = edgePath(a, b);
  const mx = (cx(a) + cx(b)) / 2;
  const my = (cy(a) + cy(b)) / 2 - 6;
  lines.push(`  <path d="${d}" fill="none" stroke="#4a90d9" stroke-width="1.4" opacity="0.65"/>`);
  lines.push(`  <text x="${mx}" y="${my}" text-anchor="middle" fill="#4a90d9" font-size="9" opacity="0.85">${label}</text>`);
}

// nodes
lines.push('');
lines.push('  <!-- nodes -->');
for (const node of nodes) {
  const p = allPos.get(node);
  if (!p) continue;
  lines.push(`  <rect x="${p.x}" y="${p.y}" width="${NODE_W}" height="${NODE_H}" rx="5" fill="#1e3a5f"/>`);
  lines.push(`  <text x="${p.x + NODE_W / 2}" y="${p.y + NODE_H / 2 + 4}" text-anchor="middle" fill="white" font-size="10.5">${node}</text>`);
}

lines.push('</svg>');

fs.writeFileSync(SVG_OUT, lines.join('\n'), 'utf8');
console.log(`  SVG written → ${SVG_OUT}`);
console.log(`  Nodes: ${nodes.size}  Edges: ${edges.length}`);

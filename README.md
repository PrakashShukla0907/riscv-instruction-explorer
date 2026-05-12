# RISC-V Instruction Set Explorer

> **RISC-V Mentorship Coding Challenge** — Summer 2026  
> Mapping the RISC-V Extensions Landscape

A zero-dependency Node.js tool that parses the RISC-V instruction dictionary, cross-references it against the official ISA manual, and visualises which extensions share instructions.

---

## Quick Start

```bash
# 1. Clone this repo
git clone https://github.com/PrakashShukla0907/riscv-instruction-explorer.git
cd riscv-instruction-explorer

# 2. Download data (instr_dict.json + shallow-clone ISA manual)
node scripts/fetch_data.js

# 3. Run all three tiers
node index.js

# 4. Run tests
npm test
```

> **Requirements:** Node.js ≥ 16, Git (for the ISA manual clone).  
> No `npm install` needed — zero external dependencies.

---

## Features

| Tier | Feature | Status |
|------|---------|--------|
| 1 | Parse `instr_dict.json` and group by extension | ✅ |
| 1 | Summary table: extension, count, example mnemonic | ✅ |
| 1 | Detect instructions that belong to multiple extensions | ✅ |
| 2 | Scan RISC-V ISA manual AsciiDoc sources | ✅ |
| 2 | Cross-reference JSON vs manual with normalisation | ✅ |
| 2 | Report matched / JSON-only / manual-only extensions | ✅ |
| 3 | Text-based adjacency list graph | ✅ |
| 3 | DOT-format graph for Graphviz | ✅ |
| 3 | 39-test unit test suite (parser, crossref, graph) | ✅ |

---

## Usage

```bash
# Individual tiers
npm run tier1    # Parsing only
npm run tier2    # Cross-reference only
npm run tier3    # Graph only

# Custom paths
node index.js \
  --json-path ./data/instr_dict.json \
  --manual-src ./data/riscv-isa-manual/src \
  --dot-out ./output/sharing_graph.dot

# Help
node index.js --help
```

---

## Sample Output

### Tier 1 — Instruction Set Parsing

```
============================================================================
 RISC-V Extension Summary (Tier 1)
============================================================================
Extension Tag                 Instructions   Example Mnemonic
────────────────────────────────────────────────────────────────────────────
rv_a                                    11   AMOADD_W
rv_c                                    23   C_ADD
rv_d                                    26   FADD_D
rv_f                                    26   FADD_S
rv_i                                    37   ADD
rv_m                                     8   DIV
rv_v                                   627   VAADD_VV
rv_zba                                   3   SH1ADD
rv_zbb                                  17   ANDN
rv_zk                                   15   ANDN
...
────────────────────────────────────────────────────────────────────────────
TOTAL — 114 extensions
============================================================================

================================================================================
 Instructions Belonging to Multiple Extensions
================================================================================
  AES32DSI          →  rv32_zk, rv32_zkn, rv32_zknd
  AES64KS1I         →  rv64_zk, rv64_zkn, rv64_zknd, rv64_zkne
  ANDN              →  rv_zbb, rv_zbkb, rv_zk, rv_zkn, rv_zks
  CLMUL             →  rv_zbc, rv_zbkc, rv_zk, rv_zkn, rv_zks
  ...
────────────────────────────────────────────────────────────────────────────────
  Total: 73 instruction(s) in multiple extensions
```

### Tier 2 — ISA Manual Cross-Reference

```
========================================================================
 Tier 2 — ISA Manual Cross-Reference Report
========================================================================

  Matched (in both)      : 37
  JSON only              : 48
  Manual only            : 120

  Summary: 37 matched, 48 in JSON only, 120 in manual only

────────────────────────────────────────────────────────────────────────
  Extensions found in BOTH instr_dict.json AND the ISA manual:
────────────────────────────────────────────────────────────────────────
    a                     (JSON tags: rv64_a, rv_a)
    c                     (JSON tags: rv_c, rv64_c, rv32_c)
    i                     (JSON tags: rv_i, rv64_i)
    m                     (JSON tags: rv_m, rv64_m)
    v                     (JSON tags: rv_v)
    zicsr                 (JSON tags: rv_zicsr)
    zk                    (JSON tags: rv32_zk, rv64_zk, rv_zk)
    ...
```

### Tier 3 — Extension Sharing Graph

```
================================================================================
 Tier 3 — Extension Sharing Graph (Text Adjacency List)
================================================================================

  [rv_zk]
    ── rv_zkn                         shared: andn, clmul, clmulh, orn … (+11 more)
    ── rv_zknh                        shared: sha256sig0, sha256sig1, sha256sum0, sha256sum1
    ── rv_zks                         shared: andn, clmul, clmulh, orn … (+7 more)
────────────────────────────────────────────────────────────────────────────────

  [rv_zvkn]
    ── rv_zvkned                      shared: vaesdf_vs, vaesdf_vv, vaesdm_vs … (+7 more)
    ── rv_zvknha                      shared: vsha2ch_vv, vsha2cl_vv, vsha2ms_vv
    ── rv_zvknhb                      shared: vsha2ch_vv, vsha2cl_vv, vsha2ms_vv
    ── rv_zvks                        shared: vandn_vv, vandn_vx, vbrev8_v … (+5 more)
================================================================================
  Total edges: 57
```

#### Rendered Graph (Graphviz)

The tool generates a `sharing_graph.dot` file that can be rendered with Graphviz.  
Each **edge label** is the count of instructions shared between the two extensions.

![RISC-V Extension Sharing Graph](assets/sharing_graph.svg)

> The graph shows three natural clusters:
> - **Vector crypto** (`rv_zvkn`, `rv_zvks`, `rv_zvbb`, …) — top cluster
> - **Scalar crypto (rv)** (`rv_zk`, `rv_zkn`, `rv_zks`, `rv_zbb`, …) — middle cluster
> - **rv64 + rv32 crypto** (`rv64_zk`, `rv32_zk`, …) — bottom clusters

A **Graphviz DOT file** is generated at `output/sharing_graph.dot`:

```bash
# Render to SVG
dot -Tsvg output/sharing_graph.dot -o output/sharing_graph.svg
# Or PNG
dot -Tpng output/sharing_graph.dot -o output/sharing_graph.png
```

---

## Tests

```bash
npm test
```

```
════════════════════════════════════════════════════════════
  RISC-V Instruction Explorer — Test Suite
════════════════════════════════════════════════════════════

▶ Running parser.test.js
  ✓  groups rv_i instructions correctly
  ✓  handles multi-extension instruction (aes64ks1i)
  ✓  identifies aes64ks1i as multi-extension
  ✓  throws on missing file
  ... 13 tests

▶ Running crossref.test.js
  ✓  strips rv_ prefix
  ✓  detects "Zba extension" pattern
  ✓  correctly partitions matched / jsonOnly / manualOnly
  ... 16 tests

▶ Running graph.test.js
  ✓  connects extensions sharing an instruction
  ✓  produces correct number of edges for 3-way shared instruction
  ✓  output contains both node and edge definitions
  ... 10 tests

  All test suites passed! ✓  (39 total)
```

---

## Project Structure

```
riscv-instruction-explorer/
├── index.js               # CLI entry point (all tiers)
├── package.json
├── src/
│   ├── parser.js          # Tier 1 — instruction parsing & grouping
│   ├── crossref.js        # Tier 2 — ISA manual cross-reference
│   └── graph.js           # Tier 3 — sharing graph (text + DOT)
├── scripts/
│   └── fetch_data.js      # Downloads instr_dict.json + clones ISA manual
├── tests/
│   ├── parser.test.js     # 13 unit tests for parser.js
│   ├── crossref.test.js   # 16 unit tests for crossref.js
│   ├── graph.test.js      # 10 unit tests for graph.js
│   └── run_all.js         # Test runner
├── assets/
│   └── sharing_graph.svg  # Rendered extension sharing graph (SVG)
├── data/                  # Created by fetch_data.js (gitignored)
│   ├── instr_dict.json
│   └── riscv-isa-manual/
└── output/                # Created at runtime (gitignored)
    ├── sample_output.txt
    └── sharing_graph.dot
```

---

## Design Decisions

### Normalization Strategy (Tier 2)

The biggest challenge is that the two sources use different naming conventions:

| Source | Example tags |
|--------|-------------|
| `instr_dict.json` | `rv_zba`, `rv64_zba`, `rv32_zknd` |
| ISA Manual | `Zba`, `Zicsr`, `M`, `RV32IMAFDC` |

**My approach:**
1. **JSON tags** → strip `rv_`, `rv32_`, `rv64_` prefix → lowercase. So `rv64_zba` → `zba`.
2. **Manual text** → lowercase. So `Zba` → `zba`, `M` → `m`.
3. **Combined specs** like `RV32IMAFDC` → split into individual letters `['i','m','a','f','d','c']`.

This yields **37 matched** extensions out of 85 unique normalized JSON tags. The 48 JSON-only entries are newer/compound extensions (e.g. `zabha_zacas`, `zvfbdot32f`) not yet mentioned in the manual. The 120 manual-only entries include many that are prose words accidentally matched by regex (e.g. "optional", "standard") — a known limitation of regex-based scanning without a formal AST parser.

### Extension Sharing Graph

An instruction shared by N extensions contributes C(N, 2) edges. This accurately models the instruction-sharing topology. The DOT output uses `graph` (undirected) with edge labels showing shared instruction count, suitable for rendering with Graphviz or any DOT-compatible tool.

### Zero External Dependencies

The entire tool uses only Node.js built-ins (`fs`, `path`, `https`, `child_process`, `assert`, `os`). This makes it portable and immediately runnable on any Node 16+ environment.

---

## Data Sources

| Resource | URL |
|----------|-----|
| `instr_dict.json` | [rpsene/riscv-extensions-landscape](https://github.com/rpsene/riscv-extensions-landscape/blob/main/src/instr_dict.json) |
| ISA Manual | [riscv/riscv-isa-manual](https://github.com/riscv/riscv-isa-manual) |

---

## Key Results

- **1,188 instructions** parsed from `instr_dict.json`
- **114 unique extension tags** identified
- **73 instructions** appear in more than one extension
- **37 extensions** matched between JSON and ISA manual
- **48 extensions** in JSON only (newer/compound extensions)
- **57 sharing edges** in the extension graph

---

*Built for the RISC-V Mentorship Program — Summer 2026*

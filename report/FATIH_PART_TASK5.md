# My Part — Task 5: Performance Optimization (MCU Phases 1–6)

Now that the graph is large (181 data nodes, 1565 relationships after Task 2),
two optimizations are applied and measured **before vs after** with concrete
numbers, as required: (A) indexing and (B) schema pruning.

Reproduce with:
```bash
python performance/measure_indexing.py        # A — indexing (PROFILE db hits + time)
python performance/measure_schema_pruning.py  # B — schema pruning (token cost; +time with an API key)
```

## A. Indexing

Every Text2Cypher query resolves its anchor entities by `name`
(`MATCH (h:Hero {name:'Tony Stark'}) ...`). Without an index that is a
`NodeByLabelScan` + property filter; a **RANGE index on `(label, name)`** turns it
into a `NodeIndexSeek`. Indexes created: `cypher/06_indexes.cypher`
(14 range indexes, one `name` index per domain label).

**Method.** `PROFILE` each query, 5 runs, report db hits and min server time,
with the `name` indexes dropped (before) and created (after). One representative
query per question type.

| Query (question type) | db hits before | db hits after | Δ | plan before → after |
|---|---:|---:|---:|---|
| Q1 entity lookup — Hero by name | 48 | **3** | **−93.8%** | LabelScan → IndexSeek |
| Q2 relationship — Hero `-WIELDS->` Weapon | 36 | **8** | **−77.8%** | LabelScan → IndexSeek |
| Q4 listing — heroes in a Film | 120 | **75** | **−37.5%** | LabelScan → IndexSeek |
| Q3 path-finding — `(:Hero)-[*1..4]-(:Villain)` | 927 063 | 926 983 | −0.0% | anchors: Scan → Seek |

**Reading.** For the dominant pattern — anchored entity resolution, run on *every*
question — indexing removes **78–94%** of the db hits by replacing the label scan
with an index seek. On 181 nodes the absolute wall-clock is already a few ms, so
db hits (the cost metric `EXPLAIN`/`PROFILE` exposes) is the honest measure; the
gap widens as the graph grows. Q3 shows the limit of indexing: the index converts
the two anchor lookups to seeks, but the `[*1..4]` variable-length expansion
dominates the cost — that is controlled by bounding the path length (≤5, enforced
in the chatbot), not by indexing.

## B. Schema Pruning

A naive Text2Cypher prompt injects the **full** graph schema (all 14 labels +
their properties, all 26 relationship types with domain/range, and the full
181-entry entity catalog). Schema pruning injects **only the schema elements
relevant to the question**.

**Method.** `performance/measure_schema_pruning.py` introspects the live schema,
builds the full block and a per-question pruned block, and counts tokens with
`tiktoken` (`cl100k_base`). Response time is measured too when an `OPENROUTER_API_KEY`
is provided (it requires a live LLM call); the token cost below is fully
deterministic and needs no key.

**Full schema = 3379 tokens.** Pruned, per question type:

| Question type | example question | full tok | pruned tok | saved |
|---|---|---:|---:|---:|
| Entity info | "What is Tony Stark's alias?" | 3379 | **361** | −89.3% |
| Relationship | "Which weapon does Thor wield?" | 3379 | **486** | −85.6% |
| Path-finding | "How is Tony Stark connected to Thanos?" | 3379 | **730** | −78.4% |
| Listing | "List the heroes who are members of the Avengers." | 3379 | **852** | −74.8% |
| Comparison | "Who has more teammates, Tony Stark or Steve Rogers?" | 3379 | **374** | −88.9% |
| **Average** | | **3379** | **560** | **−83.4%** |

**Reading.** Pruning removes on average **83%** of the schema tokens sent on every
Text2Cypher call (3379 → 560). Because input-token volume is the main driver of
both API cost and prompt-processing latency, this is a direct, per-request saving;
the entity catalog (181 entries) is the largest chunk, and most questions touch
only 1–2 labels, so pruning it away is where most of the saving comes from.

### Response time (optional, needs an LLM key)

`measure_schema_pruning.py` prints two extra columns (full-schema ms vs
pruned-schema ms) when run as:
```bash
OPENROUTER_API_KEY=sk-... python performance/measure_schema_pruning.py
```
Not run here because no key is stored in the repo. Expected: the pruned prompt is
faster, roughly in proportion to the token reduction (fewer prompt tokens → lower
time-to-first-token), on top of the fixed-cost LLM call.

## Status

- Indexing: **done & verified** — 14 range indexes created on the Aura instance;
  before/after PROFILE numbers above are from a live run.
- Schema pruning: **token cost done & verified** (83.4% average reduction);
  response-time column runs once an OpenRouter key is supplied.

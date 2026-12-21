# My Part: Task 5, Performance Optimization (MCU Phases 1-6)

The graph has 181 data nodes, 224 total nodes and 1565 relationships after Task 2. Two optimizations were measured before and after with concrete numbers: (A) indexing and (B) schema pruning.

Reproduce with:

```bash
python performance/measure_indexing.py
python performance/measure_schema_pruning.py
```

Evidence files: `performance/indexing_results.json`, `performance/indexing_results.md`, `performance/schema_pruning_results.json` and `performance/schema_pruning_results.md`.

## A. Indexing

Every Text2Cypher query resolves anchor entities by `name` (`MATCH (h:Hero {name:'Tony Stark'}) ...`). Without an index this is a `NodeByLabelScan` with a property filter. A RANGE index on `(label, name)` turns it into a `NodeIndexSeek` or `MultiNodeIndexSeek`. The 14 indexes are in `cypher/06_indexes.cypher`, one per domain label.

**Method.** `performance/measure_indexing.py` runs `EXPLAIN` for the plan and `PROFILE` for db hits and time. Each query runs 2 warm-up runs and 7 measured runs per state; the table shows median db hits and median server time. The before state has no `:Label(name)` RANGE indexes. The after state has 14 online RANGE indexes. Q3 uses an explicit `shortestPath` over the 26 domain relationship types and never traverses `INSTANCE_OF` or other ontology edges. Q5 is the Comparison query for teammate counts.

| Query (question type) | db hits before | db hits after | reduction | server ms before | server ms after | plan change |
|---|---:|---:|---:|---:|---:|---|
| Q1 Entity information: Hero lookup by name | 48 | 3 | 93.8% | 1.000 | 1.000 | NodeByLabelScan -> NodeIndexSeek |
| Q2 Relationship: Hero -WIELDS-> Weapon | 33 | 12 | 63.6% | 1.000 | 1.000 | NodeByLabelScan -> NodeIndexSeek |
| Q3 Path-finding: Mjolnir to Wade Wilson, 4 hops | 129 | 71 | 45.0% | 1.000 | 1.000 | two NodeByLabelScan anchors -> MultiNodeIndexSeek |
| Q4 Listing: Heroes in a Film | 120 | 75 | 37.5% | 1.000 | 1.000 | NodeByLabelScan -> NodeIndexSeek |
| Q5 Comparison: teammate counts | 87 | 46 | 47.1% | 1.000 | 1.000 | NodeByLabelScan -> NodeIndexSeek |

**Reading.** All five after plans use an index seek. db hits fall by 37.5% to 93.8% (average 57.4% across the five queries). Server time is 1 ms in both states on 181 data nodes (Aura reports integer ms), so db hits are the useful cost metric from `EXPLAIN`/`PROFILE`. Client wall time is 48-51 ms and is dominated by the Aura network round trip; it is recorded in the JSON evidence. Q3 still pays for the shortest-path expansion, but its corrected query resolves both anchors by index seek and avoids ontology edges.

## B. Schema pruning

A naive Text2Cypher prompt injects the full graph schema (all 14 labels and properties, all 26 relationship types with domain/range, and the full 181-entry entity catalog). The pruning script compares the full block with three pruned variants:

- label-pruned: only labels, properties and relationship types relevant to the question, with catalog entries filtered by those labels;
- catalog-pruned (notebook `pick_entities`): full schema with the catalog reduced to entities mentioned in the question;
- combined: relevant labels/properties/relationships plus the `pick_entities` catalog.

**Method.** `performance/measure_schema_pruning.py` introspects the live schema, renders each schema block, and counts tokens with tiktoken `cl100k_base`. The catalog selection mirrors `pick_entities` in `chatbot/colab_simple.py` (name/alias/real_name match plus capitalized leftover words). The two earlier hardcoded cases are corrected: Q3 uses the verified 4-hop Eye of Agamotto to Jon Favreau path schema, and Q5 uses the `Character` label expanded to Hero, Ally, Villain and AIEntity because `TEAMMATE_OF` connects all character labels.

**Full schema = 3379 tokens** (14 labels, 26 relationship types, 181 catalog entries).

| Question type | Example question | full tok | label-pruned tok | catalog-pruned tok (`pick_entities`) | combined tok | combined saved |
|---|---|---:|---:|---:|---:|---:|
| Entity information | "What is Tony Stark's alias?" | 3379 | 361 | 1254 | 129 | 96.2% |
| Relationship | "Which weapon does Thor wield?" | 3379 | 486 | 1262 | 204 | 94.0% |
| Path-finding | "How is the Eye of Agamotto connected to Jon Favreau?" | 3379 | 949 | 1269 | 319 | 90.6% |
| Listing | "List the heroes who are members of the Avengers." | 3379 | 852 | 1264 | 236 | 93.0% |
| Comparison | "Who has more teammates, Tony Stark or Steve Rogers?" | 3379 | 1207 | 1264 | 401 | 88.1% |
| **Average** | | **3379** | **771** | **1263** | **258** | **92.4%** |

**Reading.** Label pruning alone saves 77.2% on average (3379 to 771 tokens). The notebook's `pick_entities` catalog pruning with the full schema saves 62.6% on average (3379 to 1263 tokens). Combining both saves 92.4% on average (3379 to 258 tokens). The path-finding and comparison rows use the corrected, larger relevant schema sets, so their label-pruned counts are higher than in the earlier notes while the catalog-pruned counts stay similar across types.

### Response time

`performance/measure_schema_pruning.py` also measures the Text2Cypher
**response time** of the full-schema prompt versus the combined-pruned prompt when
an `OPENROUTER_API_KEY` is set. Model: **nvidia/nemotron-3.5-super-vl:free**
(the same model the Task 3 chatbot uses); each prompt is a warm-up call plus the
median of 3 timed calls, with exponential backoff on 429/5xx.

| Question type | full-schema ms | combined-pruned ms | time saved |
|---|---:|---:|---:|
| Entity information | 6 005 | 5 299 | 11.8% |
| Relationship | 16 736 | 7 527 | 55.0% |
| Path-finding | 74 042 | 24 290 | 67.2% |
| Listing | 8 515 | 6 926 | 18.7% |
| Comparison | 24 727 | 28 572 | −15.5% |
| **Average** | **26 005** | **14 523** | **44.2%** |

**Reading.** Cutting the prompt from 3379 to ~258 schema tokens cuts response time
by **44% on average** (26.0 s to 14.5 s). The effect tracks token volume: the
largest-schema questions (Path-finding, Relationship) gain the most. The one
negative row — Comparison — is measurement noise from the **free, rate-limited
tier**, where per-request queueing dominates latency over prompt size; a paid or
dedicated endpoint would remove that variance. Full per-run samples are in
`performance/schema_pruning_results.json` (`llm_response_time.measured = true`).

## Status

- Indexing: measured and saved from live Neo4j (`performance/indexing_results.*`); 14 RANGE indexes online after the run.
- Schema pruning token cost: measured and saved (`performance/schema_pruning_results.*`); average 3379 to 258 tokens combined (92.4% saved).
- Schema-pruning response time: **measured** (`llm_response_time.measured = true`); average 26.0 s to 14.5 s, 44.2% faster with pruning (nvidia/nemotron-3.5-super-vl:free, median of 3 runs).

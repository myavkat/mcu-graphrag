# Task 5 Schema-Pruning Token Evidence

Generated (UTC): 2026-12-21T04:41:34.491629+00:00

Catalog entries introspected live: 181. Encoding: cl100k_base (tiktoken).

| Question type | Example question | full tok | label-pruned tok | catalog-pruned tok (pick_entities) | combined tok | combined saved |
|---|---|---:|---:|---:|---:|---:|
| Entity information | What is Tony Stark's alias? | 3379 | 361 | 1254 | 129 | 96.2% |
| Relationship | Which weapon does Thor wield? | 3379 | 486 | 1262 | 204 | 94.0% |
| Path-finding | How is the Eye of Agamotto connected to Jon Favreau? | 3379 | 949 | 1269 | 319 | 90.6% |
| Listing | List the heroes who are members of the Avengers. | 3379 | 852 | 1264 | 236 | 93.0% |
| Comparison | Who has more teammates, Tony Stark or Steve Rogers? | 3379 | 1207 | 1264 | 401 | 88.1% |
| Average | | 3379 | 771 | 1263 | 258 | 92.4% |

Full = all 14 labels/properties, 26 relationship types, 181 catalog entries.
Label-pruned = relevant labels/properties/relationships with catalog filtered by those labels.
Catalog-pruned = full schema with catalog reduced by notebook pick_entities logic.
Combined = relevant labels/properties/relationships with pick_entities catalog.

LLM response-time measurement: measured=False. Skipped: no OPENROUTER_API_KEY in environment or .env. Re-run `OPENROUTER_API_KEY=... python performance/measure_schema_pruning.py` to measure full-schema vs pruned-schema response time.

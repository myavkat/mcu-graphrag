# Task 5 Schema-Pruning Token Evidence

Generated (UTC): 2026-12-21T15:09:14.732989+00:00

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

LLM model: nvidia/nemotron-3.5-super-vl:free.
LLM response-time measurement: measured=True. Median of 3 timed runs (+1 warm-up) per prompt against OpenRouter model nvidia/nemotron-3.5-super-vl:free.

| Question type | full-schema ms | combined-pruned ms | time saved |
|---|---:|---:|---:|
| Entity information | 6005 | 5299 | 11.8% |
| Relationship | 16736 | 7527 | 55.0% |
| Path-finding | 74042 | 24290 | 67.2% |
| Listing | 8515 | 6926 | 18.7% |
| Comparison | 24727 | 28572 | -15.5% |
| Average | 26005 | 14522.8 | 44.2% |

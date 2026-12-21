# Step 1 & Step 6 Data Reference (MCU Phases 1-6)

This document summarizes the labels, properties and relationships produced by **Step 1** (`cypher/01_lpg_create.cypher`) and **Step 6** (`cypher/05_wikidata_enrichment.cypher`) for teammates implementing Steps 2-5.

Step 6 depends only on Step 1 node labels and `name` properties; it does not create ontology classes or `INSTANCE_OF` edges, so Step 2 can freely choose RDFS/Turtle or Neo4j-native class definitions.

## Execution order

1. `cypher/01_lpg_create.cypher`: 160 explicit nodes and 449 explicit relationships (`provenance: "explicit"`).
2. `cypher/05_wikidata_enrichment.cypher`: writes Wikidata properties on 138 linked rows from 145 mapped LPG rows (136 unique QIDs; 7 rows unlinked), adds 21 Wikidata Organization nodes, and creates 319 `source: "wikidata"` edges. In the live graph 159 nodes carry `wikidata_id` (138 mapped linked nodes plus 21 added organizations).
3. Step 2 (teammate): attach ontology classes and `INSTANCE_OF` / `subClassOf` / `domain` / `range` links (covers all 181 data nodes if run after Step 6, including the 21 Wikidata Organization nodes) and chained inference rules (`inferred: true`).

The Wikidata snapshot was fetched live on 2026-12-18 and was not refreshed during the 2026-12-21 review. Two added Organization nodes, Fórum Hungary (Q1005887) and The Walt Disney Company Iberia, S.L. (Q27902882), have `wikidata_id` but no `wikidata_description`. Mjolnir and Stormbreaker share the combined item Q115826004, so `wikidata_id` is not unique. The `scripts/validate_cypher.py` command referenced in earlier notes is not present in this repository; use the recorded evidence in `evaluation/neo4j_verification.json`, `evaluation/ERROR_ANALYSIS.md` and `performance/` instead.

## Node labels and counts

| Label | Step 1 | Step 6 added | Total | Key Step 1 properties |
|---|---:|---:|---:|---|
| `Film` | 23 | 0 | 23 | `name`, `release_year`, `us_release_date`, `distributor`, `production_company`, `phase` |
| `Series` | 6 | 0 | 6 | `name`, `release_start`, `release_end`, `episodes`, `network`, `phase` |
| `Hero` | 23 | 0 | 23 | `name`, `alias`, `actor` (`origin` on Thor) |
| `Villain` | 18 | 0 | 18 | `name`, `role`, `actor` (`origin`, `real_name` where applicable) |
| `Ally` | 23 | 0 | 23 | `name`, `role`, `actor` (`origin` on Odin) |
| `AIEntity` | 6 | 0 | 6 | `name`, `role`, `actor` |
| `Director` | 22 | 0 | 22 | `name` |
| `Organization` | 13 | 21 | 34 | `name`, `type` (`alias` where applicable) |
| `InfinityStone` | 5 | 0 | 5 | `name`, `type`, `alias` |
| `Weapon` | 5 | 0 | 5 | `name`, `type` |
| `Relic` | 1 | 0 | 1 | `name`, `type` |
| `Location` | 5 | 0 | 5 | `name`, `type` |
| `Universe` | 4 | 0 | 4 | `name`, `description` |
| `Phase` | 6 | 0 | 6 | `name`, `number`, `years`, `saga` |
| **Total** | **160** | **21** | **181** | |

## Relationship types and provenance

- **Step 1 (`provenance: "explicit"`, 449 edges)**:
  `APPEARED_IN` (176), `FOUGHT` (45), `MEMBER_OF` (40), `DIRECTED` (38), `FEATURED_IN` (31), `PART_OF_PHASE` (31), `SET_IN_UNIVERSE` (28), `WIELDS` (9), `FROM_UNIVERSE` (8), `PARENT_OF` (7), `KILLED` (6), `ORIGINATES_FROM` (6), `SET_IN` (6), `MENTORED` (5), `CREATED` (4), `STOLE` (3), `ALLIED_WITH` (2), `BROTHER_OF` (2), `REBUILT_FROM` (1), `VARIANT_OF` (1).
- **Step 6 (`source: "wikidata"`, 319 edges)**:
  `PRESENT_IN_WORK` (215, Wikidata P1441), `DISTRIBUTED_BY` (68, Wikidata P750), `PRODUCED_BY` (36, Wikidata P272).
- **Task 2 inferred (`inferred: true`, 555 edges)**:
  `TEAMMATE_OF` (77), `COSTAR_OF` (428), `ALLY_OF` (50).
  Final graph totals with 17 Class and 26 Property nodes: 224 nodes and 1565 relationships (449 explicit + 319 Wikidata + 61 ontology + 181 `INSTANCE_OF` + 555 inferred). See `report/task2_notes.md` for the two-hop `ALLY_OF` limitation and the Obadiah Stane rule caveat.

## Wikidata-only chatbot queries (Step 3 / Step 6d)

See `wikidata/ambiguity_report.md` for full entity-linking ambiguity notes and 3 verified Wikidata-only chatbot questions (`WQ1`-`WQ3`) with Cypher and gold-standard answers citing Wikidata QIDs and properties.

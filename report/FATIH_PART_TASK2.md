# My Part: Task 2, Ontology and Inference Layer (MCU Phases 1-6)

I scaled the Assignment 4 Phase 1 ontology to the full Phases 1-6 knowledge graph: an expanded RDFS ontology, instance links for every node, domain/range validation, and three chained inference rules. Detailed counts and verification are in `report/task2_notes.md`.

## What I did

- **RDFS ontology** (`ontology/mcu_ontology.ttl`), built with Python `rdflib`:
  - **17 classes in 3 hierarchy branches, 2 levels deep** (at least 4-5 classes and 2 levels):
    - `Character` to `Hero`, `Ally`, `Villain`, `AIEntity`
    - `Work` to `Film`, `Series`
    - `Artifact` to `Weapon`, `InfinityStone`, `Relic`
    - standalone: `Director`, `Organization`, `Phase`, `Location`, `Universe`
  - **26 typed properties** with `rdfs:domain` and `rdfs:range`, declared against the most general class that holds for every edge in the live data (for example `APPEARED_IN`: `Character` to `Work`; `PART_OF_PHASE`: `Work` to `Phase`).
  - Includes the 3 Wikidata relationship types so the domain/range check covers all graph relationships, including the `source: "wikidata"` layer.
  - Class and property local names match the LPG labels and relationship types exactly.
- **Loader** (`ontology/build_ontology.py`): generates the TTL and loads it into Neo4j with `rdflib-neo4j` (the required method). It reads `NEO4J_USERNAME` and accepts the legacy `NEO4J_USER` fallback.
- **`INSTANCE_OF`** (`cypher/02_instance_of.cypher`): links every data node to its ontology class node (leaf class; generalization is handled by `subClassOf`).
- **Domain/range check** (`cypher/03_domain_range_check.cypher`): validates every data relationship against its declared domain and range with `subClassOf` inheritance and reports missing ontology property types. It uses an `OPTIONAL MATCH` for the property node and the demo uses concrete `:Weapon`. Result: 0 violations; positive control flagged an injected `Film -MEMBER_OF-> Weapon` edge and was deleted.
- **Chained inference** (`cypher/04_inference_rules.cypher`), with every new edge marked `inferred: true`:
  - **Rule 1 (rule-based)** `TEAMMATE_OF`: characters in the same organization.
  - **Rule 2 (rule-based)** `COSTAR_OF`: characters appearing in the same work.
  - **Rule 3 (two-hop composition, chained on Rule 1)** `ALLY_OF`: two characters sharing a common teammate with no direct `TEAMMATE_OF` edge.

## Before to after for the Task 1 question

Question: "Who are Tony Stark's teammates?" This was impossible in the raw LPG because only `MEMBER_OF` edges to `Organization` nodes existed. After Rule 1 it returns 11 teammates. Rule 3 adds people reachable only through a shared teammate: Bucky Barnes (via Steve Rogers), Nick Fury and Phil Coulson (via Natasha Romanoff / Clint Barton).

Rule caveats recorded in the project report:

- Obadiah Stane (Villain), Howard Stark (Ally) and Pepper Potts (Ally) count as Tony Stark's teammates through Stark Industries under `same_org`; the verified Task 4 gold counts (11 versus 9) remain unchanged.
- Rule 3 is a two-hop composition, not recursive transitive closure: 50 `ALLY_OF` pairs versus 113 non-direct pairs in the full `TEAMMATE_OF` closure, missing 63 pairs at 3 or more hops. It creates 8 Villain-Hero `ALLY_OF` edges (7 via Obadiah Stane and 1 Sentry-Steve Rogers) and 1 Villain-AIEntity edge (Obadiah Stane-Vision).

## Status: done and verified

The pipeline ran on the group's Neo4j Aura instance:

- Ontology loaded via `rdflib-neo4j`: **147 triples** (17 Class and 26 Property nodes).
- `INSTANCE_OF`: **181 / 181** data nodes linked (0 unlinked).
- Domain/range check: **0 violations** across explicit, inferred and Wikidata edges; positive control (`Film -MEMBER_OF-> Weapon`) flagged and removed.
- Inference: **77 `TEAMMATE_OF` + 428 `COSTAR_OF` + 50 `ALLY_OF` = 555** inferred edges (requirement minimum 15).
- Final graph: **224 nodes** (181 data + 17 Class + 26 Property) and **1565 relationships** (768 explicit plus Wikidata + 181 `INSTANCE_OF` + 555 inferred + 61 ontology `subClassOf`/`domain`/`range`).

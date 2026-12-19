# My Part — Task 2: Ontology & Inference Layer (MCU Phases 1–6)

Scaled the Assignment #4 Phase-1 ontology up to the full Phases 1–6 Knowledge
Graph: an expanded RDFS ontology, instance links for every node, a domain/range
validation, and **three chained inference rules**.

## What I did

- **RDFS ontology** (`ontology/mcu_ontology.ttl`) — built with Python `rdflib`.
  - **17 classes in 3 hierarchy branches, 2 levels deep** (≥ the required 4–5
    classes / 2 levels):
    - `Character` → `Hero`, `Ally`, `Villain`, `AIEntity`
    - `Work` → `Film`, `Series`
    - `Artifact` → `Weapon`, `InfinityStone`, `Relic`
    - standalone: `Director`, `Organization`, `Phase`, `Location`, `Universe`
  - **26 typed properties** with `rdfs:domain` / `rdfs:range`, declared against
    the most general class that holds for every edge in the live data (e.g.
    `APPEARED_IN`: `Character → Work`; `PART_OF_PHASE`: `Work → Phase`).
  - Includes the 3 Wikidata (Task 6) relationship types so the domain/range
    check covers 100% of the graph's edges.
  - Class/property local-names match the LPG labels / relationship types exactly.
- **Loader** (`ontology/build_ontology.py`) — generates the `.ttl` and loads it
  into Neo4j with **`rdflib-neo4j`** (the required method).
- **INSTANCE_OF** (`cypher/02_instance_of.cypher`) — links every data node to
  its ontology class node (leaf class; generalization is handled by `subClassOf`).
- **Domain/range check** (`cypher/03_domain_range_check.cypher`) — validates that
  every relationship respects its declared domain/range, following `subClassOf`
  inheritance → **0 violations**, and the positive control flags an injected bad edge.
- **Chained inference** (`cypher/04_inference_rules.cypher`) — every new edge
  marked `inferred: true`:
  - **Rule 1 (rule-based)** `TEAMMATE_OF` — characters in the same organization.
  - **Rule 2 (rule-based)** `COSTAR_OF` — characters appearing in the same work.
  - **Rule 3 (transitive, chained on Rule 1)** `ALLY_OF` — friend-of-a-friend:
    two characters sharing a common teammate but not directly teammates.

## Before → after (the Task 1 question we couldn't answer)

"Who are Tony Stark's teammates?" — impossible in the raw LPG (only `MEMBER_OF`
edges to an `Organization`). After `TEAMMATE_OF` it returns 11 teammates, and the
chained `ALLY_OF` rule additionally surfaces people reachable **only** through a
shared teammate — e.g. **Bucky Barnes** (via Steve Rogers), **Nick Fury** and
**Phil Coulson** (via Natasha Romanoff / Clint Barton) — none of which are direct
teammates or explicit edges.

## Status — done & verified ✅

Ran the whole pipeline on the group's Neo4j Aura instance (the Phases 1–6 graph):

- Ontology loaded via `rdflib-neo4j` → **147 triples** (17 class + 26 property nodes).
- `INSTANCE_OF`: **181 / 181** data nodes linked (0 unlinked).
- Domain/range check: **0 violations** across explicit + inferred + Wikidata
  edges; positive control (`Film -MEMBER_OF-> Weapon`) correctly flagged, then removed.
- Inference (3 chained rules, all `inferred: true`):
  **77 `TEAMMATE_OF` + 428 `COSTAR_OF` + 50 `ALLY_OF` = 555 inferred edges**
  (requirement: ≥ 15).
- Final graph: **224 nodes** (181 data + 17 Class + 26 Property),
  **1565 relationships** (768 explicit+Wikidata + 181 INSTANCE_OF + 555 inferred
  + 61 ontology `subClassOf`/`domain`/`range`).

Full results in `report/task2_notes.md`. Parts 3–4 (chatbot, evaluation) and Part
6 (Wikidata) are not in my scope; Part 5 (performance) is my other task.

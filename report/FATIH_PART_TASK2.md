# My Part — Task 2: Ontology & Inference Layer (MCU Phase 1)

Turned the Task 1 **LPG** into a **Knowledge Graph** by adding an RDFS ontology,
instance links, a validation check, and an inference rule.

## What I did

- **RDFS ontology** (`ontology/mcu_ontology.ttl`) — built with Python `rdflib`.
  - 8 classes: `Character` (super-class) with `Hero`, `Ally`, `Villain` as
    `rdfs:subClassOf`, plus `Director`, `Film`, `Organization`, `Artifact`.
  - `rdfs:domain` / `rdfs:range` declared for all 14 relationship types.
  - Class/property names match the LPG labels and relationship types exactly.
- **Loader** (`ontology/build_ontology.py`) — generates the `.ttl` and loads it
  into Neo4j with **`rdflib-neo4j`** (the required method).
- **INSTANCE_OF** (`cypher/02_instance_of.cypher`) — links every LPG node to its
  ontology class node.
- **Domain/range check** (`cypher/03_domain_range_check.cypher`) — validates that
  every relationship respects its declared domain/range → **0 violations**.
- **Inference rule** (`cypher/04_inference_rules.cypher`) — every new edge marked
  `inferred: true`:
  - `COSTAR_OF` — characters in the same film.
  - `TEAMMATE_OF` — characters in the same team.
  - Both create far more than the required 3 relationships.
- **Report notes** (`report/task2_notes.md`) — before/after answer, ontology
  excerpt, and domain/range result.

## Before → after (the Task 1 question we couldn't answer)

"Who are Tony Stark's teammates?" — impossible in the LPG (only `MEMBER_OF` edges
to an `Organization`). After the `TEAMMATE_OF` inference rule, it is answerable.

## Status — done & verified ✅

Ran the whole pipeline on the group's Neo4j Aura instance (the one holding the
Task 1 LPG):

- Ontology loaded via rdflib-neo4j (75 triples).
- `INSTANCE_OF`: all 45 LPG nodes linked to their class (0 unlinked).
- Domain/range check: **0 violations** (and confirmed it flags an injected bad edge).
- Inference: **116 `COSTAR_OF` + 28 `TEAMMATE_OF`** edges (`inferred: true`).
- Final graph: 67 nodes, 311 relationships.

Full results in `report/task2_notes.md`. Part 3 (GraphRAG chatbot) is not part
of my scope.

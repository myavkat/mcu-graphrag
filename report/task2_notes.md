# Task 2 Report Notes (Ontology and Inference Layer), Final Project (Phases 1-6)

## Artifacts added on top of the explicit LPG

| Artifact | File |
|---|---|
| RDFS ontology (Turtle) | `ontology/mcu_ontology.ttl` |
| rdflib builder and rdflib-neo4j loader | `ontology/build_ontology.py` |
| `INSTANCE_OF` links (node to class) | `cypher/02_instance_of.cypher` |
| Domain/range consistency check | `cypher/03_domain_range_check.cypher` |
| Chained inference rules (`inferred: true`) | `cypher/04_inference_rules.cypher` |
| Consolidated export including ontology and inference | `cypher/all_in_one_export.cypher` |

**Ontology shape.** The ontology has 17 classes and 26 typed properties (scaled up from the 8-class and 14-property Assignment 4 ontology to cover the Phases 1-6 universe). The class and property local names are identical to the LPG labels and relationship types, so the two layers match automatically.

- **Class hierarchy: 3 branches, 2 levels deep** (requirement: at least 4-5 classes, at least 2 levels):
  - `Character` to `Hero`, `Ally`, `Villain`, `AIEntity`
  - `Work` to `Film`, `Series`
  - `Artifact` to `Weapon`, `InfinityStone`, `Relic`
  - standalone: `Director`, `Organization`, `Phase`, `Location`, `Universe`
- `rdfs:domain` and `rdfs:range` are declared for all 26 relationship types against the most general class that holds for every edge in the live data (for example `APPEARED_IN`: domain `Character`, range `Work`; `DIRECTED`: domain `Director`, range `Work`; `FEATURED_IN`: domain `Artifact`, range `Work`; `PART_OF_PHASE`: domain `Work`, range `Phase`). The abstract super-classes (`Character`, `Work`, `Artifact`) carry no direct instances. Every data node label is a leaf class, and the `subClassOf` chain lets one domain/range rule cover all leaf subtypes.

**Loading method.** `rdflib-neo4j` is used with `HANDLE_VOCAB_URI_STRATEGY.IGNORE`. Each RDF resource becomes a `(:Resource:Class)` or `(:Resource:Property)` node carrying a `uri` and `label`; the predicates `rdfs:subClassOf`, `rdfs:domain`, `rdfs:range` become `[:subClassOf]`, `[:domain]`, `[:range]` relationships. Total: **147 triples imported** (17 classes + 26 properties, labels and RDF types included).

**INSTANCE_OF.** All **181** data nodes are linked to their class node by matching the class URI local name to the node label. Unlinked nodes: 0.

## Report (a): Before and after for the Task 1 question

> "In the LPG stage I could not answer 'Who are Tony Stark's teammates?' because the graph only stored `MEMBER_OF` edges from each character to an `Organization` node and contained no direct character-to-character relationship. After the ontology and inference layer this is answerable, and the chained rule goes one step further than Assignment 4."

**After inference:**

- `TEAMMATE_OF` (Rule 1) returns Tony Stark's 11 teammates: Bruce Banner, Clint Barton, Natasha Romanoff, Sam Wilson, Steve Rogers, Thor, Vision and Wanda Maximoff (Avengers) plus Howard Stark, Obadiah Stane and Pepper Potts (Stark Industries).
- `ALLY_OF` (Rule 3, two-hop composition on Rule 1) adds indirect connections that are not direct teammates: Bucky Barnes (via Steve Rogers), Nick Fury and Phil Coulson (via Natasha Romanoff / Clint Barton).

**Rule-semantics caveats:**

1. `TEAMMATE_OF` uses shared `Organization` membership (`same_org`). Because Stark Industries is an organization, Obadiah Stane (Villain), Howard Stark (Ally) and Pepper Potts (Ally) are counted as Tony Stark's teammates. The verified Task 4 comparison remains Tony Stark 11 versus Steve Rogers 9; the counts include this rule behavior.
2. Rule 3 is a two-hop composition `(a)-[:TEAMMATE_OF]-(z)-[:TEAMMATE_OF]-(b)` with `a.name < b.name` and no direct `TEAMMATE_OF` link. It is not a recursive transitive closure. On the live graph it produces 50 `ALLY_OF` edges, which equal all non-direct pairs at distance 2. The full non-direct `TEAMMATE_OF` closure contains 113 pairs, so 63 pairs that first appear at 3 or more hops are not materialized.
3. Rule 3 creates 8 Villain-Hero `ALLY_OF` edges: 7 connect Obadiah Stane to Avengers heroes via Tony Stark, and 1 connects Sentry to Steve Rogers via Bucky Barnes. It also creates 1 Villain-AIEntity edge between Obadiah Stane and Vision. Domain/range validation still passes because `ALLY_OF` has domain and range `Character`.

## Report (b): Ontology excerpt, domain/range check, loading method

**RDFS ontology excerpt (Turtle):**

```turtle
mcu:Character a rdfs:Class ; rdfs:label "Character" .
mcu:Hero  a rdfs:Class ; rdfs:label "Hero"  ; rdfs:subClassOf mcu:Character .
mcu:Work  a rdfs:Class ; rdfs:label "Work" .
mcu:Film  a rdfs:Class ; rdfs:label "Film"  ; rdfs:subClassOf mcu:Work .
mcu:Artifact a rdfs:Class ; rdfs:label "Artifact" .
mcu:Weapon   a rdfs:Class ; rdfs:label "Weapon" ; rdfs:subClassOf mcu:Artifact .

mcu:APPEARED_IN a rdf:Property ; rdfs:label "APPEARED_IN" ;
    rdfs:domain mcu:Character ; rdfs:range mcu:Work .
mcu:PART_OF_PHASE a rdf:Property ; rdfs:label "PART_OF_PHASE" ;
    rdfs:domain mcu:Work ; rdfs:range mcu:Phase .
```

**Domain/range check result:** `cypher/03_domain_range_check.cypher` returns 0 rows (no violations and no relationship type missing from the ontology) across explicit, inferred and Wikidata edges. The query uses an `OPTIONAL MATCH` for the ontology property so an untyped relationship cannot be silently dropped. The positive-control demo in the file now uses the concrete `:Weapon` label (`Thor -MEMBER_OF-> Mjolnir`). On the live graph this temporary edge produced one expected violation row (`domain_violated=true`, `range_violated=true`) and was deleted, leaving 1565 relationships and 0 check rows.

**Loading method used:** `rdflib-neo4j`.

## Inference rules output (requirement: at least 15 new relationships)

Three chained rules (a transitive-style composition combined with rule-based inference), each created edge marked `inferred: true`. Actual counts on the live graph:

| Rule | Type | Pattern | Edges |
|---|---|---|---:|
| 1. `TEAMMATE_OF` | rule-based | same `Organization` via `MEMBER_OF` | **77** |
| 2. `COSTAR_OF` | rule-based | same work via `APPEARED_IN` | **428** |
| 3. `ALLY_OF` | two-hop composition, chained on Rule 1 | `(a)-[:TEAMMATE_OF]-(z)-[:TEAMMATE_OF]-(b)`, no direct link | **50** |

**Total: 555 inferred relationships** (requirement minimum: 15). Each `TEAMMATE_OF` edge records its shared `teams`, each `COSTAR_OF` edge records its shared `works` and `work_count`, and each `ALLY_OF` edge records its common teammate(s) in `via`. All three types are declared in the ontology with domain and range `Character`, so they also pass the domain/range check.

## Verified run (live Neo4j database)

- Ontology loaded via `rdflib-neo4j`: **147 triples** (17 Class and 26 Property nodes).
- `INSTANCE_OF`: all **181** data nodes linked (0 unlinked).
- Domain/range check: **0 violations**; positive control with `:Weapon` confirmed one violation and was removed.
- Inference: **77 `TEAMMATE_OF` + 428 `COSTAR_OF` + 50 `ALLY_OF` = 555** edges with `inferred: true`.
- Final graph: **224 nodes** (181 data nodes + 17 Class + 26 Property) and **1565 relationships** (768 explicit plus Wikidata + 181 `INSTANCE_OF` + 555 inferred + 61 ontology `subClassOf`/`domain`/`range`).

# Task 2 Report Notes (Ontology & Inference Layer) — Final Project (Phases 1–6)

## What was added on top of the explicit LPG

| Artefact | File |
|---|---|
| RDFS ontology (Turtle) | `ontology/mcu_ontology.ttl` |
| rdflib builder + rdflib-neo4j loader | `ontology/build_ontology.py` |
| INSTANCE_OF links (node → class) | `cypher/02_instance_of.cypher` |
| Domain/range consistency check | `cypher/03_domain_range_check.cypher` |
| Chained inference rules (`inferred: true`) | `cypher/04_inference_rules.cypher` |

**Ontology shape.** 17 classes and 26 typed properties (scaled up ~2× from the
8-class / 14-property Assignment #4 ontology to cover the Phases 1–6 universe).
The class/property local-names are identical to the LPG labels and relationship
types, so the two layers match automatically.

- **Class hierarchy — 3 branches, 2 levels deep** (requirement: ≥ 4–5 classes,
  ≥ 2 levels):
  - `Character` → `Hero`, `Ally`, `Villain`, `AIEntity`
  - `Work` → `Film`, `Series`
  - `Artifact` → `Weapon`, `InfinityStone`, `Relic`
  - standalone: `Director`, `Organization`, `Phase`, `Location`, `Universe`
- `rdfs:domain` / `rdfs:range` declared for all 26 relationship types, stated
  against the most general class that still holds for every edge in the live data
  (e.g. `APPEARED_IN`: domain `Character`, range `Work`; `DIRECTED`: domain
  `Director`, range `Work`; `FEATURED_IN`: domain `Artifact`, range `Work`;
  `PART_OF_PHASE`: domain `Work`, range `Phase`). The abstract super-classes
  (`Character`, `Work`, `Artifact`) carry no direct instances — every node label
  is a leaf class and the `subClassOf` chain is what lets one domain/range rule
  cover all leaf subtypes.

**Loading method.** `rdflib-neo4j` (the required method), with
`HANDLE_VOCAB_URI_STRATEGY.IGNORE`. Each RDF resource becomes a
`(:Resource:Class)` or `(:Resource:Property)` node carrying a `uri`; the
predicates `rdfs:subClassOf`, `rdfs:domain`, `rdfs:range` become
`[:subClassOf]`, `[:domain]`, `[:range]` relationships. → **147 triples imported.**

**INSTANCE_OF.** All **181** data nodes are linked to their class node by matching
the class URI's local-name to the node's label (e.g. every `:Hero` node → the
`Hero` class node). 0 unlinked.

## Report (a) — Before / after for the Task-1 question

> *"In the LPG stage I could not answer **"Who are Tony Stark's teammates?"**
> because the graph only stored `MEMBER_OF` edges from each character to an
> `Organization` node and contained no direct character-to-character
> relationship. After the ontology + inference layer this is answerable, and the
> chained rule goes one step further than Assignment #4."*

**After inference:**
- `TEAMMATE_OF` (Rule 1) → Tony Stark's 11 teammates: Bruce Banner, Clint Barton,
  Natasha Romanoff, Sam Wilson, Steve Rogers, Thor, Vision, Wanda Maximoff
  (Avengers) + Howard Stark, Obadiah Stane, Pepper Potts (Stark Industries).
- `ALLY_OF` (Rule 3, transitive — **chained on Rule 1**) → people reachable only
  via a shared teammate, not direct teammates: **Bucky Barnes** (via Steve Rogers),
  **Nick Fury** and **Phil Coulson** (via Natasha Romanoff / Clint Barton). These
  exist in the graph *only* because Rule 3 consumes the edges Rule 1 produced.

## Report (b) — Ontology excerpt, domain/range check, loading method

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

**Domain/range check result:** running `cypher/03_domain_range_check.cypher`
returns **0 rows → no violations**, across explicit, inferred, and Wikidata edges.
To demonstrate the check actually catches errors, injecting one illegal edge
(`Film -MEMBER_OF-> Weapon`) makes the query report it as a violation
(`domain_violated=true, range_violated=true`); it returns to 0 after the edge is
deleted.

**Loading method used:** `rdflib-neo4j`.

## Inference rules output (≥ 15 new relationships, required)

Three **chained** rules (a transitive rule combined with rule-based inferences),
each created edge marked `inferred: true`. Actual counts from the run on the
group's Neo4j Aura instance:

| Rule | Type | Pattern | Edges |
|---|---|---|---|
| 1. `TEAMMATE_OF` | rule-based | same `Organization` via `MEMBER_OF` | **77** |
| 2. `COSTAR_OF` | rule-based | same `Work` via `APPEARED_IN` | **428** |
| 3. `ALLY_OF` | **transitive, chained on Rule 1** | `(a)-TEAMMATE_OF-(z)-TEAMMATE_OF-(b)`, no direct link | **50** |

**Total: 555 inferred relationships** (far above the required minimum of 15).
Each `TEAMMATE_OF` records its shared `teams`, each `COSTAR_OF` its shared
`works`, and each `ALLY_OF` the common teammate(s) in `via`. All three types are
declared in the ontology (domain = range = `Character`), so they also pass the
domain/range check.

## Verified run (group's Neo4j Aura instance)

- Ontology loaded via rdflib-neo4j → **147 triples** (17 class + 26 property nodes).
- `INSTANCE_OF`: all **181** data nodes linked to their class (0 unlinked).
- Domain/range check: **0 violations**; positive control confirmed it flags an
  injected `Film -MEMBER_OF-> Weapon` edge, then removed.
- Inference: **77 `TEAMMATE_OF` + 428 `COSTAR_OF` + 50 `ALLY_OF` = 555** edges
  (`inferred: true`), which also pass the domain/range check.
- Final graph: **224 nodes** (181 data + 17 Class + 26 Property),
  **1565 relationships** (768 explicit+Wikidata + 181 INSTANCE_OF + 555 inferred
  + 61 ontology `subClassOf`/`domain`/`range`).

# Task 2 Report Notes (Ontology & Inference Layer)

## What was added on top of the Task 1 LPG

| Artefact | File |
|---|---|
| RDFS ontology (Turtle) | `ontology/mcu_ontology.ttl` |
| rdflib builder + rdflib-neo4j loader | `ontology/build_ontology.py` |
| INSTANCE_OF links (node → class) | `cypher/02_instance_of.cypher` |
| Domain/range consistency check | `cypher/03_domain_range_check.cypher` |
| Inference rules (`inferred: true`) | `cypher/04_inference_rules.cypher` |

**Ontology shape.** 8 classes and 14 typed properties. The class/property local
names are identical to the LPG labels and relationship types, so the two layers
match automatically.

- Classes: `Character` (super-class) with subclasses `Hero`, `Ally`, `Villain`
  (`rdfs:subClassOf`), plus standalone `Director`, `Film`, `Organization`, `Artifact`.
- `rdfs:domain` / `rdfs:range` declared for all 14 relationship types
  (e.g. `APPEARED_IN`: domain `Character`, range `Film`; `DIRECTED`: domain
  `Director`, range `Film`; `FEATURED_IN`: domain `Artifact`, range `Film`).

**Loading method.** `rdflib-neo4j` (the required method), with
`HANDLE_VOCAB_URI_STRATEGY.IGNORE`. Each RDF resource becomes a
`(:Resource:Class)` or `(:Resource:Property)` node carrying a `uri`; the
predicates `rdfs:subClassOf`, `rdfs:domain`, `rdfs:range` become
`[:subClassOf]`, `[:domain]`, `[:range]` relationships.

**INSTANCE_OF.** Every one of the 45 LPG nodes is linked to its class node by
matching the class URI's local-name to the node's label (e.g. every `:Hero`
node → the `Hero` class node).

## Report (a) — Before / after for the Task-1 question

> *"In the LPG stage I could not answer **"Who are Tony Stark's teammates?"**
> because the graph only stored `MEMBER_OF` edges from each character to an
> `Organization` node (Avengers, S.H.I.E.L.D., Stark Industries) and contained
> no direct character-to-character `TEAMMATE_OF` relationship. After adding the
> ontology and the inference rule (two characters in the same team →
> `TEAMMATE_OF`), the `TEAMMATE_OF` relationship became part of the graph and I
> can now answer this question."*

**After inference**, `MATCH (t {name:"Tony Stark"})-[:TEAMMATE_OF]-(mate) RETURN mate.name`
returns his Avengers teammates (Bruce Banner, Thor, Steve Rogers, Natasha
Romanoff, Clint Barton) and his Stark Industries colleagues (Pepper Potts,
Howard Stark, Obadiah Stane) — none of which existed as explicit edges in Task 1.
The same holds for `COSTAR_OF` (two characters appearing in the same film).

## Report (b) — Ontology excerpt, domain/range check, loading method

**RDFS ontology excerpt (Turtle):**

```turtle
mcu:Character a rdfs:Class ; rdfs:label "Character" .
mcu:Hero a rdfs:Class ; rdfs:label "Hero" ; rdfs:subClassOf mcu:Character .

mcu:APPEARED_IN a rdf:Property ; rdfs:label "APPEARED_IN" ;
    rdfs:domain mcu:Character ; rdfs:range mcu:Film .
mcu:DIRECTED a rdf:Property ; rdfs:label "DIRECTED" ;
    rdfs:domain mcu:Director ; rdfs:range mcu:Film .
mcu:FEATURED_IN a rdf:Property ; rdfs:label "FEATURED_IN" ;
    rdfs:domain mcu:Artifact ; rdfs:range mcu:Film .
```

**Domain/range check result:** running `cypher/03_domain_range_check.cypher`
returns **0 rows → no violations**. Every relationship respects the declared
domain and range (`APPEARED_IN` is always `Character → Film`, `MEMBER_OF` is
always `Character → Organization`, `FEATURED_IN` is always `Artifact → Film`,
etc.). To demonstrate the check actually catches errors, the file ends with a
commented-out block that injects one illegal edge (`Film -MEMBER_OF-> Artifact`),
which the query then reports as a single violation row before it is deleted.

**Loading method used:** `rdflib-neo4j`.

## Inference rule output (≥ 3 new relationships, required)

Both rules mark every created edge with `inferred: true`:

- **`COSTAR_OF`** — `(x)-[:APPEARED_IN]->(f:Film)<-[:APPEARED_IN]-(y)`. Produces
  tens of edges (e.g. 12 characters share *The Avengers* alone, giving 66 pairs
  for that film before de-duplication). Each edge records `films` / `film_count`.
- **`TEAMMATE_OF`** — `(x)-[:MEMBER_OF]->(o:Organization)<-[:MEMBER_OF]-(y)`.
  Produces the intra-team pairs for the Avengers (15), S.H.I.E.L.D. (6),
  Stark Industries (6), Hydra (1) and the Howling Commandos (1). Each edge
  records the shared `teams`.

Verification query (end of `04_inference_rules.cypher`):
`MATCH ()-[r]->() WHERE r.inferred = true RETURN type(r), count(*)` — both counts
are well above the required minimum of 3.

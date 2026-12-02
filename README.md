# mcu-graphrag

INF 528 – Assignment #4: Knowledge Graph Construction (`LPG + Ontology + Inference = KG`) and GraphRAG (Text2Cypher) Chatbot on **Marvel Cinematic Universe (MCU) – Phase 1**.

## Structure

- `data/` — Selected 5 Wikipedia source pages and flat entity/relationship list
- `cypher/` — Neo4j Cypher scripts
- `ontology/` — RDFS ontology (Turtle) and the rdflib/rdflib-neo4j loader
- `report/` — Report notes and deliverables

## Running Task 1 (LPG)

Run `cypher/01_lpg_create.cypher` in Neo4j Browser or Aura to create the 45-node, 91-relationship Labeled Property Graph.

## Running Task 2 (Ontology & Inference → Knowledge Graph)

1. Install deps and set your Neo4j credentials (never commit them):

   ```bash
   pip install -r requirements.txt
   export NEO4J_URI="neo4j+s://xxxx.databases.neo4j.io"
   export NEO4J_USER="neo4j"
   export NEO4J_PASSWORD="********"
   ```

2. Build the RDFS ontology with `rdflib` and load it into Neo4j with `rdflib-neo4j`:

   ```bash
   python ontology/build_ontology.py      # writes ontology/mcu_ontology.ttl, then loads it
   ```

3. In Neo4j Browser (or `cypher-shell`), run in order:
   - `cypher/02_instance_of.cypher` — links every LPG node to its ontology class (`INSTANCE_OF`).
   - `cypher/03_domain_range_check.cypher` — checks `rdfs:domain`/`rdfs:range` (returns no rows = no violations).
   - `cypher/04_inference_rules.cypher` — materialises `COSTAR_OF` / `TEAMMATE_OF` (marked `inferred: true`).

See `report/task2_notes.md` for the before/after answers and the domain/range result.

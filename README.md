# mcu-graphrag

INF 528 – Assignment #4: Knowledge Graph Construction (`LPG + Ontology + Inference = KG`) and GraphRAG (Text2Cypher) Chatbot on **Marvel Cinematic Universe (MCU) – Phase 1**.

**Live Demo:** [mcu-graphrag.myavkat.com](https://mcu-graphrag.myavkat.com)

## Web App (`web/`)

Interactive Astro + React web interface backed by Neo4j and OpenRouter Text2Cypher (all Neo4j and LLM calls run server-side with read-only Cypher guardrails and per-IP/global rate limiting).

![S.H.I.E.L.D. Tactical Database HUD showing the 45-node MCU Phase 1 graph](assets/web-hud.png)

![Live Text2Cypher query showing generated read-only Cypher, Neo4j result, answer with provenance, and focused subgraph](assets/web-graphrag-query.png)

## Structure

- `data/` — Selected 5 Wikipedia source pages and flat entity/relationship list
- `cypher/` — Neo4j Cypher scripts
- `ontology/` — RDFS ontology (Turtle) and the rdflib/rdflib-neo4j loader
- `report/` — Report notes and deliverables
- `slides/` — Beamer presentation deck
- `web/` — Hosted GraphRAG web app and VPS deployment templates
- [`MCU_GraphRAG.ipynb`](MCU_GraphRAG.ipynb) — Google Colab chatbot and five test cases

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

## Running Task 3 (GraphRAG Chatbot)

1. Open [`MCU_GraphRAG.ipynb`](MCU_GraphRAG.ipynb) in Google Colab. Use a Neo4j database with Tasks 1 and 2 already loaded.
2. In Colab Secrets (the key icon), add `NEO4J_URI`, `NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_DATABASE`, and `OPENROUTER_API_KEY`. Enable notebook access for each secret. Credentials for reproducing the tests can be provided privately upon request.
3. Run the setup and chatbot cells, then run the five test cells. To ask a new question, call `ask("Your question")` in a new cell.

The chatbot uses the same OpenRouter model for Cypher generation and answer generation. Each test displays the question, Cypher, raw Neo4j result, and answer with explicit or inferred relationship provenance. The five tests cover relationship lookup, entity information, path finding, listing, and comparison.

## Disclaimer

This repository and its hosted web interface are an unofficial, non-commercial, fan-made academic coursework project created for educational purposes only. This project is not affiliated with, sponsored by, endorsed by, or associated with Marvel Entertainment, Marvel Studios, The Walt Disney Company, or any of their subsidiaries or affiliates. All character names, film titles, logos, imagery, and related trademarks remain the property of their respective copyright and trademark holders.

# mcu-graphrag

INF 528 – Final Project: Scaling the Knowledge Graph (`LPG + Ontology + Inference + Wikidata = KG`) and GraphRAG (Text2Cypher) System on **Marvel Cinematic Universe (MCU) – Phases 1–6**.

> The original Assignment #4 (Phase 1) snapshot is preserved at git tag `assignment-4`.

## Structure

- `data/` — Verified Wikipedia/Wikidata source register (`data/sources.md`) and Phase 1 archive (`data/sources/`)
- `cypher/` — Neo4j Cypher scripts (`01_lpg_create.cypher` for Step 1 LPG; `05_wikidata_enrichment.cypher` for Step 6 Wikidata enrichment; Steps 2–5 scripts to be added by teammates)
- `wikidata/` — Reproducible Wikidata SPARQL enrichment pipeline (`fetch_wikidata.py`), entity-linking table (`wikidata_links.csv`), cached SPARQL output (`wikidata_cache.json`), and ambiguity report with Wikidata-only chatbot queries (`ambiguity_report.md`)
- `docs/STEP1_STEP6_SUMMARY.md` — Factual schema reference for Step 1 and Step 6 (labels, properties, relationships, provenance)
- `ontology/`, `MCU_GraphRAG.ipynb`, `report/`, `slides/`, `web/` — Carried over from Assignment #4 for teammates to extend in Steps 2–5

## Graph Overview (Steps 1 & 6)

- **Step 1 Explicit LPG (`cypher/01_lpg_create.cypher`)**: 160 nodes (23 Films, 6 Series, 23 Heroes, 18 Villains, 23 Allies, 6 AIEntities, 22 Directors, 13 Organizations, 5 InfinityStones, 5 Weapons, 1 Relic, 5 Locations, 4 Universes, 6 Phases) and 449 explicit relationships (`provenance: "explicit"`).
- **Step 6 Wikidata Enrichment (`cypher/05_wikidata_enrichment.cypher`)**: 138/145 nodes linked (136 unique QIDs verified live), 319 `source: "wikidata"` edges (`PRESENT_IN_WORK`, `DISTRIBUTED_BY`, `PRODUCED_BY`), and 21 additional `:Organization` nodes (181 total nodes, 768 total explicit + Wikidata edges). Independent of Step 2 ontology/inference choices.

## Running Steps 1 & 6

1. Run `cypher/01_lpg_create.cypher` in Neo4j Browser or `cypher-shell` to create the 160-node, 449-edge MCU Phases 1–6 LPG.
2. Run `cypher/05_wikidata_enrichment.cypher` to apply Wikidata properties (`wikidata_id`, `box_office_usd`, `duration_minutes`, `imdb_id`, etc.) and `source: "wikidata"` relationships.
3. To rebuild the Wikidata enrichment from the local cache or refresh live from Wikidata SPARQL:

   ```bash
   python wikidata/fetch_wikidata.py --offline   # deterministic replay from wikidata_cache.json
   python wikidata/fetch_wikidata.py --refresh   # live SPARQL refresh
   ```

See [`docs/STEP1_STEP6_SUMMARY.md`](docs/STEP1_STEP6_SUMMARY.md) for the exact labels, properties, and relationships available to Steps 2–5.

## Disclaimer

This repository and its hosted web interface are an unofficial, non-commercial, fan-made academic coursework project created for educational purposes only. This project is not affiliated with, sponsored by, endorsed by, or associated with Marvel Entertainment, Marvel Studios, The Walt Disney Company, or any of their subsidiaries or affiliates. All character names, film titles, logos, imagery, and related trademarks remain the property of their respective copyright and trademark holders.

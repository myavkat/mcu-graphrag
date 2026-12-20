# MCU GraphRAG final project

INF 528 final project on a curated MCU Phases 1-6 knowledge graph.

## Structure

| Path | Purpose |
| --- | --- |
| `MCU_GraphRAG_final.ipynb` | Main Colab notebook with saved question outputs and evaluation. |
| `cypher/` | Graph creation, ontology links, validation, inference, enrichment and indexes. |
| `data/` | Source register and source material. |
| `ontology/` | RDFS ontology and loading tools. |
| `wikidata/` | Entity links, cached data and enrichment code. |
| `shared/chatbot_config.json` | Schema, prompts and model defaults shared with the web application. |
| `chatbot/colab_simple.py` | Text copy of the main notebook setup, chatbot and grading code. |
| `evaluation/cases.json` | Fifteen natural questions and reference queries. |
| `evaluation/gold.json` | Gold answers and expected graph results. |
| `evaluation/neo4j_verification.json` | Recorded read-only graph verification. |
| `evaluation/results/initial/` | Initial partial responses retained for error analysis. |
| `evaluation/results/final/` | Final responses and reviewed evaluation CSV. |
| `performance/` | Indexing and schema-pruning measurement scripts. |
| `report/` | Existing Task 2 and Task 5 notes. The final report is not written yet. |
| `web/` | Optional web application and deployment files. |
| `docs/COLAB_QUICKSTART_TR.md` | Step-by-step Colab instructions. |

The graph contains 160 explicit nodes and 449 explicit relationships before enrichment. Wikidata adds 21 nodes and 319 relationships. Ontology and inference were verified separately. See `docs/STEP1_STEP6_SUMMARY.md` and the Task 2 notes for the recorded counts and semantics.

## Colab chatbot and evaluation

Upload `MCU_GraphRAG_final.ipynb` to Google Colab. A GPU is not required.

Add these Colab Secrets and allow notebook access:

- `NEO4J_URI`
- `NEO4J_USERNAME`
- `NEO4J_PASSWORD`
- `NEO4J_DATABASE`
- `OPENROUTER_API_KEY`

The selected model is `nvidia/nemotron-3.5-super-vl:free`. Run the installation and definition cells first, then individual question cells. Each question normally requires two model calls. Retries consume additional requests. The notebook can reuse a stored graph result when only the answer needs to be regenerated.

The notebook has three questions for each of five types. Reference queries and gold answers are not passed to the model. Judge final answers for factual completeness, correct source attribution and valid paths. Alternative valid shortest paths are accepted.

The final reviewed CSV records 15 correct answers out of 15. Some answers were regenerated after general prompt corrections. Initial partial responses are retained for error analysis. The CSV contains manual judgments and is not an independent automated score.

Download `chatbot_results.json` and `evaluation_results.csv` from Colab and keep final copies under `evaluation/results/final/`. Save the notebook after running its evaluation cells. Model availability and free quotas are controlled by the provider.

## Local Python tools

From the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\Activate.ps1
```

Create `.env` in the repository root with NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD and NEO4J_DATABASE. Set NEO4J_USER for the ontology loader. The ontology loader reads environment variables. The Cypher runner and performance scripts read `.env` from the current working directory.

Run these graph stages on a separate development database when rebuilding:

1. `cypher/01_lpg_create.cypher`
2. `cypher/05_wikidata_enrichment.cypher`
3. `python ontology/build_ontology.py`
4. `python ontology/run_cypher.py cypher/02_instance_of.cypher`
5. `python ontology/run_cypher.py cypher/03_domain_range_check.cypher`
6. `python ontology/run_cypher.py cypher/04_inference_rules.cypher`
7. `python ontology/run_cypher.py cypher/06_indexes.cypher`

The loader expects `NEO4J_USERNAME` and also accepts the legacy `NEO4J_USER` variable. The CREATE script is for a fresh graph. Do not reload it into the evaluated database without preparing that database first.

For cached Wikidata replay:

```powershell
python wikidata/fetch_wikidata.py --offline
```

Performance scripts:

```powershell
python performance/measure_indexing.py
python performance/measure_schema_pruning.py
```

The indexing benchmark temporarily drops and recreates name indexes. The schema-pruning script makes model requests when an OpenRouter key is configured. Do not run either script as a connection check.

## Optional web application

```powershell
cd web
npm ci
npm run dev
```

Fill Neo4j credentials and the selected provider key. For OpenRouter, leave `OPENCODE_GO_API_KEY` empty and set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`. A key does not choose a model by itself. For local development use `SITE_URL=http://127.0.0.1:4321`, `ALLOWED_ORIGINS=http://127.0.0.1:4321,http://localhost:4321` and `TRUST_PROXY=false`.

Open `http://127.0.0.1:4321`. Restart after credential changes. See `web/deploy/DEPLOY.md` for deployment instructions. Web inference remains a separate validation from the recorded Colab evaluation.

## Prepare an output-free notebook copy

The main notebook keeps its execution evidence. To produce a separate clean copy without overwriting it:

```powershell
python scripts/build_colab.py
```

The output is `output/MCU_GraphRAG_final_clean.ipynb`. It clears saved outputs, execution counts and manual grades without running any cell. The main notebook remains unchanged.

## Submission

The final report and presentation will be prepared separately in English. The original Assignment 4 report and slides remain in `report/` and `slides/`. Add the repository and course Pull Request links before submission. No commit or push is required to run the local files.

Do not include `.env`, credentials, local virtual environments, installed dependencies or local backups in the submission.

## Disclaimer

This repository and its hosted web interface are an unofficial, non-commercial, fan-made academic coursework project created for educational purposes only. This project is not affiliated with, sponsored by, endorsed by, or associated with Marvel Entertainment, Marvel Studios, The Walt Disney Company, or any of their subsidiaries or affiliates. All character names, film titles, logos, imagery, and related trademarks remain the property of their respective copyright and trademark holders.

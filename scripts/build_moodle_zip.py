"""Build and verify the Moodle submission ZIP for INF528 Final Project Group 3.

Output: dist/INF528_FinalProject_Group3_MCU.zip

The ZIP includes the required deliverables plus supporting source and evidence.
It excludes the assignment brief (INF528_FinalProject.pdf), Assignment 4 clutter,
credentials, .git, node_modules, dist, build caches and temporary files.
"""
import argparse
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

INCLUDE_FILES = [
    "README.md",
    "requirements.txt",
    "MCU_GraphRAG_final.ipynb",
    "cypher/01_lpg_create.cypher",
    "cypher/02_instance_of.cypher",
    "cypher/03_domain_range_check.cypher",
    "cypher/04_inference_rules.cypher",
    "cypher/05_wikidata_enrichment.cypher",
    "cypher/06_indexes.cypher",
    "cypher/all_in_one_export.cypher",
    "ontology/build_ontology.py",
    "ontology/mcu_ontology.ttl",
    "ontology/run_cypher.py",
    "data/sources.md",
    "wikidata/ambiguity_report.md",
    "wikidata/fetch_wikidata.py",
    "wikidata/wikidata_cache.json",
    "wikidata/wikidata_links.csv",
    "shared/chatbot_config.json",
    "chatbot/colab_simple.py",
    "evaluation/cases.json",
    "evaluation/gold.json",
    "evaluation/neo4j_verification.json",
    "evaluation/ERROR_ANALYSIS.md",
    "evaluation/results/initial/chatbot_results.json",
    "evaluation/results/initial/metadata.json",
    "evaluation/results/final/chatbot_results.json",
    "evaluation/results/final/evaluation_results.csv",
    "performance/measure_indexing.py",
    "performance/measure_schema_pruning.py",
    "performance/indexing_results.json",
    "performance/indexing_results.md",
    "performance/schema_pruning_results.json",
    "performance/schema_pruning_results.md",
    "report/report.pdf",
    "report/report.tex",
    "report/task2_notes.md",
    "report/FATIH_PART_TASK2.md",
    "report/FATIH_PART_TASK5.md",
    "slides/presentation.pdf",
    "slides/presentation.pptx",
    "scripts/build_colab.py",
    "scripts/build_consolidated_cypher.py",
    "scripts/build_moodle_zip.py",
    "docs/COLAB_QUICKSTART_TR.md",
    "docs/STEP1_STEP6_SUMMARY.md",
    "assets/web-graphrag-query.png",
    "assets/web-hud.png",
]

INCLUDE_DIRS = [
    "data/sources",
    "web",
]

WEB_SKIP_DIRS = {"node_modules", "dist", ".astro", ".env", ".git"}
FORBIDDEN_NAMES = {
    ".env",
    "INF528_FinalProject.pdf",
    "Assignment4.pdf",
    "MCU_GraphRAG.ipynb",
}
FORBIDDEN_PARTS = {".git", "node_modules", "__pycache__", ".ipynb_checkpoints", ".venv"}


def collect_entries():
    entries = []
    missing = []
    for rel in INCLUDE_FILES:
        path = ROOT / rel
        if not path.is_file():
            missing.append(rel)
            continue
        entries.append(path)
    if missing:
        raise SystemExit("Missing required submission files:\n  " + "\n  ".join(missing))

    for rel_dir in INCLUDE_DIRS:
        base = ROOT / rel_dir
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file():
                continue
            rel_parts = path.relative_to(ROOT).parts
            if any(part in FORBIDDEN_PARTS for part in rel_parts):
                continue
            if rel_dir == "web" and any(part in WEB_SKIP_DIRS for part in rel_parts):
                continue
            if path.name == ".env" or path.suffix in {".log", ".pyc", ".aux", ".fdb_latexmk", ".fls", ".out", ".snm", ".nav", ".toc", ".synctex"}:
                continue
            if path.name == ".DS_Store":
                continue
            entries.append(path)

    # Deduplicate and sort by archive name.
    unique = {path.relative_to(ROOT).as_posix(): path for path in entries}
    return [unique[name] for name in sorted(unique)]


def build(zip_path: Path):
    entries = collect_entries()
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    if zip_path.exists():
        zip_path.unlink()
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in entries:
            arcname = path.relative_to(ROOT).as_posix()
            zf.write(path, arcname)
    return entries


def verify(zip_path: Path):
    errors = []
    with zipfile.ZipFile(zip_path) as zf:
        names = zf.namelist()
        bad = zf.testzip()
        if bad is not None:
            errors.append(f"corrupt entry: {bad}")
        if len(names) != len(set(names)):
            errors.append("duplicate archive entries")
        name_set = set(names)
        for required in INCLUDE_FILES:
            if required == "scripts/build_moodle_zip.py":
                continue
            if required not in name_set:
                errors.append(f"missing required entry: {required}")
            elif zf.getinfo(required).file_size == 0:
                errors.append(f"empty required entry: {required}")
        for name in names:
            parts = Path(name).parts
            if Path(name).name in FORBIDDEN_NAMES and not name.endswith(".env.example"):
                errors.append(f"forbidden file in ZIP: {name}")
            if any(part in FORBIDDEN_PARTS for part in parts):
                errors.append(f"forbidden path component in ZIP: {name}")
            if name.startswith("dist/") or name.endswith(".pyc"):
                errors.append(f"forbidden generated path in ZIP: {name}")
            if name.startswith(".env") or name.endswith("/.env") or ("/." + "env." in name and not name.endswith(".env.example")):
                errors.append(f"credential-like file in ZIP: {name}")
        total_uncompressed = sum(info.file_size for info in zf.infolist())
        total_compressed = zip_path.stat().st_size
    if errors:
        raise SystemExit("ZIP verification FAILED:\n  " + "\n  ".join(errors))
    return {
        "entries": len(names),
        "uncompressed_bytes": total_uncompressed,
        "zip_bytes": total_compressed,
        "top_level": sorted({name.split("/", 1)[0] for name in names}),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "dist/INF528_FinalProject_Group3_MCU.zip")
    args = parser.parse_args()
    entries = build(args.out)
    result = verify(args.out)
    print(f"Built {args.out.relative_to(ROOT)} from {len(entries)} source files")
    print(f"Verified entries={result['entries']} uncompressed_bytes={result['uncompressed_bytes']} "
          f"zip_bytes={result['zip_bytes']}")
    print("Top-level entries:", ", ".join(result["top_level"]))
    print("Forbidden entry check: PASSED")
    print("Required entry check: PASSED")


if __name__ == "__main__":
    main()

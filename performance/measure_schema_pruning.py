"""
INF 528 - Final Project - Task 5 (Performance Optimization): Schema pruning.

Compares injecting the FULL graph schema and entity catalog into the Text2Cypher
prompt versus injecting only the schema elements relevant to each question.

Two pruning views are reported per question:
  1. Label-pruned schema: only labels, properties and relationship types
     relevant to the question, with catalog entries filtered by those labels.
  2. Notebook-style entity pruning (`pick_entities` in chatbot/colab_simple.py):
     the catalog is reduced to entities mentioned in the question, both with
     the full schema and combined with the label-pruned schema.

It reports token cost with tiktoken (cl100k_base) and, only when an
OPENROUTER_API_KEY is configured, live response time for full versus pruned
prompts. Without a key the response-time measurement is skipped and recorded
as requiring an LLM-key re-run.

Usage:
    pip install -r requirements.txt
    python performance/measure_schema_pruning.py
    OPENROUTER_API_KEY=sk-... python performance/measure_schema_pruning.py

Reads Neo4j credentials from .env (NEO4J_URI / NEO4J_USERNAME / NEO4J_PASSWORD /
NEO4J_DATABASE) in the current working directory. Writes JSON and Markdown
evidence to performance/schema_pruning_results.json and .md.
"""
import json
import os
import re
import statistics
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from dotenv import dotenv_values
from neo4j import GraphDatabase
import tiktoken

HERE = Path(__file__).resolve().parent
cfg = dotenv_values(".env")
URI = os.environ.get("NEO4J_URI") or cfg.get("NEO4J_URI")
USER = os.environ.get("NEO4J_USERNAME") or os.environ.get("NEO4J_USER") or cfg.get("NEO4J_USERNAME") or cfg.get("NEO4J_USER")
PASSWORD = os.environ.get("NEO4J_PASSWORD") or cfg.get("NEO4J_PASSWORD")
DB = os.environ.get("NEO4J_DATABASE") or cfg.get("NEO4J_DATABASE") or "neo4j"
drv = GraphDatabase.driver(URI, auth=(USER, PASSWORD))
ENC = tiktoken.get_encoding("cl100k_base")
tok = lambda s: len(ENC.encode(s))

OPENROUTER_KEY = os.environ.get("OPENROUTER_API_KEY") or cfg.get("OPENROUTER_API_KEY")
MODEL = os.environ.get("OPENROUTER_MODEL", "nvidia/nemotron-3.5-super-vl:free")
# Response-time sampling: median of TIME_RUNS timed calls (+1 untimed warm-up)
# per prompt, so a single slow free-tier call does not skew the comparison.
TIME_RUNS = 3

# --- domain/range of every relationship type (mirrors the Task 2 ontology) ----
REL_SCHEMA = {
    "DIRECTED": ("Director", "Work"), "APPEARED_IN": ("Character", "Work"),
    "MEMBER_OF": ("Character", "Organization"), "ALLIED_WITH": ("Character", "Organization"),
    "FOUGHT": ("Character", "Character"), "KILLED": ("Character", "Character"),
    "PARENT_OF": ("Character", "Character"), "BROTHER_OF": ("Character", "Character"),
    "MENTORED": ("Character", "Character"), "VARIANT_OF": ("Character", "Character"),
    "REBUILT_FROM": ("Character", "Character"), "FROM_UNIVERSE": ("Character", "Universe"),
    "ORIGINATES_FROM": ("Character", "Location"), "CREATED": ("Character", "Artifact"),
    "WIELDS": ("Character", "Artifact"), "STOLE": ("Character", "Artifact"),
    "FEATURED_IN": ("Artifact", "Work"), "PART_OF_PHASE": ("Work", "Phase"),
    "SET_IN_UNIVERSE": ("Work", "Universe"), "SET_IN": ("Work", "Location"),
    "COSTAR_OF": ("Character", "Character"), "TEAMMATE_OF": ("Character", "Character"),
    "ALLY_OF": ("Character", "Character"), "PRESENT_IN_WORK": ("Character", "Work"),
    "DISTRIBUTED_BY": ("Work", "Organization"), "PRODUCED_BY": ("Work", "Organization"),
}
# abstract classes -> concrete leaf labels (so pruning can expand a super-class)
SUB = {
    "Character": ["Hero", "Ally", "Villain", "AIEntity"],
    "Work": ["Film", "Series"],
    "Artifact": ["Weapon", "InfinityStone", "Relic"],
}
EXPAND = lambda c: SUB.get(c, [c])

ALL_LABELS = ["Hero", "Ally", "Villain", "AIEntity", "Film", "Series", "Director",
              "Organization", "Weapon", "InfinityStone", "Relic", "Location",
              "Universe", "Phase"]
ALL_RELS = list(REL_SCHEMA)

# One question per type, with the labels + relationship types it actually needs.
# Q3 uses the verified 4-hop gold path for Eye of Agamotto -> Jon Favreau:
# (Eye of Agamotto:InfinityStone)-FEATURED_IN->(Doctor Strange:Film)
# -SET_IN_UNIVERSE->(Earth-616:Universe)<-SET_IN_UNIVERSE-(Iron Man:Film)
# <-DIRECTED-(Jon Favreau:Director).
# Q5 uses the actual Comparison question; Character expands to all concrete
# character labels because TEAMMATE_OF connects Hero, Ally, Villain and AIEntity.
QUESTIONS = [
    {"type": "Entity information", "q": "What is Tony Stark's alias?",
     "labels": ["Hero"], "rels": []},
    {"type": "Relationship", "q": "Which weapon does Thor wield?",
     "labels": ["Hero", "Weapon"], "rels": ["WIELDS"]},
    {"type": "Path-finding", "q": "How is the Eye of Agamotto connected to Jon Favreau?",
     "labels": ["InfinityStone", "Film", "Universe", "Director"],
     "rels": ["FEATURED_IN", "SET_IN_UNIVERSE", "DIRECTED"]},
    {"type": "Listing", "q": "List the heroes who are members of the Avengers.",
     "labels": ["Hero", "Organization"], "rels": ["MEMBER_OF"]},
    {"type": "Comparison", "q": "Who has more teammates, Tony Stark or Steve Rogers?",
     "labels": ["Character"], "rels": ["TEAMMATE_OF"]},
]


def introspect():
    """Return (props_by_label, catalog_for_rendering, match_catalog) from Neo4j."""
    props, catalog, match_catalog = {}, [], []
    with drv.session(database=DB) as s:
        for r in s.run("MATCH (n) WHERE n.uri IS NULL UNWIND labels(n) AS l "
                       "WITH l, keys(n) AS ks UNWIND ks AS k "
                       "RETURN l AS label, collect(DISTINCT k) AS props"):
            props[r["label"]] = sorted(r["props"])
        for r in s.run(
            "MATCH (n) WHERE n.uri IS NULL AND n.name IS NOT NULL "
            "RETURN n.name AS name, labels(n) AS labels, n.alias AS alias, "
            "n.real_name AS real_name ORDER BY name"
        ):
            labels = sorted(r["labels"])
            catalog.append({"name": r["name"], "labels": labels})
            match_catalog.append({
                "name": r["name"],
                "labels": labels,
                "alias": r["alias"],
                "real_name": r["real_name"],
            })
    return props, catalog, match_catalog


def pick_entities(question, catalog, limit=25):
    """Mirror chatbot/colab_simple.py pick_entities for catalog pruning."""
    q = question.lower()
    terms = lambda e: [t for t in (e.get("name"), e.get("alias"), e.get("real_name"))
                       if isinstance(t, str) and len(t) > 1]
    found = [e for e in catalog
             if any(re.search(r"(?<!\w)" + re.escape(t.lower()) + r"(?!\w)", q)
                    for t in terms(e))]
    covered = " ".join(t.lower() for e in found for t in terms(e))
    question_words = {
        "who", "what", "which", "how", "when", "where", "why", "does", "do",
        "did", "is", "are", "was", "were", "has", "have", "had", "can",
        "could", "list", "name",
    }
    words = [
        re.sub(r"'s$", "", w).lower()
        for i, w in enumerate(re.findall(r"[A-Za-z][\w'-]*", question))
        if w[0].isupper() and len(w) > 2
        and not (i == 0 and w.lower() in question_words)
    ]
    words = [w for w in words if w not in covered]
    for e in catalog:
        if e in found:
            continue
        if any(w in re.split(r"[\s:]+", t.lower()) for t in terms(e) for w in words):
            found.append(e)
    return found[:limit] if found else catalog


def schema_text(labels, rels, props, catalog_entries):
    """Render a schema block for the given labels, relationship types and catalog."""
    lines = ["=== GRAPH SCHEMA ===", "Node labels and properties:"]
    for lbl in sorted(labels):
        lines.append(f"  {lbl}: {', '.join(props.get(lbl, ['name']))}")
    lines.append("Relationships (domain -> range):")
    for rt in sorted(rels):
        d, r = REL_SCHEMA[rt]
        lines.append(f"  ({d})-[:{rt}]->({r})")
    lines.append("=== ENTITY CATALOG ===")
    lines.append(json.dumps(catalog_entries, separators=(",", ":")))
    return "\n".join(lines)


def call_llm(system, user, retries=5):
    """One OpenRouter chat call. Retries with exponential backoff on 429/5xx
    (the free tier rate-limits), returning (elapsed_ms, prompt_tokens)."""
    body = json.dumps({"model": MODEL, "temperature": 0,
                       "messages": [{"role": "system", "content": system},
                                    {"role": "user", "content": user}]}).encode()
    for attempt in range(retries):
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/chat/completions", data=body,
            headers={"Authorization": f"Bearer {OPENROUTER_KEY}",
                     "Content-Type": "application/json"})
        t0 = time.time()
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read())
            return round((time.time() - t0) * 1000), data.get("usage", {}).get("prompt_tokens")
        except (urllib.error.HTTPError, urllib.error.URLError) as exc:
            retryable = isinstance(exc, urllib.error.URLError) and not isinstance(exc, urllib.error.HTTPError)
            if isinstance(exc, urllib.error.HTTPError):
                retryable = exc.code in (429, 500, 502, 503, 504)
            if retryable and attempt < retries - 1:
                time.sleep(2 ** attempt)   # 1, 2, 4, 8, 16s
                continue
            raise


def time_prompt(system, user):
    """Warm-up once (untimed), then return the median of TIME_RUNS timed calls."""
    call_llm(system, user)
    samples = []
    for _ in range(TIME_RUNS):
        ms, _ = call_llm(system, user)
        samples.append(ms)
        time.sleep(0.5)
    return round(statistics.median(samples), 1)


def markdown_report(payload):
    lines = ["# Task 5 Schema-Pruning Token Evidence", ""]
    lines.append(f"Generated (UTC): {payload['generated_utc']}")
    lines.append("")
    lines.append(f"Catalog entries introspected live: {payload['catalog_entries']}. "
                 f"Encoding: {payload['encoding']}.")
    lines.append("")
    lines.append("| Question type | Example question | full tok | label-pruned tok | catalog-pruned tok (pick_entities) | combined tok | combined saved |")
    lines.append("|---|---|---:|---:|---:|---:|---:|")
    for row in payload["rows"]:
        lines.append(
            f"| {row['type']} | {row['question']} | {row['full_tokens']} | "
            f"{row['label_pruned_tokens']} | {row['catalog_pruned_tokens']} | "
            f"{row['combined_tokens']} | {row['combined_saved_pct']:.1f}% |"
        )
    avg = payload["averages"]
    lines.append(
        f"| Average | | {avg['full_tokens']} | {avg['label_pruned_tokens']} | "
        f"{avg['catalog_pruned_tokens']} | {avg['combined_tokens']} | "
        f"{avg['combined_saved_pct']:.1f}% |"
    )
    lines.append("")
    lines.append("Full = all 14 labels/properties, 26 relationship types, 181 catalog entries.")
    lines.append("Label-pruned = relevant labels/properties/relationships with catalog filtered by those labels.")
    lines.append("Catalog-pruned = full schema with catalog reduced by notebook pick_entities logic.")
    lines.append("Combined = relevant labels/properties/relationships with pick_entities catalog.")
    lines.append("")
    rt = payload["llm_response_time"]
    lines.append(f"LLM model: {rt['model']}.")
    lines.append(f"LLM response-time measurement: measured={rt['measured']}. {rt['note']}")
    lines.append("")
    if rt["measured"]:
        lines.append("| Question type | full-schema ms | combined-pruned ms | time saved |")
        lines.append("|---|---:|---:|---:|")
        for row in payload["rows"]:
            lines.append(f"| {row['type']} | {row['full_ms']} | {row['combined_ms']} | "
                         f"{row.get('time_saved_pct', 0)}% |")
        lines.append(f"| Average | {rt['avg_full_ms']} | {rt['avg_combined_ms']} | "
                     f"{rt['avg_time_saved_pct']}% |")
        lines.append("")
    return "\n".join(lines)


def main():
    props, catalog, match_catalog = introspect()
    full = schema_text(ALL_LABELS, ALL_RELS, props, catalog)
    full_tok = tok(full)
    print(f"Full schema: {len(ALL_LABELS)} labels, {len(ALL_RELS)} rel types, "
          f"{len(catalog)} catalog entries -> {full_tok} tokens\n")

    measure_time = bool(OPENROUTER_KEY)
    if not measure_time:
        print("(OPENROUTER_API_KEY not set -> response-time column skipped; "
              "token cost is fully measured. Re-run with a key to add response times.)\n")

    hdr = (f"{'Question type':<19} {'full':>6} {'label':>7} {'catalog':>8} {'combined':>9} "
           f"{'saved':>7}")
    if measure_time:
        hdr += f" {'full ms':>8} {'combined ms':>11}"
    print(hdr)
    print("-" * len(hdr))

    rows = []
    tot_full = tot_label = tot_catalog = tot_combined = 0
    for item in QUESTIONS:
        labels = sorted({l for c in item["labels"] for l in EXPAND(c)} | set(item["labels"]))
        labels = [l for l in labels if l in ALL_LABELS]
        label_catalog = [c for c in catalog if set(c["labels"]) & set(labels)]
        picked = pick_entities(item["q"], match_catalog)
        picked_entries = [{"name": e["name"], "labels": e["labels"]} for e in picked]

        label_pruned = schema_text(labels, item["rels"], props, label_catalog)
        catalog_pruned = schema_text(ALL_LABELS, ALL_RELS, props, picked_entries)
        combined = schema_text(labels, item["rels"], props, picked_entries)

        ft = tok(full)
        lt = tok(label_pruned)
        ct = tok(catalog_pruned)
        cb = tok(combined)
        tot_full += ft
        tot_label += lt
        tot_catalog += ct
        tot_combined += cb

        row = {
            "type": item["type"],
            "question": item["q"],
            "labels": labels,
            "rels": item["rels"],
            "picked_entities": [e["name"] for e in picked_entries],
            "full_tokens": ft,
            "label_pruned_tokens": lt,
            "label_saved_pct": round(100.0 * (ft - lt) / ft, 2),
            "catalog_pruned_tokens": ct,
            "catalog_saved_pct": round(100.0 * (ft - ct) / ft, 2),
            "combined_tokens": cb,
            "combined_saved_pct": round(100.0 * (ft - cb) / ft, 2),
        }
        line = (f"{item['type']:<19} {ft:>6} {lt:>7} {ct:>8} {cb:>9} "
                f"{100.0 * (ft - cb) / ft:>6.1f}%")
        if measure_time:
            full_ms = time_prompt(full + "\nReturn one read-only Cypher query.", item["q"])
            combined_ms = time_prompt(combined + "\nReturn one read-only Cypher query.", item["q"])
            row["full_ms"] = full_ms
            row["combined_ms"] = combined_ms
            row["time_saved_pct"] = round(100.0 * (full_ms - combined_ms) / full_ms, 1) if full_ms else None
            line += f" {full_ms:>8} {combined_ms:>11}"
        print(line)
        rows.append(row)

    print("-" * len(hdr))
    avg = {
        "full_tokens": round(tot_full / len(QUESTIONS)),
        "label_pruned_tokens": round(tot_label / len(QUESTIONS)),
        "catalog_pruned_tokens": round(tot_catalog / len(QUESTIONS)),
        "combined_tokens": round(tot_combined / len(QUESTIONS)),
        "combined_saved_pct": round(100.0 * (tot_full - tot_combined) / tot_full, 2),
    }
    print(f"{'AVERAGE':<19} {avg['full_tokens']:>6} {avg['label_pruned_tokens']:>7} "
          f"{avg['catalog_pruned_tokens']:>8} {avg['combined_tokens']:>9} "
          f"{avg['combined_saved_pct']:>6.1f}%")

    if measure_time:
        fulls = [r["full_ms"] for r in rows]
        combs = [r["combined_ms"] for r in rows]
        print(f"{'AVG response ms':<19} full={round(statistics.mean(fulls),1)}  "
              f"combined={round(statistics.mean(combs),1)}")
        llm_info = {
            "measured": True,
            "model": MODEL,
            "runs_per_prompt": TIME_RUNS,
            "avg_full_ms": round(statistics.mean(fulls), 1),
            "avg_combined_ms": round(statistics.mean(combs), 1),
            "avg_time_saved_pct": round(100.0 * (sum(fulls) - sum(combs)) / sum(fulls), 1) if sum(fulls) else None,
            "note": (f"Median of {TIME_RUNS} timed runs (+1 warm-up) per prompt against "
                     f"OpenRouter model {MODEL}."),
        }
    else:
        llm_info = {
            "measured": False,
            "model": MODEL,
            "note": (
                "Skipped: no OPENROUTER_API_KEY in environment or .env. "
                "Re-run `OPENROUTER_API_KEY=... python performance/measure_schema_pruning.py` "
                "to measure full-schema vs pruned-schema response time."
            ),
        }

    payload = {
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "model": MODEL,
        "encoding": "cl100k_base (tiktoken)",
        "catalog_entries": len(catalog),
        "full_schema_tokens": full_tok,
        "full_catalog_entries": len(catalog),
        "rows": rows,
        "averages": avg,
        "llm_response_time": llm_info,
    }
    json_path = HERE / "schema_pruning_results.json"
    md_path = HERE / "schema_pruning_results.md"
    json_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(markdown_report(payload), encoding="utf-8")
    print(f"\nSaved {json_path.relative_to(HERE.parent)} and {md_path.relative_to(HERE.parent)}")
    drv.close()


if __name__ == "__main__":
    main()

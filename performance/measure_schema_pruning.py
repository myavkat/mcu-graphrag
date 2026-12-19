"""
INF 528 – Final Project – Task 5 (Performance Optimization) — Schema pruning.

Compares injecting the FULL graph schema into the Text2Cypher LLM prompt versus
injecting only the schema elements RELEVANT to each question.

It reports, per question:
  * token cost of the full-schema prompt vs the pruned-schema prompt (tiktoken),
  * (optional) LLM response time for each, if an OpenRouter key is available.

Token cost is the deterministic, always-measurable metric. Response time is
measured only when OPENROUTER_API_KEY is set in the environment/.env, because it
requires a live LLM call; otherwise that column is skipped and noted.

Usage:
    pip install -r requirements.txt            # includes tiktoken
    python performance/measure_schema_pruning.py              # token cost only
    OPENROUTER_API_KEY=sk-... python performance/measure_schema_pruning.py   # + response time

Reads Neo4j credentials from .env. The schema is introspected live so it always
matches the current graph.
"""
import json
import os
import time
import urllib.request
from dotenv import dotenv_values
from neo4j import GraphDatabase
import tiktoken

cfg = dotenv_values(".env")
drv = GraphDatabase.driver(cfg["NEO4J_URI"], auth=(cfg["NEO4J_USERNAME"], cfg["NEO4J_PASSWORD"]))
DB = cfg["NEO4J_DATABASE"]
ENC = tiktoken.get_encoding("cl100k_base")
tok = lambda s: len(ENC.encode(s))

OPENROUTER_KEY = os.environ.get("OPENROUTER_API_KEY") or cfg.get("OPENROUTER_API_KEY")
MODEL = os.environ.get("OPENROUTER_MODEL", "nvidia/nemotron-3-ultra-550b-a55b:free")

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


def introspect():
    """Return (props_by_label, catalog) straight from Neo4j."""
    props, catalog = {}, []
    with drv.session(database=DB) as s:
        for r in s.run("MATCH (n) WHERE n.uri IS NULL UNWIND labels(n) AS l "
                       "WITH l, keys(n) AS ks UNWIND ks AS k "
                       "RETURN l AS label, collect(DISTINCT k) AS props"):
            props[r["label"]] = sorted(r["props"])
        for r in s.run("MATCH (n) WHERE n.uri IS NULL AND n.name IS NOT NULL "
                       "RETURN n.name AS name, labels(n) AS labels ORDER BY name"):
            catalog.append({"name": r["name"], "labels": sorted(r["labels"])})
    return props, catalog


def schema_text(labels, rels, props, catalog):
    """Render a schema block for the given labels + relationship types."""
    lines = ["=== GRAPH SCHEMA ===", "Node labels and properties:"]
    for lbl in sorted(labels):
        lines.append(f"  {lbl}: {', '.join(props.get(lbl, ['name']))}")
    lines.append("Relationships (domain -> range):")
    for rt in sorted(rels):
        d, r = REL_SCHEMA[rt]
        lines.append(f"  ({d})-[:{rt}]->({r})")
    cat = [c for c in catalog if set(c["labels"]) & set(labels)]
    lines.append("=== ENTITY CATALOG ===")
    lines.append(json.dumps(cat, separators=(",", ":")))
    return "\n".join(lines)


ALL_LABELS = ["Hero", "Ally", "Villain", "AIEntity", "Film", "Series", "Director",
              "Organization", "Weapon", "InfinityStone", "Relic", "Location",
              "Universe", "Phase"]

# One question per type, with the labels + relationship types it actually needs.
QUESTIONS = [
    {"type": "Entity info", "q": "What is Tony Stark's alias?",
     "labels": ["Hero"], "rels": []},
    {"type": "Relationship", "q": "Which weapon does Thor wield?",
     "labels": ["Hero", "Weapon"], "rels": ["WIELDS"]},
    {"type": "Path-finding", "q": "How is Tony Stark connected to Thanos?",
     "labels": ["Hero", "Villain"], "rels": ["FOUGHT", "APPEARED_IN", "MEMBER_OF"]},
    {"type": "Listing", "q": "List the heroes who are members of the Avengers.",
     "labels": ["Hero", "Organization"], "rels": ["MEMBER_OF"]},
    {"type": "Comparison", "q": "Who has more teammates, Tony Stark or Steve Rogers?",
     "labels": ["Hero"], "rels": ["TEAMMATE_OF"]},
]


def call_llm(system, user):
    body = json.dumps({"model": MODEL, "temperature": 0,
                       "messages": [{"role": "system", "content": system},
                                    {"role": "user", "content": user}]}).encode()
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions", data=body,
        headers={"Authorization": f"Bearer {OPENROUTER_KEY}",
                 "Content-Type": "application/json"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read())
    return round((time.time() - t0) * 1000), data.get("usage", {}).get("prompt_tokens")


def main():
    props, catalog = introspect()
    full = schema_text(ALL_LABELS, list(REL_SCHEMA), props, catalog)
    full_tok = tok(full)
    print(f"Full schema: {len(ALL_LABELS)} labels, {len(REL_SCHEMA)} rel types, "
          f"{len(catalog)} catalog entries -> {full_tok} tokens\n")

    measure_time = bool(OPENROUTER_KEY)
    if not measure_time:
        print("(OPENROUTER_API_KEY not set -> response-time column skipped; "
              "token cost is still fully measured.)\n")

    hdr = f"{'Question type':<13} {'full tok':>8} {'pruned tok':>10} {'saved':>7}"
    if measure_time:
        hdr += f" {'full ms':>8} {'pruned ms':>9}"
    print(hdr)
    print("-" * len(hdr))

    tot_f = tot_p = 0
    for item in QUESTIONS:
        labels = sorted({l for c in item["labels"] for l in EXPAND(c)} | set(item["labels"]))
        labels = [l for l in labels if l in ALL_LABELS]
        pruned = schema_text(labels, item["rels"], props, catalog)
        ft, pt = tok(full), tok(pruned)
        tot_f += ft
        tot_p += pt
        row = f"{item['type']:<13} {ft:>8} {pt:>10} {100*(ft-pt)/ft:>6.1f}%"
        if measure_time:
            fm, _ = call_llm(full + "\nReturn one read-only Cypher query.", item["q"])
            pm, _ = call_llm(pruned + "\nReturn one read-only Cypher query.", item["q"])
            row += f" {fm:>8} {pm:>9}"
        print(row)

    print("-" * len(hdr))
    print(f"{'AVERAGE':<13} {tot_f//len(QUESTIONS):>8} {tot_p//len(QUESTIONS):>10} "
          f"{100*(tot_f-tot_p)/tot_f:>6.1f}%")
    drv.close()


if __name__ == "__main__":
    main()

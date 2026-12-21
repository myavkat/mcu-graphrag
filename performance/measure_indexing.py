"""
INF 528 - Final Project - Task 5 (Performance Optimization): Indexing benchmark.

Measures query cost (EXPLAIN operators, PROFILE db hits, server time and client
wall time) BEFORE and AFTER creating RANGE indexes on :Label(name), for one
representative Text2Cypher query per question type (Entity information,
Relationship, Path-finding, Listing, Comparison).

Usage:
    pip install -r requirements.txt
    python performance/measure_indexing.py            # drop name indexes, measure, recreate, measure
    python performance/measure_indexing.py --keep     # keep existing name indexes (after-state only)
    python performance/measure_indexing.py --runs 7 --warmups 2

Reads Neo4j credentials from .env (NEO4J_URI / NEO4J_USERNAME / NEO4J_PASSWORD /
NEO4J_DATABASE) in the current working directory. Writes JSON and Markdown
evidence to performance/indexing_results.json and performance/indexing_results.md.
"""
import argparse
import json
import os
import statistics
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import dotenv_values
from neo4j import GraphDatabase

HERE = Path(__file__).resolve().parent

LABELS = ["Hero", "Ally", "Villain", "AIEntity", "Film", "Series", "Director",
          "Organization", "Weapon", "InfinityStone", "Relic", "Location",
          "Universe", "Phase"]

DOMAIN_RELS = [
    "DIRECTED", "APPEARED_IN", "MEMBER_OF", "ALLIED_WITH", "WIELDS", "CREATED",
    "STOLE", "FEATURED_IN", "PARENT_OF", "BROTHER_OF", "FOUGHT", "KILLED",
    "MENTORED", "VARIANT_OF", "REBUILT_FROM", "FROM_UNIVERSE", "ORIGINATES_FROM",
    "PART_OF_PHASE", "SET_IN_UNIVERSE", "SET_IN", "TEAMMATE_OF", "COSTAR_OF",
    "ALLY_OF", "PRESENT_IN_WORK", "DISTRIBUTED_BY", "PRODUCED_BY",
]
DOMAIN_REL_PATTERN = "|".join(DOMAIN_RELS)

# One representative query per question type. Queries are stored without
# EXPLAIN/PROFILE; the benchmark adds EXPLAIN or PROFILE as needed.
QUERIES = {
    "Q1 Entity information (Hero lookup by name)":
        "MATCH (h:Hero {name:'Tony Stark'}) RETURN h.name, h.alias",
    "Q2 Relationship (Hero -WIELDS-> Weapon)":
        "MATCH (h:Hero {name:'Thor'})-[:WIELDS]->(w:Weapon) RETURN w.name",
    "Q3 Path-finding (Mjolnir to Wade Wilson, 4 hops)":
        "MATCH (a:Weapon {name:'Mjolnir'}), (b:Hero {name:'Wade Wilson'}) "
        f"MATCH p = shortestPath((a)-[:{DOMAIN_REL_PATTERN}*..5]-(b)) "
        "RETURN [n IN nodes(p) | n.name] AS path, length(p) AS hops",
    "Q4 Listing (Heroes in a Film)":
        "MATCH (h:Hero)-[:APPEARED_IN]->(f:Film {name:'Avengers: Endgame'}) "
        "RETURN h.name ORDER BY h.name",
    "Q5 Comparison (teammate counts)":
        "MATCH (c:Hero) WHERE c.name IN ['Tony Stark', 'Steve Rogers'] "
        "MATCH (c)-[r:TEAMMATE_OF]-(teammate) "
        "WHERE teammate:Hero OR teammate:Ally OR teammate:Villain OR teammate:AIEntity "
        "RETURN c.name AS name, count(DISTINCT teammate) AS teammate_count ORDER BY name",
}

DEFAULT_RUNS = 7
DEFAULT_WARMUPS = 2


def load_config():
    cfg = dotenv_values(".env")
    return {
        "uri": os.environ.get("NEO4J_URI") or cfg.get("NEO4J_URI"),
        "user": os.environ.get("NEO4J_USERNAME") or os.environ.get("NEO4J_USER") or cfg.get("NEO4J_USERNAME") or cfg.get("NEO4J_USER"),
        "password": os.environ.get("NEO4J_PASSWORD") or cfg.get("NEO4J_PASSWORD"),
        "database": os.environ.get("NEO4J_DATABASE") or cfg.get("NEO4J_DATABASE") or "neo4j",
    }


def total_dbhits(plan):
    if not plan:
        return 0
    total = plan.get("dbHits", 0) or 0
    for child in plan.get("children", []) or []:
        total += total_dbhits(child)
    return total


def operators(plan, acc=None):
    if acc is None:
        acc = []
    if plan:
        acc.append(str(plan.get("operatorType", "")).split("@", 1)[0])
        for child in plan.get("children", []) or []:
            operators(child, acc)
    return acc


def compact_plan(plan):
    return " -> ".join(operators(plan))


def quote_ident(name):
    return "`" + str(name).replace("`", "``") + "`"


def list_name_indexes(session):
    rows = session.run(
        "SHOW INDEXES YIELD name, type, labelsOrTypes, properties, state "
        "WHERE type = 'RANGE' AND properties = ['name'] "
        "RETURN name, labelsOrTypes, properties, state ORDER BY name"
    ).data()
    return [dict(r) for r in rows]


def drop_name_indexes(session):
    for row in session.run(
        "SHOW INDEXES YIELD name, type, properties "
        "WHERE type = 'RANGE' AND properties = ['name'] RETURN name"
    ).data():
        session.run(f"DROP INDEX {quote_ident(row['name'])} IF EXISTS")
    session.run("CALL db.awaitIndexes(300)")


def create_name_indexes(session):
    for label in LABELS:
        session.run(
            f"CREATE RANGE INDEX idx_{label.lower()}_name IF NOT EXISTS "
            f"FOR (n:{label}) ON (n.name)"
        )
    session.run("CALL db.awaitIndexes(300)")


def explain_query(session, query):
    result = session.run("EXPLAIN " + query)
    summary = result.consume()
    plan = summary.plan or {}
    return {
        "operators": operators(plan),
        "compact": compact_plan(plan),
    }


def measure_query(session, query, runs, warmups):
    explain = explain_query(session, query)
    plan_ops = None

    for _ in range(warmups):
        result = session.run("PROFILE " + query)
        for _record in result:
            pass
        result.consume()

    dbhits_values, server_values, client_values = [], [], []
    rows_count = 0
    for _ in range(runs):
        started = time.perf_counter()
        result = session.run("PROFILE " + query)
        records = list(result)
        summary = result.consume()
        client_ms = (time.perf_counter() - started) * 1000.0
        rows_count = len(records)
        profile = summary.profile or {}
        plan_ops = operators(profile)
        dbhits_values.append(total_dbhits(profile))
        server_ms = (summary.result_available_after or 0) + (summary.result_consumed_after or 0)
        server_values.append(server_ms)
        client_values.append(client_ms)

    return {
        "rows": rows_count,
        "dbHits": int(statistics.median(dbhits_values)),
        "dbHits_min": int(min(dbhits_values)),
        "dbHits_max": int(max(dbhits_values)),
        "dbHits_all": [int(v) for v in dbhits_values],
        "server_ms": round(statistics.median(server_values), 3),
        "server_ms_min": round(min(server_values), 3),
        "server_ms_mean": round(statistics.mean(server_values), 3),
        "client_ms": round(statistics.median(client_values), 3),
        "client_ms_min": round(min(client_values), 3),
        "index_seek": any("IndexSeek" in op for op in (plan_ops or [])),
        "label_scan": any("ByLabelScan" in op for op in (plan_ops or [])),
        "explain": explain,
        "profile_operators": plan_ops or [],
    }


def measure(driver, database, runs, warmups):
    out = {}
    with driver.session(database=database) as session:
        for name, query in QUERIES.items():
            out[name] = measure_query(session, query, runs, warmups)
    return out


def markdown_report(payload):
    lines = []
    lines.append("# Task 5 Indexing Benchmark Evidence")
    lines.append("")
    lines.append(f"Generated (UTC): {payload['generated_utc']}")
    lines.append("")
    lines.append(f"Database: {payload['database']['nodes']} nodes, "
                 f"{payload['database']['relationships']} relationships, "
                 f"{payload['database']['data_nodes']} data nodes.")
    lines.append(f"Method: {payload['method']['warmups']} warm-up runs and "
                 f"{payload['method']['runs']} measured runs per query per state; "
                 "median values reported. Before state has zero :Label(name) range indexes; "
                 "after state has 14 :Label(name) range indexes.")
    lines.append("")
    lines.append("| Query | db hits before | db hits after | reduction | server ms before | server ms after | plan before | plan after |")
    lines.append("|---|---:|---:|---:|---:|---:|---|---|")
    for row in payload["summary"]:
        lines.append(
            f"| {row['query']} | {row['before_dbhits']} | {row['after_dbhits']} | "
            f"{row['reduction_pct']:.1f}% | {row['before_server_ms']:.3f} | "
            f"{row['after_server_ms']:.3f} | {row['before_plan']} | {row['after_plan']} |"
        )
    lines.append("")
    lines.append("Plan strings list the PROFILE operator sequence. EXPLAIN plans are stored in indexing_results.json.")
    lines.append("")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--keep", action="store_true", help="do not drop existing :Label(name) indexes first")
    parser.add_argument("--runs", type=int, default=DEFAULT_RUNS)
    parser.add_argument("--warmups", type=int, default=DEFAULT_WARMUPS)
    parser.add_argument("--no-save", action="store_true", help="do not write performance/indexing_results.*")
    args = parser.parse_args()

    cfg = load_config()
    if not cfg["uri"] or not cfg["password"]:
        raise SystemExit("Set NEO4J_URI and NEO4J_PASSWORD in .env before running.")

    driver = GraphDatabase.driver(cfg["uri"], auth=(cfg["user"], cfg["password"]))
    db = cfg["database"]
    try:
        with driver.session(database=db) as session:
            counts = session.run(
                "MATCH (n) WITH count(n) AS nodes "
                "MATCH ()-[r]->() WITH nodes, count(r) AS relationships "
                "MATCH (d) WHERE d.uri IS NULL RETURN nodes, relationships, count(d) AS data_nodes"
            ).single()

        if not args.keep:
            print(">>> dropping existing :Label(name) RANGE indexes for a clean baseline ...")
            with driver.session(database=db) as session:
                drop_name_indexes(session)
        before = measure(driver, db, args.runs, args.warmups)
        print("########## BEFORE INDEXING ##########")
        for name, result in before.items():
            print(f"  {name}\n      dbHits={result['dbHits']:>7}  server_ms={result['server_ms']:>8.3f}  "
                  f"client_ms={result['client_ms']:>8.3f}  index_seek={result['index_seek']}  "
                  f"label_scan={result['label_scan']}")

        if not args.keep:
            print(f"\n>>> creating {len(LABELS)} RANGE indexes on :Label(name) ...")
            with driver.session(database=db) as session:
                create_name_indexes(session)
        after = measure(driver, db, args.runs, args.warmups)
        print("\n########## AFTER INDEXING ##########")
        for name, result in after.items():
            print(f"  {name}\n      dbHits={result['dbHits']:>7}  server_ms={result['server_ms']:>8.3f}  "
                  f"client_ms={result['client_ms']:>8.3f}  index_seek={result['index_seek']}  "
                  f"label_scan={result['label_scan']}")

        summary = []
        print("\n########## SUMMARY (median db hits before -> after) ##########")
        for name in QUERIES:
            b, a = before[name], after[name]
            reduction = 100.0 * (b["dbHits"] - a["dbHits"]) / b["dbHits"] if b["dbHits"] else 0.0
            summary.append({
                "query": name,
                "before_dbhits": b["dbHits"],
                "after_dbhits": a["dbHits"],
                "dbhits_reduction_pct": round(reduction, 2),
                "reduction_pct": round(reduction, 2),
                "before_server_ms": b["server_ms"],
                "after_server_ms": a["server_ms"],
                "before_client_ms": b["client_ms"],
                "after_client_ms": a["client_ms"],
                "before_plan": " -> ".join(b["profile_operators"]),
                "after_plan": " -> ".join(a["profile_operators"]),
                "before_explain_compact": b["explain"]["compact"],
                "after_explain_compact": a["explain"]["compact"],
            })
            print(f"  {name:<55} {b['dbHits']:>7} -> {a['dbHits']:<7} ({reduction:5.1f}% less)   "
                  f"server {b['server_ms']:.3f}ms -> {a['server_ms']:.3f}ms   "
                  f"client {b['client_ms']:.3f}ms -> {a['client_ms']:.3f}ms")

        with driver.session(database=db) as session:
            indexes = list_name_indexes(session)

        payload = {
            "generated_utc": datetime.now(timezone.utc).isoformat(),
            "database": {
                "nodes": counts["nodes"],
                "relationships": counts["relationships"],
                "data_nodes": counts["data_nodes"],
                "name_indexes_after": indexes,
            },
            "method": {
                "warmups": args.warmups,
                "runs": args.runs,
                "metric": "median PROFILE db hits; server_ms from result_available_after + result_consumed_after; client_ms wall clock",
                "before_state": "no :Label(name) RANGE indexes" if not args.keep else "existing :Label(name) indexes kept",
                "after_state": "14 RANGE indexes on :Label(name)",
                "explain_and_profile": True,
                "llm_key_required": False,
            },
            "before": before,
            "after": after,
            "summary": summary,
        }
        if not args.no_save:
            json_path = HERE / "indexing_results.json"
            md_path = HERE / "indexing_results.md"
            json_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
            md_path.write_text(markdown_report(payload), encoding="utf-8")
            print(f"\nSaved {json_path.relative_to(HERE.parent)} and {md_path.relative_to(HERE.parent)}")
    finally:
        driver.close()


if __name__ == "__main__":
    main()

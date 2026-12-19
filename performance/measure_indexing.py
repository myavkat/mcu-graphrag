"""
INF 528 – Final Project – Task 5 (Performance Optimization) — Indexing benchmark.

Measures query cost (PROFILE db hits) and server time BEFORE and AFTER creating
RANGE indexes on :Label(name), for a set of representative Text2Cypher queries
(one per question type). Reproduces the numbers quoted in report/FATIH_PART_TASK5.md.

Usage:
    pip install -r requirements.txt
    python performance/measure_indexing.py            # drop name-indexes, measure, create, measure
    python performance/measure_indexing.py --keep     # do not drop existing name-indexes first

Reads Neo4j credentials from .env (NEO4J_URI / NEO4J_USERNAME / NEO4J_PASSWORD / NEO4J_DATABASE).
"""
import sys
from dotenv import dotenv_values
from neo4j import GraphDatabase

cfg = dotenv_values(".env")
drv = GraphDatabase.driver(cfg["NEO4J_URI"], auth=(cfg["NEO4J_USERNAME"], cfg["NEO4J_PASSWORD"]))
DB = cfg["NEO4J_DATABASE"]

# Labels that carry a queryable `name` (every leaf domain label in the graph).
LABELS = ["Hero", "Ally", "Villain", "AIEntity", "Film", "Series", "Director",
          "Organization", "Weapon", "InfinityStone", "Relic", "Location",
          "Universe", "Phase"]

# One representative query per question type. All resolve anchors by name.
QUERIES = {
    "Q1 entity lookup (Hero by name)":
        "PROFILE MATCH (h:Hero {name:'Tony Stark'}) RETURN h.name, h.alias",
    "Q2 relationship (Hero -WIELDS-> Weapon)":
        "PROFILE MATCH (h:Hero {name:'Thor'})-[:WIELDS]->(w) RETURN w.name",
    "Q3 path 1..4 hops (Hero..Villain by name)":
        "PROFILE MATCH p=(a:Hero {name:'Tony Stark'})-[*1..4]-(b:Villain {name:'Thanos'}) "
        "WHERE all(r IN relationships(p) WHERE NOT coalesce(r.inferred,false)) "
        "RETURN [n IN nodes(p)|n.name] AS path ORDER BY length(p) LIMIT 1",
    "Q4 listing (heroes in a Film)":
        "PROFILE MATCH (h:Hero)-[:APPEARED_IN]->(f:Film {name:'Avengers: Endgame'}) "
        "RETURN h.name ORDER BY h.name",
}
RUNS = 5


def total_dbhits(p):
    if not p:
        return 0
    t = p.get("dbHits", 0) or 0
    for c in p.get("children", []) or []:
        t += total_dbhits(c)
    return t


def operators(p, acc=None):
    if acc is None:
        acc = []
    if p:
        acc.append(p.get("operatorType", ""))
        for c in p.get("children", []) or []:
            operators(c, acc)
    return acc


def measure():
    out = {}
    with drv.session(database=DB) as s:
        for name, q in QUERIES.items():
            dbh, tms, ops = [], [], None
            for _ in range(RUNS):
                r = s.run(q)
                _ = [x for x in r]
                summ = r.consume()
                dbh.append(total_dbhits(summ.profile))
                tms.append((summ.result_available_after or 0) + (summ.result_consumed_after or 0))
                ops = operators(summ.profile)
            out[name] = {
                "dbHits": dbh[0],
                "time_ms": min(tms),
                "index_seek": any("IndexSeek" in o for o in ops),
                "label_scan": any("ByLabelScan" in o for o in ops),
            }
    return out


def drop_name_indexes():
    with drv.session(database=DB) as s:
        for r in list(s.run("SHOW INDEXES YIELD name, labelsOrTypes, properties, type "
                            "WHERE type='RANGE' AND properties=['name'] RETURN name")):
            s.run(f"DROP INDEX {r['name']} IF EXISTS")


def create_name_indexes():
    with drv.session(database=DB) as s:
        for lbl in LABELS:
            s.run(f"CREATE RANGE INDEX idx_{lbl.lower()}_name IF NOT EXISTS "
                  f"FOR (n:{lbl}) ON (n.name)")
        s.run("CALL db.awaitIndexes(300)")


def show(title, res):
    print(f"\n########## {title} ##########")
    for k, v in res.items():
        print(f"  {k}\n      dbHits={v['dbHits']:>7}  min_time={v['time_ms']}ms  "
              f"index_seek={v['index_seek']} label_scan={v['label_scan']}")


def main():
    keep = "--keep" in sys.argv
    if not keep:
        print(">>> dropping existing :Label(name) RANGE indexes for a clean baseline ...")
        drop_name_indexes()
    before = measure()
    show("BEFORE INDEXING", before)

    print(f"\n>>> creating {len(LABELS)} RANGE indexes on :Label(name) ...")
    create_name_indexes()
    after = measure()
    show("AFTER INDEXING", after)

    print("\n########## SUMMARY (db hits before -> after) ##########")
    for k in QUERIES:
        b, a = before[k]["dbHits"], after[k]["dbHits"]
        red = 100 * (b - a) / b if b else 0
        print(f"  {k:<45} {b:>7} -> {a:<7} ({red:5.1f}% less)   "
              f"time {before[k]['time_ms']}ms -> {after[k]['time_ms']}ms")
    drv.close()


if __name__ == "__main__":
    main()

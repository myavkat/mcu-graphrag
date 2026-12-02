"""Run a .cypher file (comments stripped, split on ';') against the Neo4j in .env.
Usage: python ontology/run_cypher.py cypher/02_instance_of.cypher
"""
import sys
from dotenv import dotenv_values
from neo4j import GraphDatabase

cfg = dotenv_values(".env")
driver = GraphDatabase.driver(cfg["NEO4J_URI"], auth=(cfg["NEO4J_USERNAME"], cfg["NEO4J_PASSWORD"]))
db = cfg["NEO4J_DATABASE"]

raw = open(sys.argv[1]).read()
# drop full-line // comments, then split on statement terminator
code = "\n".join(l for l in raw.splitlines() if not l.strip().startswith("//"))
statements = [s.strip() for s in code.split(";") if s.strip()]

with driver.session(database=db) as s:
    for i, stmt in enumerate(statements, 1):
        rows = [r.data() for r in s.run(stmt)]
        head = stmt.splitlines()[0][:70]
        print(f"\n[{i}] {head}")
        if rows:
            for r in rows[:50]:
                print("    ", r)
            if len(rows) > 50:
                print(f"     ... ({len(rows)} rows total)")
        else:
            print("     (no rows returned)")
driver.close()

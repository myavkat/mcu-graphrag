"""
INF 528 – Assignment #4 – Task 2 (Ontology & Inference Layer)
MCU Phase 1

This script does two things:

  1. Builds the RDFS ontology programmatically with `rdflib` and serialises it
     to `ontology/mcu_ontology.ttl` (Turtle).
  2. Loads that ontology into Neo4j with `rdflib-neo4j` (required by the
     assignment for all groups).

The class and property local names are kept IDENTICAL to the Neo4j node labels
and relationship types of the Task 1 LPG, so the two layers can be matched by
the `02_instance_of.cypher` and `03_domain_range_check.cypher` scripts.

Run:
    pip install -r requirements.txt
    # export your own credentials – DO NOT commit them
    export NEO4J_URI="neo4j+s://xxxx.databases.neo4j.io"
    export NEO4J_USER="neo4j"
    export NEO4J_PASSWORD="********"
    export NEO4J_DATABASE="neo4j"
    python ontology/build_ontology.py                 # build .ttl + load
    python ontology/build_ontology.py --build-only    # only write the .ttl
"""
import os
import sys
from pathlib import Path

from rdflib import Graph, Namespace, Literal
from rdflib.namespace import RDF, RDFS

MCU = Namespace("http://mcu.example.org/ontology#")
TTL_PATH = Path(__file__).with_name("mcu_ontology.ttl")

# --- (label, superclass-or-None) ------------------------------------------
CLASSES = [
    ("Character", None),
    ("Hero", "Character"),
    ("Ally", "Character"),
    ("Villain", "Character"),
    ("Director", None),
    ("Film", None),
    ("Organization", None),
    ("Artifact", None),
]

# --- (relationship type, domain class, range class) -----------------------
PROPERTIES = [
    ("DIRECTED",    "Director",  "Film"),
    ("APPEARED_IN", "Character", "Film"),
    ("MEMBER_OF",   "Character", "Organization"),
    ("PARENT_OF",   "Character", "Character"),
    ("BROTHER_OF",  "Character", "Character"),
    ("FOUGHT",      "Character", "Character"),
    ("KILLED",      "Character", "Character"),
    ("ALLIED_WITH", "Character", "Organization"),
    ("CREATED",     "Character", "Artifact"),
    ("WIELDS",      "Character", "Artifact"),
    ("STOLE",       "Character", "Artifact"),
    ("FEATURED_IN", "Artifact",  "Film"),
    # relationships materialised by the Task 2 inference rule
    ("COSTAR_OF",   "Character", "Character"),
    ("TEAMMATE_OF", "Character", "Character"),
]


def build_graph() -> Graph:
    """Construct the RDFS ontology with rdflib."""
    g = Graph()
    g.bind("mcu", MCU)
    g.bind("rdfs", RDFS)
    g.bind("rdf", RDF)

    for name, superclass in CLASSES:
        cls = MCU[name]
        g.add((cls, RDF.type, RDFS.Class))
        g.add((cls, RDFS.label, Literal(name)))
        if superclass:
            g.add((cls, RDFS.subClassOf, MCU[superclass]))

    for rel, dom, rng in PROPERTIES:
        prop = MCU[rel]
        g.add((prop, RDF.type, RDF.Property))
        g.add((prop, RDFS.label, Literal(rel)))
        g.add((prop, RDFS.domain, MCU[dom]))
        g.add((prop, RDFS.range, MCU[rng]))

    return g


def write_ttl(g: Graph) -> None:
    g.serialize(destination=str(TTL_PATH), format="turtle")
    print(f"[ok] Ontology serialised to {TTL_PATH} "
          f"({len(CLASSES)} classes, {len(PROPERTIES)} properties).")


def load_into_neo4j() -> None:
    """Load the ontology into Neo4j using rdflib-neo4j (HANDLE_VOCAB_URI = IGNORE).

    With the IGNORE strategy, every RDF resource becomes a (:Resource {uri})
    node; its rdf:type becomes an extra node label (Class / Property) and each
    predicate (subClassOf, domain, range) becomes a relationship whose type is
    the predicate's local name.
    """
    try:
        from neo4j import GraphDatabase
        from rdflib_neo4j import Neo4jStore, Neo4jStoreConfig, HANDLE_VOCAB_URI_STRATEGY
    except ImportError as exc:                       # pragma: no cover
        sys.exit(f"[err] Missing dependency: {exc}. Run `pip install -r requirements.txt`.")

    uri = os.environ.get("NEO4J_URI")
    user = os.environ.get("NEO4J_USER", "neo4j")
    pwd = os.environ.get("NEO4J_PASSWORD")
    db = os.environ.get("NEO4J_DATABASE", "neo4j")
    if not uri or not pwd:
        sys.exit("[err] Set NEO4J_URI and NEO4J_PASSWORD env vars before loading.")

    # rdflib-neo4j requires a uniqueness constraint on :Resource(uri).
    with GraphDatabase.driver(uri, auth=(user, pwd)) as driver:
        driver.execute_query(
            "CREATE CONSTRAINT n10s_unique_uri IF NOT EXISTS "
            "FOR (r:Resource) REQUIRE r.uri IS UNIQUE",
            database_=db,
        )
    print("[ok] :Resource(uri) uniqueness constraint ensured.")

    auth_data = {"uri": uri, "database": db, "user": user, "pwd": pwd}
    config = Neo4jStoreConfig(
        auth_data=auth_data,
        handle_vocab_uri_strategy=HANDLE_VOCAB_URI_STRATEGY.IGNORE,
        batching=True,
    )
    neo4j_graph = Graph(store=Neo4jStore(config=config))
    neo4j_graph.parse(str(TTL_PATH), format="turtle")
    neo4j_graph.close(True)
    print("[ok] Ontology loaded into Neo4j via rdflib-neo4j.")
    print("     Next: run cypher/02_instance_of.cypher, 03_domain_range_check.cypher, "
          "04_inference_rules.cypher")


def main() -> None:
    g = build_graph()
    write_ttl(g)
    if "--build-only" in sys.argv:
        return
    load_into_neo4j()


if __name__ == "__main__":
    main()

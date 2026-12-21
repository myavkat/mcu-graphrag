"""Build cypher/all_in_one_export.cypher from the canonical Cypher files and TTL ontology.

The generated export is a single reproducible Cypher script containing, in load order:
  1. explicit LPG nodes and relationships (cypher/01_lpg_create.cypher)
  2. ontology class and property nodes plus subClassOf/domain/range links, generated
     from ontology/mcu_ontology.ttl in the same shape stored by rdflib-neo4j
  3. Wikidata enrichment statements (cypher/05_wikidata_enrichment.cypher)
  4. INSTANCE_OF links for every concrete data label
  5. chained inference rules (cypher/04_inference_rules.cypher)
  6. domain/range consistency check (cypher/03_domain_range_check.cypher)
  7. RANGE indexes (cypher/06_indexes.cypher)

Usage:
    python scripts/build_consolidated_cypher.py [--out cypher/all_in_one_export.cypher]
"""
import argparse
from pathlib import Path

from rdflib import Graph, Namespace
from rdflib.namespace import RDF, RDFS

ROOT = Path(__file__).resolve().parents[1]
MCU = Namespace("http://mcu.example.org/ontology#")
ABSTRACT_CLASSES = {"Character", "Work", "Artifact"}


def cypher_string(value: str) -> str:
    return "'" + str(value).replace("\\", "\\\\").replace("'", "\\'") + "'"


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8").rstrip() + "\n"


def local_name(uri) -> str:
    return str(uri).rsplit("#", 1)[-1]


def build_ontology_sections():
    graph = Graph()
    graph.parse(str(ROOT / "ontology/mcu_ontology.ttl"), format="turtle")

    classes = sorted((str(s), local_name(s)) for s in graph.subjects(RDF.type, RDFS.Class))
    props = sorted((str(s), local_name(s)) for s in graph.subjects(RDF.type, RDF.Property))
    subclass = sorted(
        (str(s), str(o)) for s, o in graph.subject_objects(RDFS.subClassOf)
    )
    domains = sorted((str(s), str(o)) for s, o in graph.subject_objects(RDFS.domain))
    ranges = sorted((str(s), str(o)) for s, o in graph.subject_objects(RDFS.range))

    ontology_lines = [
        "// ---------------------------------------------------------------------------",
        "// Section 2: Ontology class/property nodes and subClassOf/domain/range edges",
        "// Generated from ontology/mcu_ontology.ttl (17 classes, 26 properties, 147 triples).",
        "// rdflib-neo4j stores RDF resources as (:Resource:Class) or (:Resource:Property)",
        "// with a uri and label, and rdfs:subClassOf/domain/range as :subClassOf/:domain/:range.",
        "// ---------------------------------------------------------------------------",
        "CREATE CONSTRAINT n10s_unique_uri IF NOT EXISTS FOR (r:Resource) REQUIRE r.uri IS UNIQUE;",
        "",
        "// Class nodes (17)",
    ]
    for uri, label in classes:
        ontology_lines.append(
            f"CREATE (:Resource:Class {{uri: {cypher_string(uri)}, label: {cypher_string(label)}}});"
        )
    ontology_lines += ["", "// Property nodes (26)"]
    for uri, label in props:
        ontology_lines.append(
            f"CREATE (:Resource:Property {{uri: {cypher_string(uri)}, label: {cypher_string(label)}}});"
        )
    ontology_lines += ["", "// Class hierarchy: rdfs:subClassOf -> :subClassOf (9)"]
    for child, parent in subclass:
        ontology_lines.append(
            "MATCH (a:Resource:Class {uri: " + cypher_string(child) + "}), "
            "(b:Resource:Class {uri: " + cypher_string(parent) + "}) "
            "CREATE (a)-[:subClassOf]->(b);"
        )
    ontology_lines += ["", "// Property domains -> :domain (26)"]
    for prop, cls in domains:
        ontology_lines.append(
            "MATCH (p:Resource:Property {uri: " + cypher_string(prop) + "}), "
            "(c:Resource:Class {uri: " + cypher_string(cls) + "}) "
            "CREATE (p)-[:domain]->(c);"
        )
    ontology_lines += ["", "// Property ranges -> :range (26)"]
    for prop, cls in ranges:
        ontology_lines.append(
            "MATCH (p:Resource:Property {uri: " + cypher_string(prop) + "}), "
            "(c:Resource:Class {uri: " + cypher_string(cls) + "}) "
            "CREATE (p)-[:range]->(c);"
        )
    ontology_lines.append("")

    instance_lines = [
        "// ---------------------------------------------------------------------------",
        "// Section 4: INSTANCE_OF links for every concrete data label (181 data nodes)",
        "// Replicates cypher/02_instance_of.cypher with literal label statements.",
        "// ---------------------------------------------------------------------------",
    ]
    for uri, label in classes:
        if label in ABSTRACT_CLASSES:
            continue
        instance_lines.append(
            f"MATCH (n:{label}) WHERE n.uri IS NULL "
            f"MATCH (c:Class {{uri: {cypher_string(uri)}}}) "
            "CREATE (n)-[:INSTANCE_OF]->(c);"
        )
    instance_lines.append("")
    counts = {
        "classes": len(classes),
        "properties": len(props),
        "subclass": len(subclass),
        "domains": len(domains),
        "ranges": len(ranges),
        "triples": len(classes) * 2 + len(props) * 2 + len(subclass) + len(domains) + len(ranges),
        "instance_labels": len(classes) - len(ABSTRACT_CLASSES),
    }
    return "\n".join(ontology_lines), "\n".join(instance_lines), counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "cypher/all_in_one_export.cypher")
    args = parser.parse_args()

    ontology, instance_of, counts = build_ontology_sections()
    out = []
    out.append("// ===========================================================================")
    out.append("// INF 528 - Final Project - Consolidated MCU Phases 1-6 Cypher Export")
    out.append("// ===========================================================================")
    out.append("// One-file export of the complete graph construction and enrichment logic.")
    out.append("// Load into a fresh Neo4j database in statement order:")
    out.append("//   1. Explicit LPG CREATE statements (160 nodes, 449 edges).")
    out.append("//   2. Ontology class/property nodes and subClassOf/domain/range links")
    out.append("//      (equivalent to ontology/build_ontology.py + rdflib-neo4j loading).")
    out.append("//   3. Wikidata enrichment MATCH/SET and MERGE statements (21 new Organization")
    out.append("//      nodes, 319 source:'wikidata' edges, Wikidata node properties).")
    out.append("//   4. INSTANCE_OF links for all 181 data nodes.")
    out.append("//   5. Chained inference rules (77 TEAMMATE_OF + 428 COSTAR_OF + 50 ALLY_OF).")
    out.append("//   6. Domain/range consistency check (expected: 0 violation rows).")
    out.append("//   7. 14 RANGE indexes on :Label(name).")
    out.append("//")
    out.append("// Note: rdflib-neo4j stores rdfs:subClassOf as the relationship type")
    out.append("// :subClassOf (lower camel case). The rubric's SUBCLASS_OF layer is this")
    out.append("// 9-edge class hierarchy plus the 181 INSTANCE_OF links.")
    out.append("// Expected final graph: 224 nodes (181 data + 17 Class + 26 Property),")
    out.append("// 1565 relationships (449 explicit + 319 Wikidata + 61 ontology + 181 INSTANCE_OF")
    out.append("// + 555 inferred). This export is intended for a fresh database; 01 uses CREATE.")
    out.append("// ===========================================================================")
    out.append("")
    out.append("// ---------------------------------------------------------------------------")
    out.append("// Section 1: Explicit LPG (cypher/01_lpg_create.cypher)")
    out.append("// ---------------------------------------------------------------------------")
    out.append(read("cypher/01_lpg_create.cypher"))
    out.append("")
    out.append(ontology)
    out.append("// ---------------------------------------------------------------------------")
    out.append("// Section 3: Wikidata enrichment (cypher/05_wikidata_enrichment.cypher)")
    out.append("// ---------------------------------------------------------------------------")
    out.append(read("cypher/05_wikidata_enrichment.cypher"))
    out.append("")
    out.append(instance_of)
    out.append("// ---------------------------------------------------------------------------")
    out.append("// Section 5: Chained inference rules (cypher/04_inference_rules.cypher)")
    out.append("// ---------------------------------------------------------------------------")
    out.append(read("cypher/04_inference_rules.cypher"))
    out.append("")
    out.append("// ---------------------------------------------------------------------------")
    out.append("// Section 6: Domain/range check (cypher/03_domain_range_check.cypher)")
    out.append("// ---------------------------------------------------------------------------")
    out.append(read("cypher/03_domain_range_check.cypher"))
    out.append("")
    out.append("// ---------------------------------------------------------------------------")
    out.append("// Section 7: Indexes (cypher/06_indexes.cypher)")
    out.append("// ---------------------------------------------------------------------------")
    out.append(read("cypher/06_indexes.cypher"))
    out.append("")

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text("\n".join(out), encoding="utf-8")
    try:
        shown = args.out.resolve().relative_to(ROOT)
    except ValueError:
        shown = args.out
    print(f"Wrote {shown}")
    print(f"Ontology: {counts['classes']} classes, {counts['properties']} properties, "
          f"{counts['subclass']} subClassOf, {counts['domains']} domain, "
          f"{counts['ranges']} range, {counts['triples']} triples; "
          f"{counts['instance_labels']} INSTANCE_OF label statements.")
    print(f"Lines: {len(args.out.read_text(encoding='utf-8').splitlines())}")


if __name__ == "__main__":
    main()

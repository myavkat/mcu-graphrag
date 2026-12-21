// ===========================================================================
// INF 528 – Final Project – Task 2
// Step 2: Connect every LPG node to its ontology Class node (INSTANCE_OF)
// ---------------------------------------------------------------------------
// Prerequisites:
//   * cypher/01_lpg_create.cypher has been run (160 explicit nodes).
//   * cypher/05_wikidata_enrichment.cypher has been run (adds 21 Organization
//     nodes and 319 source:"wikidata" edges, for 181 data nodes and 768
//     explicit plus Wikidata relationships).
//   * ontology/build_ontology.py has loaded mcu_ontology.ttl via rdflib-neo4j.
//     With HANDLE_VOCAB_URI_STRATEGY.IGNORE the ontology is stored as:
//       - class nodes    (:Resource:Class {uri})     e.g. .../ontology#Hero
//       - property nodes (:Resource:Property {uri})  e.g. .../ontology#APPEARED_IN
//       - relationships  [:subClassOf] [:domain] [:range]
//
// A graph (LPG) node has NO `uri`; an ontology node always has one. We match a
// graph node to the ontology class whose URI local-name equals the node label.
// ===========================================================================

// --- (optional) sanity check: list the ontology classes that were imported --
// MATCH (c:Class) RETURN last(split(replace(c.uri,'#','/'),'/')) AS class ORDER BY class;

// --- Link each LPG node to its class node -----------------------------------
MATCH (n)
WHERE n.uri IS NULL                                   // keep only LPG nodes
WITH n, head(labels(n)) AS lbl
MATCH (c:Class)
WHERE last(split(replace(c.uri,'#','/'),'/')) = lbl   // class local-name == label
MERGE (n)-[:INSTANCE_OF]->(c);

// --- Verify: every LPG node now has exactly one INSTANCE_OF edge -------------
// MATCH (n) WHERE n.uri IS NULL
// RETURN head(labels(n)) AS label,
//        count(n)                                   AS nodes,
//        sum(size([(n)-[:INSTANCE_OF]->() | 1]))    AS instance_of_links
// ORDER BY label;

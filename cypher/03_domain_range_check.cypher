// ===========================================================================
// INF 528 – Final Project – Task 2
// Step 3: Domain / Range consistency check
// ---------------------------------------------------------------------------
// For every data relationship (explicit, inferred and Wikidata) we check that:
//   * a matching ontology :Property node exists,
//   * the subject's class is the declared rdfs:domain (or a subclass of it), and
//   * the object's  class is the declared rdfs:range  (or a subclass of it).
// The class of a node is reached via INSTANCE_OF; subclassing via [:subClassOf*].
//
// Expected result on our graph: NO ROWS  ->  there are no violations and no
// relationship type is missing from the ontology.
// (See the bottom of this file for a demo that deliberately injects a violation
//  so you can confirm the query really catches one.)
// ===========================================================================

MATCH (a)-[r]->(b)
WHERE a.uri IS NULL AND b.uri IS NULL AND type(r) <> 'INSTANCE_OF'
WITH a, r, b, type(r) AS rel

// locate the ontology property node for this relationship type; an OPTIONAL
// match keeps any untyped relationship in the result instead of dropping it
OPTIONAL MATCH (p:Property)
WHERE last(split(replace(p.uri,'#','/'),'/')) = rel
OPTIONAL MATCH (p)-[:domain]->(dom)
OPTIONAL MATCH (p)-[:range]->(rng)
WITH a, r, b, rel, p, dom, rng
WHERE p IS NULL OR dom IS NOT NULL OR rng IS NOT NULL

// does the subject / object class satisfy domain / range (with subclassing)?
OPTIONAL MATCH domOk = (a)-[:INSTANCE_OF]->()-[:subClassOf*0..]->(dom)
OPTIONAL MATCH rngOk = (b)-[:INSTANCE_OF]->()-[:subClassOf*0..]->(rng)
WITH a, r, b, rel, p, dom, rng, count(domOk) AS domMatches, count(rngOk) AS rngMatches
WHERE p IS NULL
   OR (dom IS NOT NULL AND domMatches = 0)
   OR (rng IS NOT NULL AND rngMatches = 0)

RETURN a.name  AS subject,
       rel     AS relationship,
       b.name  AS object,
       last(split(replace(dom.uri,'#','/'),'/')) AS expected_domain,
       last(split(replace(rng.uri,'#','/'),'/')) AS expected_range,
       p IS NULL AS missing_property,
       (dom IS NOT NULL AND domMatches = 0) AS domain_violated,
       (rng IS NOT NULL AND rngMatches = 0) AS range_violated
ORDER BY relationship, subject;

// ---------------------------------------------------------------------------
// OPTIONAL - prove the check works by injecting one bad edge, then clean it up:
//
//   MATCH (f:Film {name:"Thor"}), (a:Weapon {name:"Mjolnir"})
//   CREATE (f)-[:MEMBER_OF]->(a);     // Film -MEMBER_OF-> Weapon : illegal
//   // re-run the query above -> it now returns this single violation row
//   MATCH (:Film {name:"Thor"})-[r:MEMBER_OF]->(:Weapon {name:"Mjolnir"})
//   DELETE r;                          // remove the demo violation
// ---------------------------------------------------------------------------

// ===========================================================================
// INF 528 – Final Project – Task 2
// Step 4: Chained Cypher inference rules (every created edge is inferred: true)
// ---------------------------------------------------------------------------
// The final project requires 2–3 CHAINED rules that together produce >= 15 new
// inferred relationships. "Chained" means a later rule consumes the edges that
// an earlier rule materialised, and it combines a rule-based inference with a
// transitive one (as suggested in the brief).
//
//   Rule 1  (rule-based) : (x)-[:MEMBER_OF]->(o)<-[:MEMBER_OF]-(y)  => x TEAMMATE_OF y
//   Rule 2  (rule-based) : (x)-[:APPEARED_IN]->(w)<-[:APPEARED_IN]-(y) => x COSTAR_OF y
//   Rule 3  (TRANSITIVE, chained on Rule 1):
//           (x)-[:TEAMMATE_OF]-(z)-[:TEAMMATE_OF]-(y), no direct link => x ALLY_OF y
//
// TEAMMATE_OF / COSTAR_OF / ALLY_OF are declared in the ontology
// (domain = range = Character), so every inferred edge also passes the
// domain/range check in 03_domain_range_check.cypher.
// The `a.name < b.name` guard stores each conceptually-symmetric pair once.
// ===========================================================================

// --- Rule 1 (rule-based): TEAMMATE_OF - characters in the same organization --
MATCH (a)-[:MEMBER_OF]->(o:Organization)<-[:MEMBER_OF]-(b)
WHERE a.name < b.name
WITH a, b, collect(DISTINCT o.name) AS teams
MERGE (a)-[t:TEAMMATE_OF]->(b)
SET t.inferred = true,
    t.rule     = 'same_org',
    t.teams    = teams;

// --- Rule 2 (rule-based): COSTAR_OF - characters appearing in the same work ---
// Film/Series are the leaf labels on the data nodes; `Work` exists only as an
// abstract ontology class, so we match the concrete labels here.
MATCH (a)-[:APPEARED_IN]->(w)<-[:APPEARED_IN]-(b)
WHERE (w:Film OR w:Series) AND a.name < b.name
WITH a, b, collect(DISTINCT w.name) AS works
MERGE (a)-[c:COSTAR_OF]->(b)
SET c.inferred   = true,
    c.rule       = 'same_work',
    c.works      = works,
    c.work_count = size(works);

// --- Rule 3 (TRANSITIVE, chained on Rule 1): ALLY_OF -------------------------
// Friend-of-a-friend: two characters that are not direct teammates but share a
// common teammate (typically a person bridging two organizations) become allies.
// This rule reads the TEAMMATE_OF edges Rule 1 created, so it only produces new
// edges once Rule 1 has run - a genuine chained inference.
// Rule 3 is a two-hop composition over TEAMMATE_OF, not a recursive transitive
// closure: it captures pairs at distance 2, and does not add pairs that first
// appear at distance 3 or more (63 non-direct pairs on the current graph). It
// can also create ALLY_OF edges that include Villain or AIEntity nodes when
// same_org membership links them to a shared teammate (for example Obadiah
// Stane via Tony Stark); see report/report.tex for this rule-semantics caveat.
MATCH (a)-[:TEAMMATE_OF]-(z)-[:TEAMMATE_OF]-(b)
WHERE a.name < b.name
  AND NOT (a)-[:TEAMMATE_OF]-(b)
  AND NOT (a)-[:ALLY_OF]-(b)
WITH a, b, collect(DISTINCT z.name) AS via
MERGE (a)-[al:ALLY_OF]->(b)
SET al.inferred = true,
    al.rule     = 'transitive_teammate',
    al.via      = via;

// --- How many relationships did the inference create? ------------------------
MATCH ()-[r]->()
WHERE r.inferred = true
RETURN type(r) AS inferred_relationship, count(*) AS created
ORDER BY inferred_relationship;

// --- Example: Tony Stark's teammates (answers the Task-1 "before" question) ---
// MATCH (t {name:"Tony Stark"})-[r:TEAMMATE_OF]-(mate)
// RETURN mate.name AS teammate, r.teams AS shared_teams, r.inferred AS inferred
// ORDER BY teammate;

// --- Example: a transitive ally reachable only through the chained rule -------
// MATCH (t {name:"Tony Stark"})-[r:ALLY_OF]-(ally)
// RETURN ally.name AS ally, r.via AS common_teammates, r.rule AS rule
// ORDER BY ally;

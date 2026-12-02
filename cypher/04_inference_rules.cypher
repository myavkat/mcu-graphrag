// ===========================================================================
// INF 528 – Assignment #4 – Task 2
// Step 4: Cypher inference rules (every created edge is marked inferred: true)
// ---------------------------------------------------------------------------
// Rule A  (same film)  : (x)-[:APPEARED_IN]->(f)<-[:APPEARED_IN]-(y)  =>  x COSTAR_OF y
// Rule B  (same team)  : (x)-[:MEMBER_OF]->(o)<-[:MEMBER_OF]-(y)      =>  x TEAMMATE_OF y
//
// Both rules produce far more than the required 3 new relationships.
// COSTAR_OF / TEAMMATE_OF are declared in the ontology (domain=range=Character),
// so they also pass the domain/range check in 03_domain_range_check.cypher.
// The `a.name < b.name` guard stores each conceptually-symmetric pair once.
// ===========================================================================

// --- Rule A: COSTAR_OF -------------------------------------------------------
MATCH (a)-[:APPEARED_IN]->(f:Film)<-[:APPEARED_IN]-(b)
WHERE a.name < b.name
WITH a, b, collect(DISTINCT f.name) AS films
MERGE (a)-[c:COSTAR_OF]->(b)
SET c.inferred   = true,
    c.rule       = 'same_film',
    c.films      = films,
    c.film_count = size(films);

// --- Rule B: TEAMMATE_OF -----------------------------------------------------
MATCH (a)-[:MEMBER_OF]->(o:Organization)<-[:MEMBER_OF]-(b)
WHERE a.name < b.name
WITH a, b, collect(DISTINCT o.name) AS teams
MERGE (a)-[t:TEAMMATE_OF]->(b)
SET t.inferred = true,
    t.rule     = 'same_team',
    t.teams    = teams;

// --- How many relationships did the inference create? ------------------------
MATCH ()-[r]->()
WHERE r.inferred = true
RETURN type(r) AS inferred_relationship, count(*) AS created
ORDER BY inferred_relationship;

// --- Example: Tony Stark's teammates (answers the Task-1 "before" question) ---
// MATCH (t {name:"Tony Stark"})-[r:TEAMMATE_OF]-(mate)
// RETURN mate.name AS teammate, r.teams AS shared_teams, r.inferred AS inferred
// ORDER BY teammate;

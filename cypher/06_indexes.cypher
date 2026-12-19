// ===========================================================================
// INF 528 – Final Project – Task 5 (Performance Optimization) — Indexing
// ---------------------------------------------------------------------------
// Every Text2Cypher query resolves its anchor entities by `name` (e.g.
// MATCH (h:Hero {name:'Tony Stark'}) ...). Without an index this is a
// NodeByLabelScan + property filter; with a RANGE index on (label, name) it
// becomes a NodeIndexSeek, cutting the db hits for entity resolution sharply.
//
// Measured on the Phases 1-6 graph (cypher/../performance/measure_indexing.py,
// PROFILE, 5 runs, min time):
//   Q1 entity lookup (Hero by name)    : 48  -> 3   db hits  (-93.8%)
//   Q2 relationship (Hero-WIELDS->..)  : 36  -> 8   db hits  (-77.8%)
//   Q4 listing (heroes in a Film)      : 120 -> 75  db hits  (-37.5%)
//   Q3 path [*1..4]                    : anchor scan -> seek, but the
//                                        variable-length expansion dominates.
// Run this file once; range indexes are maintained automatically afterwards.
// ===========================================================================

CREATE RANGE INDEX idx_hero_name          IF NOT EXISTS FOR (n:Hero)          ON (n.name);
CREATE RANGE INDEX idx_ally_name          IF NOT EXISTS FOR (n:Ally)          ON (n.name);
CREATE RANGE INDEX idx_villain_name       IF NOT EXISTS FOR (n:Villain)       ON (n.name);
CREATE RANGE INDEX idx_aientity_name      IF NOT EXISTS FOR (n:AIEntity)      ON (n.name);
CREATE RANGE INDEX idx_film_name          IF NOT EXISTS FOR (n:Film)          ON (n.name);
CREATE RANGE INDEX idx_series_name        IF NOT EXISTS FOR (n:Series)        ON (n.name);
CREATE RANGE INDEX idx_director_name      IF NOT EXISTS FOR (n:Director)      ON (n.name);
CREATE RANGE INDEX idx_organization_name  IF NOT EXISTS FOR (n:Organization)  ON (n.name);
CREATE RANGE INDEX idx_weapon_name        IF NOT EXISTS FOR (n:Weapon)        ON (n.name);
CREATE RANGE INDEX idx_infinitystone_name IF NOT EXISTS FOR (n:InfinityStone) ON (n.name);
CREATE RANGE INDEX idx_relic_name         IF NOT EXISTS FOR (n:Relic)         ON (n.name);
CREATE RANGE INDEX idx_location_name      IF NOT EXISTS FOR (n:Location)      ON (n.name);
CREATE RANGE INDEX idx_universe_name      IF NOT EXISTS FOR (n:Universe)      ON (n.name);
CREATE RANGE INDEX idx_phase_name         IF NOT EXISTS FOR (n:Phase)         ON (n.name);

// --- wait for all indexes to come online, then list them ---------------------
CALL db.awaitIndexes(300);
SHOW INDEXES YIELD name, type, entityType, labelsOrTypes, properties, state
WHERE type = 'RANGE'
RETURN name, labelsOrTypes, properties, state
ORDER BY name;

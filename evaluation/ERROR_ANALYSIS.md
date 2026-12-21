# Task 4 Error Analysis

## Scope and evidence

This analysis uses only the stored project files:

- `evaluation/cases.json` (15 questions, 5 types)
- `evaluation/gold.json` (gold Cypher, rows and answers)
- `evaluation/neo4j_verification.json` (read-only Neo4j verification, 224 nodes, 1565 relationships; all 15 gold checks passed; no model calls)
- `evaluation/results/final/chatbot_results.json` and `evaluation/results/final/evaluation_results.csv` (final run, reviewed 15/15 correct)
- `evaluation/results/initial/chatbot_results.json` and `evaluation/results/initial/metadata.json` (initial partial run: 10 questions recorded, 5 not run)

No LLM evaluation was re-run for this analysis. The final manual review records 15 correct answers out of 15. The causes below explain the initial partial-run failures, the remaining final-run quality caveats, and the latency observed in the final run.

## Initial partial run: failures and corrections

`evaluation/results/initial/metadata.json` records that only Q1, Q2, Q5, Q6, Q8, Q9, Q10, Q12, Q13 and Q15 were run. Q3, Q4, Q7, Q11 and Q14 were not run. Of the 10 recorded questions, 9 have `status: ok` and Q15 has `status: error`.

| Question | Initial evidence | Initial failure or cause | Final run outcome |
|---|---|---|---|
| Q5 (Relationship) | `shortestPath` returned one hop; Cypher returned node names, hop count and provenance only, not `type(r)` | Missing relationship type: the answer knew Thor and Loki were directly connected with explicit provenance, but not that the link was `BROTHER_OF`. | Final Cypher returns direct relationships between Thor and Loki, including `BROTHER_OF`, `FOUGHT` and inferred `COSTAR_OF`; answer is correct. |
| Q6 (Relationship) | `WIELDS` rows returned Mjolnir and Stormbreaker | Wrong layer description: the answer called the `WIELDS` relationship an "explicit graph property". It is an explicit graph relationship, not a node property. | Final answer states Mjolnir and Stormbreaker and cites explicit graph data without calling them properties. |
| Q9 (Path-finding) | 4-hop path through Iron Man 2, Disney+, Deadpool & Wolverine and Wade Wilson | Wrong layer description: each hop was labeled an "explicit graph property" or Wikidata. The Cypher also queried Deadpool by `alias` and returned only names, so the answer correctly noted that Wade Wilson was not confirmed as Deadpool from the returned evidence. | Final Cypher includes endpoint alias and hop source; final answer uses a valid 4-hop shortest path and cites explicit data plus Wikidata. |
| Q12 (Listing) | Ultron appears in Avengers: Age of Ultron and VisionQuest | Wrong layer description: the answer ended with "Source: explicit graph property" for `APPEARED_IN` relationships. | Final answer states the two works and cites explicit graph data. |
| Q15 (Comparison) | One HTTP request recorded, `error: OpenRouter HTTP 429; no model fallback used` | Provider rate limit (HTTP 429) occurred before an answer was produced; no model fallback is configured. | Final run completed with 2 calls and the correct answer: Iron Man (2008) precedes Thor (2011). |

Other initial-run wording issues follow the same pattern. Q10 called Avengers `MEMBER_OF` edges "an explicit graph property with provenance explicit", and Q13 appended "explicit graph property" to film counts. The final prompt rules separate node properties from relationships and require source attribution by evidence layer.

## Final run: residual caveats while 15/15 are reviewed correct

| Question | Observation | Cause and impact |
|---|---|---|
| Q3 (Entity information) | Final answer: "Avengers: Endgame is 181 minutes long. Source: Wikidata." | Correct value, incomplete citation detail. The generated Cypher returned `f.name`, `f.duration_minutes` and a literal `'wikidata'` source, but not `f.wikidata_id` or a property identifier. The live node has `wikidata_id = Q23781155` and `duration_minutes = 181` from Wikidata property P2047 (`cypher/05_wikidata_enrichment.cypher`). The answer omits Q23781155 and P2047 because they were not returned. |
| Q3, Q5 (call count) | Final results record 3 model calls each. | Both records contain one Cypher call and two answer-stage calls (answers regenerated). The other 13 questions use 2 calls each, so the final run totals 32 calls instead of the 30-call two-call baseline. |
| Q5 (Relationship) | Final answer notes that `BROTHER_OF` is stored in both directions and collapses it to one family fact. | The graph stores two explicit `BROTHER_OF` edges between Thor and Loki; the answer correctly merges the symmetric duplicate and separates `FOUGHT` (explicit) from `COSTAR_OF` (inferred). |
| Q8, Q9 (Path-finding) | Final answers use 4-hop paths different from the single reference path examples in `gold.json`. | `evaluation/neo4j_verification.json` records `shortest_hops: 4` for both pairs. The grading note accepts any valid shortest domain path with correct relationship meanings and sources. Q8's final path is Eye of Agamotto -> Doctor Strange -> Earth-616 -> Iron Man -> Jon Favreau (all explicit). Q9's final path is Mjolnir -> Iron Man 2 -> Disney+ -> Deadpool & Wolverine -> Wade Wilson (explicit appearance/distribution records plus Wikidata `DISTRIBUTED_BY`). |
| Q10 (Listing) | Final answer is factually correct but ends with "explicit membership relationship (MEMBER_OF)". | Raw graph relationship label leaked into prose. The evidence layer is explicit, but the label should be translated to ordinary language; this is a style defect, not a factual error. |
| Q14 (Comparison) | Final answer: Tony Stark 11 teammates versus Steve Rogers 9. Counts match `evaluation/neo4j_verification.json`. | Counts include all `TEAMMATE_OF` edges from rule `same_org`. Tony Stark's 11 include Obadiah Stane (Villain), Howard Stark (Ally) and Pepper Potts (Ally) via Stark Industries, in addition to 8 Avengers teammates (Bruce Banner, Clint Barton, Natasha Romanoff, Sam Wilson, Steve Rogers, Thor, Vision, Wanda Maximoff). Obadiah Stane is therefore counted as Tony Stark's teammate even though he is a Villain. The verified gold numbers 11 and 9 are unchanged. |
| Q14 / Task 2 graph rule | Rule 3 (`ALLY_OF`) is a two-hop composition over `TEAMMATE_OF`, not a full transitive closure. | Live graph audit: 77 `TEAMMATE_OF`, 50 `ALLY_OF` (exactly the pairs with a common teammate and no direct teammate edge), and 113 non-direct pairs in the full `TEAMMATE_OF` closure. The two-hop rule misses 63 pairs that require three or more hops. It also creates 8 Villain-Hero `ALLY_OF` edges (7 involving Obadiah Stane via Tony Stark, plus Sentry to Steve Rogers via Bucky Barnes) and 1 additional Villain-AIEntity edge (Obadiah Stane to Vision). These are rule semantics caveats, not changes to the verified Task 4 gold counts. |
| Q1, Q2, Q11, Q13, Q15 | No factual error observed in the final run. | Q1 returns Chris Hemsworth for Thor; Q2 returns Iron Man for Tony Stark; Q11 lists five Phase 3 films; Q13 returns 8 films for Tony Stark and 7 for Nick Fury; Q15 compares release years 2008 and 2011. |

## Latency and call summary (final run)

Source: `evaluation/results/final/chatbot_results.json` and `evaluation/results/final/evaluation_results.csv`.

- Total final-run duration across 15 questions: 551,104 ms (551.1 s, about 9.2 min).
- Total API calls: 32 (one extra answer call for Q3 and one for Q5).
- Total prompt tokens: 23,963. Total completion tokens: 30,521.
- Slowest questions: Q6 82,176 ms (82.2 s), Q8 74,783 ms (74.8 s), Q13 64,614 ms (64.6 s), Q5 58,393 ms (58.4 s).
- Initial partial run duration across 10 questions: 285,580 ms (285.6 s, about 4.8 min), including Q15's failed HTTP 429 request.

## Mitigations already reflected in the final prompt/config

- Answer rules distinguish node properties from relationships and require ordinary-language translation of relationship labels.
- Cypher rules ask for direct relationship type, direction and source for related-pair questions; path questions return ordered node maps with alias and per-hop type/source.
- Provenance rules separate `explicit`, `inferred` and `wikidata`; a node being `wikidata_enriched` does not make all its properties Wikidata-sourced.
- Remaining known gaps: Q3 did not return QID/property identifier; Q10 still exposed one raw relationship label; response-time schema-pruning measurements await an OpenRouter key re-run.

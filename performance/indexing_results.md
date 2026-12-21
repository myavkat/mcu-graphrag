# Task 5 Indexing Benchmark Evidence

Generated (UTC): 2026-12-21T04:50:49.529621+00:00

Database: 224 nodes, 1565 relationships, 181 data nodes.
Method: 2 warm-up runs and 7 measured runs per query per state; median values reported. Before state has zero :Label(name) range indexes; after state has 14 :Label(name) range indexes.

| Query | db hits before | db hits after | reduction | server ms before | server ms after | plan before | plan after |
|---|---:|---:|---:|---:|---:|---|---|
| Q1 Entity information (Hero lookup by name) | 48 | 3 | 93.8% | 1.000 | 1.000 | ProduceResults -> Projection -> Filter -> NodeByLabelScan | ProduceResults -> Projection -> NodeIndexSeek |
| Q2 Relationship (Hero -WIELDS-> Weapon) | 33 | 12 | 63.6% | 1.000 | 1.000 | ProduceResults -> Projection -> Filter -> Expand(All) -> NodeByLabelScan | ProduceResults -> Projection -> Filter -> Expand(All) -> NodeIndexSeek |
| Q3 Path-finding (Mjolnir to Wade Wilson, 4 hops) | 129 | 71 | 45.0% | 1.000 | 1.000 | ProduceResults -> Projection -> ShortestPath -> CartesianProduct -> Filter -> NodeByLabelScan -> Filter -> NodeByLabelScan | ProduceResults -> Projection -> ShortestPath -> MultiNodeIndexSeek |
| Q4 Listing (Heroes in a Film) | 120 | 75 | 37.5% | 1.000 | 1.000 | ProduceResults -> Sort -> Projection -> Filter -> Expand(All) -> Filter -> NodeByLabelScan | ProduceResults -> Sort -> Projection -> Filter -> Expand(All) -> NodeIndexSeek |
| Q5 Comparison (teammate counts) | 87 | 46 | 47.1% | 1.000 | 1.000 | ProduceResults -> Sort -> EagerAggregation -> Filter -> Expand(All) -> Filter -> NodeByLabelScan | ProduceResults -> OrderedAggregation -> Filter -> Expand(All) -> NodeIndexSeek |

Plan strings list the PROFILE operator sequence. EXPLAIN plans are stored in indexing_results.json.

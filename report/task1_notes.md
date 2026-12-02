# Task 1 Report Notes (LPG Stage)

## Summary
- **Source corpus**: 5 Wikipedia articles on MCU Phase 1 (*Marvel Cinematic Universe: Phase One*, *Iron Man (2008 film)*, *Thor (film)*, *Captain America: The First Avenger*, and *The Avengers (2012 film)*), indexed in [source_text.md](../data/source_text.md) and saved under `data/sources/`.
- **LPG size**: 45 nodes (`Film`: 6, `Hero`: 8, `Ally`: 7, `Villain`: 7, `Director`: 5, `Organization`: 7, `Artifact`: 5) and 91 explicit relationships (`DIRECTED`: 6, `APPEARED_IN`: 41, `MEMBER_OF`: 18, `PARENT_OF`: 3, `BROTHER_OF`: 2, `FOUGHT`: 3, `KILLED`: 2, `ALLIED_WITH`: 1, `CREATED`: 2, `WIELDS`: 3, `STOLE`: 2, `FEATURED_IN`: 8).

## Report Answers

### (a) Which questions can your LPG answer directly?
Our LPG can directly answer any question that maps to explicitly stored node properties or explicit relationships:
- **Entity information**: "Who directed *Thor*?" (`Kenneth Branagh`), "When was *The Avengers* released in the U.S.?" (`2012-05-04`), "Who portrays Loki?" (`Tom Hiddleston`).
- **Explicit relationships**: "Which films did Nick Fury appear in?" (5 films), "Who are the members of the Avengers?" (Tony Stark, Bruce Banner, Thor, Steve Rogers, Natasha Romanoff, Clint Barton), "Which artifact does Thor wield?" (`Mjolnir`), "Who is Thor's brother?" (`Loki`).
- **Simple aggregations**: "Which director directed more than one Phase 1 film?" (`Jon Favreau`, 2 films), "How many Phase 1 films did Paramount Pictures distribute?" (4 films).

### (b) Example of a relationship that is not written in the graph but can logically be derived from it
- **`TEAMMATE_OF`**: Tony Stark and Thor are both connected to the `Avengers` node via `MEMBER_OF`, so they are logically teammates (`(Tony Stark)-[:TEAMMATE_OF]->(Thor)`), even though no `TEAMMATE_OF` edge exists in the LPG.
- **`COSTAR_OF`**: Similarly, characters who share an `APPEARED_IN` edge to the same `Film` node (for example, Tony Stark and Natasha Romanoff in *Iron Man 2* and *The Avengers*) are logically co-stars (`COSTAR_OF`), even though no `COSTAR_OF` edge is stored.

### (c) Why can you not answer this question yet?
In the LPG stage, the graph only stores explicitly created nodes and edges; it has no formal ontology (classes, subclass hierarchy, or domain/range semantics) and no inference rules to materialize derived relationships. As a result, querying for `[:TEAMMATE_OF]` or `[:COSTAR_OF]` directly returns no results, and the graph itself does not know that `Hero` and `Villain` are both subclasses of `Character`.

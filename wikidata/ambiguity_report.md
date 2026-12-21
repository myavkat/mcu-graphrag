# Wikidata Entity-Linking Ambiguity Report & Wikidata-Only Question Spec

**Date:** 2026-12-18. Repository review date: 2026-12-21. The Wikidata snapshot was not refreshed during the review; all links and claims below are as of 2026-12-18.
**Pipeline:** `wikidata/fetch_wikidata.py` (live `wbgetentities` verification + 16 live
`https://query.wikidata.org/sparql` queries, cached raw in `wikidata/wikidata_cache.json`).
**Link log:** `wikidata/wikidata_links.csv` (145 LPG node rows: **124 `linked`**,
**11 `linked_proxy`**, **3 `linked_shared_qid`**, **7 `unlinked`**; 138 linked rows map to
**136 unique QIDs**).

## 0. Verification method and link status definitions

1. Every QID in the curated map was resolved live from Wikipedia `pageprops` / Wikidata search
   / SPARQL on 2026-12-18 and is **re-verified live on every run** with `wbgetentities`
   (entity exists, has an English or `mul` label, and a description consistent with the LPG
   label; exact-label match is also accepted for upstream description typos, e.g. Shawn Levy
   Q323076 whose live description reads "Canadian fimmaker").
2. Where an MCU-specific Wikidata item exists with claims, it is used (`linked`). Where only
   a comics/general concept item exists, that item is used as a clearly flagged concept proxy
   (`linked_proxy`). Where Wikidata has one combined/aliased item for two LPG nodes, both are
   linked to it and flagged (`linked_shared_qid`). Where no clean dedicated item exists, the
   node is left empty (`unlinked`) rather than guessing.
3. All directed/undirected SPARQL enrichment is performed by `fetch_wikidata.py`; its
   16 SPARQL queries are cached raw (deterministically sorted bindings) in
   `wikidata/wikidata_cache.json`.

---

## 1. High-impact ambiguities resolved

| # | LPG node(s) | Candidate Wikidata entities considered (live QIDs) | Resolution | Why |
|---:|---|---|---|---|
| 1 | `Hero` **Tony Stark** vs `Film` **Iron Man** | Q23894967 Tony Stark (MCU character); Q180704 Iron Man (Marvel Comics character); Q139850003 Tony Stark (porn director); Q56486596 Antony A. Stark (astronomer); Q192724 Iron Man (2008 film); Q1369354 Iron Man (2008 video game) | **Tony Stark → Q23894967; Iron Man film → Q192724** | MCU-specific character item has P1441 works matching our films, P175 Robert Downey Jr.; comics character Q180704 rejected for the MCU Hero; the film QID is separate from both character items |
| 2 | `Hero` **Thor** vs `Film` **Thor** | Q24046102 Thor (MCU character); Q42952 Thor (Norse deity); Q717588 Thor (Marvel Comics character); Q3525794 Thor (shrimp genus); Q2428812 Thor (male given name); Q47554 Toruń; Q217020 Thor (2011 film) | **Hero Thor → Q24046102; Film Thor → Q217020** | MCU-character description and P1441 match MCU works; Norse deity Q42952 and comics Thor Q717588 are different entities; film is a MediaWork QID |
| 3 | `AIEntity` **Vision** and **White Vision** | Q24022584 Vision (MCU character); Q2307071 Vision (Marvel Comics character); Q162668 visual perception; Q7995506 White Vision (WWII pigeon) | **Vision → Q24022584; White Vision → Q24022584 (`linked_shared_qid`)** | No standalone Wikidata item for White Vision: enwiki "White Vision (Marvel Cinematic Universe)" redirects to Vision (MCU). Shared QID documented; do not add a uniqueness constraint on `wikidata_id` |
| 4 | `Villain` **Loki** vs `Series` **Loki** | Q24046118 Loki (MCU character); Q1147326 Loki (Marvel Comics); Q133147 Loki (Norse god); Q64349029 Loki (TV series); Q2625182 Loki (2007 video game) | **Villain Loki → Q24046118; Series Loki → Q64349029** | Same `name` "Loki" on two labels (`Villain` vs `Series`); label-scoped `MATCH` in 05 writes different QIDs to each; both ambiguous candidates distinguished by description/P31/P1441 |
| 5 | `Organization` **S.H.I.E.L.D.** | Q911971 S.H.I.E.L.D. (Marvel Comics agency); Q537911 Agents of S.H.I.E.L.D. (TV series); Q114795842 S.H.I.E.L.D. Crater Investigation Site; Q114785120 S.H.I.E.L.D. ad; Q30598680/Q28153714 comic series | **Q911971 (`linked_proxy`)** | No separate MCU agency item found; comics agency is the same concept; rejected the TV series, facilities and comic-series items |
| 6 | `Organization` **Time Variance Authority** | Q141163284 Time Variance Authority (MCU)  -  **exists but has ZERO claims**; Q7805186 Time Variance Authority (comics org)  -  P31, P1080, P1441 Loki Q64349029, P571 1986, P646, P5905 | **Q7805186 (`linked_proxy`)** | MCU-specific item is an empty Wikidata stub; comics item supplies real properties and the Loki work link. Q141163284 recorded here as a Wikidata completeness gap |
| 7 | `Villain` **Green Goblin** | Q63728971 Norman Osborn (2002–2007 Spider-Man film series character, Willem Dafoe); Q17090877 Norman Osborn (Marvel Comics); Q735721 Green Goblin alias; Q123037983 comics character | **Q63728971 (`linked_proxy`)** | No standalone No Way Home item; the Raimi-verse Norman Osborn returns in No Way Home as Green Goblin. Wikidata label is "Norman Osborn", not "Green Goblin" |
| 8 | `Villain` **Cassandra Nova** | Q858901 Cassandra Nova (comic character) only; no MCU item found | **Q858901 (`linked_proxy`)** | Closest entity; MCU portrayal by Emma Corrin flagged in CSV |
| 9 | `Weapon` **Mjolnir** and **Stormbreaker** | Q115826004 Mjolnir and Stormbreaker (combined MCU item, P31 fictional weapon/character); Q193813 Mjölnir (Norse mythology); Q1401384 Mjolnir (Marvel Comics, live label "Jonathan") | **Both → Q115826004 (`linked_shared_qid`)** | Wikidata has one combined item and enwiki "Mjolnir and Stormbreaker"; shared QID; sparse (P31 only) but real |
| 10 | `Villain` **Doctor Doom** | Q139685559 Doctor Doom (MCU character); Q430178 Doctor Doom (Marvel Comics); Q125179108/125179117 2005/2015 film variants; Q139500759 novel | **Q139685559** | MCU-specific item P1441 includes First Steps Q105105219 and VisionQuest Q126092795; MCU Doom is portrayed by Robert Downey Jr. and is a Tony Stark variant in Doomsday |
| 11 | `Ally` **Billy Maximoff** | Q139847093 Wiccan (MCU character); Q2519989 Wiccan/Billy Maximoff (Marvel Comics); Q112122181 MCU character list page | **Q139847093** | Live Wikidata label is "Wiccan"; P1441 includes WandaVision Q65980217 and Agatha All Along Q108837156; alias Billy Maximoff documented |
| 12 | `Organization` **Ten Rings / Hydra / Chitauri / Howling Commandos / Thunderbolts / X-Men / Stark Industries** | Q112135896 Ten Rings vs Q112136099 Mandarin's rings vs Q112338599 disambiguation; Q3052324 Marvel Hydra vs Q10578 constellation vs Q192290 genus vs Q170379 myth; Q3675212 Chitauri vs Q114872180 Chitauri Invasion; Q3141630 Howling Commandos vs Q28408064 2015 series; Q2527918 Thunderbolts team vs Q112322474 2025 film; Q128452 X-Men team vs Q2006869 film series; Q2601147 Stark Industries | **Comics/general concept proxies (`linked_proxy`)** for these 7; MCU Avengers Q106843272 and Guardians Q113576166 have dedicated MCU items | No separate MCU items for most organizations; all proxies flagged in CSV. Hydra constellation/genus/mythology, Mandarin's rings, event/film/series items rejected |

Other notable disambiguations recorded in `wikidata_links.csv`:
- **Magneto** Q105424624 (X-Men film character, Ian McKellen) over comics Q840291; **Professor X**
  Q105350971 (Charles Xavier film character) over comics Q838076; **Logan** Q97275436 (Logan
  film character, Hugh Jackman) over comics Wolverine Q186422 / animal Q14334; **Wade Wilson**
  Q113485245 (X-Men film series + MCU character) over comics Deadpool Q1631090 / NFL coach
  Q4108901 / murderer Q130279750.
- **MJ** Q23894605 (MCU Michelle "MJ" Jones) over comics Mary Jane Watson Q27810; **Nebula**
  Q24050097 (MCU) over comics Nebula Q2721134 / astronomical nebula Q42372 / insect genus
  Q6985278; **Laufey** Q24046153 (2011 film) over Norse figure Q607641 / singer Q61973202;
  **J.A.R.V.I.S.** Q23750365 (MCU) over Q65089566 (comics AI); **F.R.I.D.A.Y.** Q28173125
  (single "Friday" Marvel AI item, alias "F.R.I.D.A.Y. (Marvel Cinematic Universe)"); **Tesseract**
  Q110818826 (MCU feature) over OCR engine Q945242 / geometry Q12142 / group item Q106939354;
  **Doctor Strange** film Q18406872 vs character Q24034722 vs comics Q907767; **Thunderbolts***
  film Q112322474 vs Thunderbolts team Q2527918.

## 2. Proxy, shared-QID and unlinked nodes

### 2.1 `linked_proxy` (11 nodes)

| LPG node | Label | QID | Wikidata label | Note |
|---|---|---|---|---|
| S.H.I.E.L.D. | Organization | Q911971 | S.H.I.E.L.D. | Comics agency concept proxy; no MCU item |
| Stark Industries | Organization | Q2601147 | Stark Industries | Comics company concept proxy |
| Ten Rings | Organization | Q112135896 | Ten Rings | Comics org proxy |
| Hydra | Organization | Q3052324 | Hydra | Marvel Hydra org proxy |
| Howling Commandos | Organization | Q3141630 | Howling Commandos | Comics military org proxy |
| Chitauri | Organization | Q3675212 | Chitauri | Comics species proxy |
| Thunderbolts | Organization | Q2527918 | Thunderbolts | Comics team proxy |
| X-Men | Organization | Q128452 | X-Men | Comics team proxy |
| Time Variance Authority | Organization | Q7805186 | Time Variance Authority | Comics org proxy; MCU stub Q141163284 has 0 claims |
| Green Goblin | Villain | Q63728971 | Norman Osborn | Raimi Spider-Man film character proxy (returns in No Way Home) |
| Cassandra Nova | Villain | Q858901 | Cassandra Nova | Comics character proxy |

### 2.2 `linked_shared_qid` (3 nodes, 2 shared pairs)

| LPG nodes | Shared QID | Wikidata label | Explanation |
|---|---|---|---|
| Vision; White Vision | Q24022584 | Vision | No separate White Vision item; enwiki redirect merges it into Vision (MCU) |
| Mjolnir; Stormbreaker | Q115826004 | Mjolnir and Stormbreaker | Wikidata combined MCU weapons item; sparse (P31 only) |

### 2.3 `unlinked` (7 nodes, kept empty rather than guessed)

| LPG node | Label | Reason |
|---|---|---|
| Masters of the Mystic Arts | Organization | Only listed inside MCU organizations list article Q106617219; no standalone item |
| Fantastic Four | Organization | No standalone team item found (film Q105105219 / comics series items rejected) |
| Loki's Scepter | InfinityStone | No dedicated item; only mentioned in Infinity Stones group Q106939354 |
| Power Stone | InfinityStone | No dedicated item; group item Q106939354 only |
| Soul Stone | InfinityStone | No dedicated item; group item Q106939354 only |
| Infinity Gauntlet | Weapon | No dedicated MCU item; comics Infinity Gems Q4405595 / comic series Q2762009 are different concepts |
| Nano Gauntlet | Weapon | No dedicated item found |

These 7 rows are `unlinked` in `wikidata_links.csv` and receive no `wikidata_id` in 05.

### 2.4 Added Wikidata-only organization nodes (21)

`05_wikidata_enrichment.cypher` creates 21 new `:Organization` nodes from Wikidata distributor (P750) and production-company (P272) values. Together with the 138 linked LPG rows this gives 159 nodes carrying `wikidata_id` in the live graph. Two of the 21 added organizations, **Fórum Hungary (Q1005887)** and **The Walt Disney Company Iberia, S.L. (Q27902882)**, have no `wikidata_description` on live Wikidata; this is a minor data-completeness gap, not a link failure.

**Mjolnir and Stormbreaker note:** both Weapon nodes link to the single combined item **Q115826004** ("Mjolnir and Stormbreaker", P31 only, sparse). `wikidata_id` is therefore not unique in the graph, and both nodes share the same sparse item record. Do not add a uniqueness constraint on `wikidata_id`.

## 3. Data anomalies and Wikidata gaps found during verification

1. **Black Panther release-date discrepancy (Q23780734):** live Wikipedia gives US theatrical
   release **2018-02-16** (premiere 2018-01-29), while Wikidata P577 has non-deprecated
   **2018-02-15** with US qualifier P291=Q30. The LPG keeps
   `us_release_date: "2018-02-16"` (Wikipedia); 05 stores the raw Wikidata selection as
   `publication_date_wikidata: "2018-02-15"` so both are traceable.
2. **Deprecated P577 dates filtered:** Spider-Man: No Way Home (Q68934496, deprecated
   2021-07-16/2021-11-05), Doctor Strange in the Multiverse of Madness (Q64211112, deprecated
   2021 dates), and Avengers: Secret Wars (Q113244842, deprecated 2025-11-25/2027-05-07) have
   deprecated planned dates. Doomsday (Q113244839) has normal values for premiere
   (2026-12-14, qualifier Q54958436 Intuit Dome) and US release (2026-12-18, qualifier Q30);
   the US value is selected.
3. **TV-series date modeling is incomplete on Wikidata:** TV items mostly lack P577 and use
   P580/P582/P1113 instead. Specific gaps: Agatha All Along Q108837156 has P580 2024-09-18
   and P1113 9 but **no P582** (Wikipedia end 2024-10-30); Daredevil: Born Again overview
   Q113244844 has P580 2025-03-04 and P1113 17 but **no P582 and no P57**; Loki season 2
   Q112610403 has almost no claims (only P179); Wonder Man Q114779504 and VisionQuest
   Q126092795 omit one director each in P57. The LPG series dates/properties come from live
   Wikipedia (`release_start`, `release_end`, `episodes`, `season`/director notes).
4. **Distributor modeling differs from Wikipedia:** Wikidata P750 includes foreign/streaming
   distributors (e.g. Disney+, Netflix, Fandango, Fórum Hungary, SamFilm, InterCom, Warner
   Bros. Entertainment for individual titles). This creates 68 `DISTRIBUTED_BY` edges and
   21 Organization nodes in 05. Notably, for *The Fantastic Four: First Steps* (Q105105219),
   Wikidata P750 lists only **Fórum Hungary**, omitting Walt Disney Studios Motion Pictures
   (which Wikipedia names as distributor). Explicit 01 `distributor` values follow Wikipedia;
   Wikidata edges are clearly tagged `source: "wikidata"`.
5. **Sparse Wikidata items:** Time Variance Authority MCU item Q141163284 has 0 claims;
   TVA comics proxy Q7805186 has 7; Mjolnir/Stormbreaker combined Q115826004 has only P31
   (+ HAND ID); Tesseract Q110818826/Eye of Agamotto Q110825083 have P31 + P1080 + IDs;
   every linked node still has at least 4 Wikidata-derived fields in 05 (min 4, max 17).
6. **Validation typo accepted:** Shawn Levy Q323076 live description "Canadian fimmaker"
   failed keyword matching; accepted via exact live label match "Shawn Levy". No other QID
   failed live verification (136/136 unique QIDs verified).
7. **Wikidata timeline cutoff:** pipeline state reflects live Wikidata on 2026-12-18. The
   repository review on 2026-12-21 did not refresh Wikidata, so cite this snapshot as
   "Wikidata as of 2026-12-18". Re-run `python wikidata/fetch_wikidata.py --refresh` to
   refresh live claims/SPARQL cache (use `--offline` to rebuild outputs from the cached
   SPARQL responses only).

---

## 4. Wikidata-only chatbot test questions (Cypher + gold-standard answers)

These questions are answerable **only** from the Step 6 enrichment layer (node properties or
`source: "wikidata"` relationships generated by `05_wikidata_enrichment.cypher`), not from
the explicit 01 LPG properties. Answers must cite the Wikidata QID and property.

### WQ1  -  Music, box office, runtime and identifiers for *Avengers: Age of Ultron*

**Question:** "According to Wikidata, who composed the music for *Avengers: Age of Ultron*,
what was its worldwide box office and runtime, what is its IMDb ID, and what publication date
does Wikidata record?"

```cypher
MATCH (f:Film {name: "Avengers: Age of Ultron"})
WHERE f.wikidata_enriched = true
RETURN f.wikidata_id            AS qid,
       f.composer_wikidata      AS composers,
       f.box_office_usd         AS box_office_usd,
       f.duration_minutes       AS runtime_minutes,
       f.imdb_id                AS imdb_id,
       f.publication_date_wikidata AS publication_date_wikidata;
```

**Gold-standard answer (Wikidata):** Wikidata item **Q14171368** (*Avengers: Age of Ultron*)
returns `composer_wikidata = ["Brian Tyler", "Danny Elfman"]` (Wikidata **P86**),
`box_office_usd = 1402805868` (**P2142**), `duration_minutes = 141` (**P2047**),
`imdb_id = "tt2395427"` (**P345**), and `publication_date_wikidata = "2015-05-01"` (**P577**).
Attribution: "From Wikidata Q14171368 via properties P86, P2142, P2047, P345, P577
(`wikidata_enriched = true`)." None of these fields exist in the explicit 01 LPG.

### WQ2  -  Which works does Wikidata say are distributed by Walt Disney Studios Motion Pictures?

**Question:** "According to Wikidata, which works in the graph are distributed by Walt Disney
Studios Motion Pictures (P750), and how many are there?"

```cypher
MATCH (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o:Organization {name: "Walt Disney Studios Motion Pictures"})
RETURN o.wikidata_id AS distributor_qid,
       count(w) AS works_count,
       collect(w.name) AS works
ORDER BY works_count;
```

**Gold-standard answer (Wikidata):** Distributor Wikidata item **Q1323594**
(`o.wikidata_id`), count **19 works** via `source: "wikidata"` edges with
`wikidata_property: "P750"`:
*Avengers: Age of Ultron*, *Avengers: Doomsday*, *Avengers: Endgame*,
*Avengers: Infinity War*, *Black Panther*, *Black Panther: Wakanda Forever*,
*Captain America: Brave New World*, *Captain America: Civil War*,
*Captain America: The First Avenger*, *Captain America: The Winter Soldier*,
*Deadpool & Wolverine*, *Doctor Strange*, *Doctor Strange in the Multiverse of Madness*,
*Guardians of the Galaxy*, *Iron Man*, *Iron Man 2*, *The Avengers*, *Thor*, *Thunderbolts\**.
Attribution: "From Wikidata P750 edges (`source: "wikidata"`) to Q1323594; note this differs
from the explicit 01 `distributor` property (e.g. Phase 1 Paramount Pictures; *Fantastic Four:
First Steps* has no Walt Disney P750 on Wikidata as of 2026-12-18, only Fórum Hungary)."

### WQ3  -  In which works does Wikidata place Ultron, and who portrays him?

**Question:** "According to Wikidata, which MCU works feature Ultron (P1441 present in work),
and who is listed as his performer (P175)?"

```cypher
MATCH (c:AIEntity {name: "Ultron"})-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w)
RETURN c.wikidata_id             AS qid,
       c.portrayed_by            AS portrayed_by,
       collect(DISTINCT w.name)  AS works,
       collect(DISTINCT r.wikidata_property) AS wikidata_properties;
```

**Gold-standard answer (Wikidata):** Ultron is Wikidata item **Q27101591**; `portrayed_by =
["James Spader"]` (Wikidata **P175**); works via `PRESENT_IN_WORK` (`source: "wikidata"`,
**P1441**): **Avengers: Age of Ultron** and **VisionQuest** (also
`present_in_work_wikidata = ["Avengers: Age of Ultron", "VisionQuest"]`; node properties
`creator_wikidata = ["Joss Whedon"]` (P170) and `instance_of_wikidata = ["CGI character",
"fictional artificial intelligence", "fictional robot"]` (P31)). Attribution: "From Wikidata
Q27101591 via P1441, P175, P170, P31; the `PRESENT_IN_WORK` edges carry
`source: "wikidata"`." The explicit 01 graph also records Ultron appearances via
`APPEARED_IN`, so answers must state the relationship layer being cited.

---

## 5. Maintenance checklist

- `python wikidata/fetch_wikidata.py --refresh` - live re-verification of all 136 unique QIDs
  + 16 SPARQL queries; rewrites CSV, cache and 05.
- `scripts/validate_cypher.py` is referenced in earlier notes but is **not present** in this
  repository. Validation evidence for the submitted graph is recorded in
  `evaluation/neo4j_verification.json` (15/15 gold checks, 224 nodes, 1565 relationships),
  `evaluation/ERROR_ANALYSIS.md` and `performance/indexing_results.json`. Add a validator
  script before claiming a `VALIDATION PASSED` command here.
- Check the two added organization nodes without `wikidata_description` (Q1005887 and
  Q27902882) and the shared Mjolnir/Stormbreaker QID Q115826004 when refreshing.
- For questions requiring Phase 6 precision, say "Wikidata as of 2026-12-18" and cite the QID
  + property; for unlinked nodes (7 listed above) state that no Wikidata item is linked.

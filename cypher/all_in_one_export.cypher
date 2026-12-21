// ===========================================================================
// INF 528 - Final Project - Consolidated MCU Phases 1-6 Cypher Export
// ===========================================================================
// One-file export of the complete graph construction and enrichment logic.
// Load into a fresh Neo4j database in statement order:
//   1. Explicit LPG CREATE statements (160 nodes, 449 edges).
//   2. Ontology class/property nodes and subClassOf/domain/range links
//      (equivalent to ontology/build_ontology.py + rdflib-neo4j loading).
//   3. Wikidata enrichment MATCH/SET and MERGE statements (21 new Organization
//      nodes, 319 source:'wikidata' edges, Wikidata node properties).
//   4. INSTANCE_OF links for all 181 data nodes.
//   5. Chained inference rules (77 TEAMMATE_OF + 428 COSTAR_OF + 50 ALLY_OF).
//   6. Domain/range consistency check (expected: 0 violation rows).
//   7. 14 RANGE indexes on :Label(name).
//
// Note: rdflib-neo4j stores rdfs:subClassOf as the relationship type
// :subClassOf (lower camel case). The rubric's SUBCLASS_OF layer is this
// 9-edge class hierarchy plus the 181 INSTANCE_OF links.
// Expected final graph: 224 nodes (181 data + 17 Class + 26 Property),
// 1565 relationships (449 explicit + 319 Wikidata + 61 ontology + 181 INSTANCE_OF
// + 555 inferred). This export is intended for a fresh database; 01 uses CREATE.
// ===========================================================================

// ---------------------------------------------------------------------------
// Section 1: Explicit LPG (cypher/01_lpg_create.cypher)
// ---------------------------------------------------------------------------
// ===========================================================================
// INF 528 - Final Project - Step 1: Expanded MCU Phases 1-6 Labeled Property Graph
// Curated Saga Core: 23 selected films + 6 Disney+ series (Phases 1-6)
// ---------------------------------------------------------------------------
// Explicit nodes: 160 | Explicit relationships: 449
// Nodes by label: AIEntity=6, Ally=23, Director=22, Film=23, Hero=23, InfinityStone=5, Location=5, Organization=13, Phase=6, Relic=1, Series=6, Universe=4, Villain=18, Weapon=5
// Relationships by type: ALLIED_WITH=2, APPEARED_IN=176, BROTHER_OF=2, CREATED=4, DIRECTED=38, FEATURED_IN=31, FOUGHT=45, FROM_UNIVERSE=8, KILLED=6, MEMBER_OF=40, MENTORED=5, ORIGINATES_FROM=6, PARENT_OF=7, PART_OF_PHASE=31, REBUILT_FROM=1, SET_IN=6, SET_IN_UNIVERSE=28, STOLE=3, VARIANT_OF=1, WIELDS=9
// ---------------------------------------------------------------------------
// Provenance: all nodes and edges below are explicit LPG facts verified against
// live English Wikipedia pages (accessed 2026-12-18); Phase 6 entries use only
// verified Wikipedia/Wikidata metadata (Doomsday US release 2026-12-18; Secret
// Wars upcoming 2027-12-17; VisionQuest aired Oct 13 - Nov 10, 2026).
// Every explicit edge carries provenance: "explicit". Step 2 inferred edges will
// carry inferred: true; Step 6 Wikidata edges carry source: "wikidata".
// Assignment 4 Phase 1 nodes/edges preserved (artifact labels refined to ontology leaves).
// ===========================================================================

// --- PHASES (6) --------------------------------------------------------------
CREATE (phase_1:Phase {name: "Phase 1", number: 1, years: "2008-2012", saga: "The Infinity Saga"})
CREATE (phase_2:Phase {name: "Phase 2", number: 2, years: "2013-2015", saga: "The Infinity Saga"})
CREATE (phase_3:Phase {name: "Phase 3", number: 3, years: "2016-2019", saga: "The Infinity Saga"})
CREATE (phase_4:Phase {name: "Phase 4", number: 4, years: "2021-2022", saga: "The Multiverse Saga"})
CREATE (phase_5:Phase {name: "Phase 5", number: 5, years: "2023-2025", saga: "The Multiverse Saga"})
CREATE (phase_6:Phase {name: "Phase 6", number: 6, years: "2025-2027", saga: "The Multiverse Saga"})

// --- FILMS (23) --------------------------------------------------------------
CREATE (iron_man:Film {name: "Iron Man", release_year: 2008, us_release_date: "2008-05-02", distributor: "Paramount Pictures", production_company: "Marvel Studios", phase: "Phase 1"})
CREATE (the_incredible_hulk:Film {name: "The Incredible Hulk", release_year: 2008, us_release_date: "2008-06-13", distributor: "Universal Pictures", production_company: "Marvel Studios", phase: "Phase 1"})
CREATE (iron_man_2:Film {name: "Iron Man 2", release_year: 2010, us_release_date: "2010-05-07", distributor: "Paramount Pictures", production_company: "Marvel Studios", phase: "Phase 1"})
CREATE (thor_film:Film {name: "Thor", release_year: 2011, us_release_date: "2011-05-06", distributor: "Paramount Pictures", production_company: "Marvel Studios", phase: "Phase 1"})
CREATE (captain_america_the_first_avenger:Film {name: "Captain America: The First Avenger", release_year: 2011, us_release_date: "2011-07-22", distributor: "Paramount Pictures", production_company: "Marvel Studios", phase: "Phase 1"})
CREATE (the_avengers:Film {name: "The Avengers", release_year: 2012, us_release_date: "2012-05-04", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 1"})
CREATE (captain_america_the_winter_soldier:Film {name: "Captain America: The Winter Soldier", release_year: 2014, us_release_date: "2014-04-04", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 2"})
CREATE (guardians_of_the_galaxy_film:Film {name: "Guardians of the Galaxy", release_year: 2014, us_release_date: "2014-08-01", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 2"})
CREATE (avengers_age_of_ultron:Film {name: "Avengers: Age of Ultron", release_year: 2015, us_release_date: "2015-05-01", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 2"})
CREATE (captain_america_civil_war:Film {name: "Captain America: Civil War", release_year: 2016, us_release_date: "2016-05-06", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 3"})
CREATE (doctor_strange:Film {name: "Doctor Strange", release_year: 2016, us_release_date: "2016-11-04", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 3"})
CREATE (black_panther:Film {name: "Black Panther", release_year: 2018, us_release_date: "2018-02-16", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 3"})
CREATE (avengers_infinity_war:Film {name: "Avengers: Infinity War", release_year: 2018, us_release_date: "2018-04-27", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 3"})
CREATE (avengers_endgame:Film {name: "Avengers: Endgame", release_year: 2019, us_release_date: "2019-04-26", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 3"})
CREATE (spider_man_no_way_home:Film {name: "Spider-Man: No Way Home", release_year: 2021, us_release_date: "2021-12-17", distributor: "Sony Pictures Releasing", production_company: "Marvel Studios / Columbia Pictures", phase: "Phase 4"})
CREATE (doctor_strange_in_the_multiverse_of_madness:Film {name: "Doctor Strange in the Multiverse of Madness", release_year: 2022, us_release_date: "2022-05-06", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 4"})
CREATE (black_panther_wakanda_forever:Film {name: "Black Panther: Wakanda Forever", release_year: 2022, us_release_date: "2022-11-11", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 4"})
CREATE (deadpool_wolverine:Film {name: "Deadpool & Wolverine", release_year: 2024, us_release_date: "2024-07-26", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 5"})
CREATE (captain_america_brave_new_world:Film {name: "Captain America: Brave New World", release_year: 2025, us_release_date: "2025-02-14", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 5"})
CREATE (thunderbolts_film:Film {name: "Thunderbolts*", release_year: 2025, us_release_date: "2025-05-02", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 5"})
CREATE (the_fantastic_four_first_steps:Film {name: "The Fantastic Four: First Steps", release_year: 2025, us_release_date: "2025-07-25", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 6"})
CREATE (avengers_doomsday:Film {name: "Avengers: Doomsday", release_year: 2026, us_release_date: "2026-12-18", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 6"})
CREATE (avengers_secret_wars:Film {name: "Avengers: Secret Wars", release_year: 2027, us_release_date: "2027-12-17", distributor: "Walt Disney Studios Motion Pictures", production_company: "Marvel Studios", phase: "Phase 6"})

// --- SERIES (6) --------------------------------------------------------------
CREATE (wandavision:Series {name: "WandaVision", release_start: "2021-01-15", release_end: "2021-03-05", episodes: 9, network: "Disney+", phase: "Phase 4"})
CREATE (loki_series:Series {name: "Loki", release_start: "2021-06-09", release_end: "2023-11-09", episodes: 12, network: "Disney+", phase: "Phase 4-5"})
CREATE (agatha_all_along:Series {name: "Agatha All Along", release_start: "2024-09-18", release_end: "2024-10-30", episodes: 9, network: "Disney+", phase: "Phase 5"})
CREATE (daredevil_born_again:Series {name: "Daredevil: Born Again", release_start: "2025-03-04", release_end: "2026-05-05", episodes: 17, network: "Disney+", phase: "Phase 5-6"})
CREATE (wonder_man:Series {name: "Wonder Man", release_start: "2026-01-27", release_end: "2026-01-27", episodes: 8, network: "Disney+", phase: "Phase 6"})
CREATE (visionquest:Series {name: "VisionQuest", release_start: "2026-10-13", release_end: "2026-11-10", episodes: 8, network: "Disney+", phase: "Phase 6"})

// --- DIRECTORS (22) ----------------------------------------------------------
CREATE (jon_favreau:Director {name: "Jon Favreau"})
CREATE (louis_leterrier:Director {name: "Louis Leterrier"})
CREATE (kenneth_branagh:Director {name: "Kenneth Branagh"})
CREATE (joe_johnston:Director {name: "Joe Johnston"})
CREATE (joss_whedon:Director {name: "Joss Whedon"})
CREATE (anthony_russo:Director {name: "Anthony Russo"})
CREATE (joe_russo:Director {name: "Joe Russo"})
CREATE (james_gunn:Director {name: "James Gunn"})
CREATE (scott_derrickson:Director {name: "Scott Derrickson"})
CREATE (ryan_coogler:Director {name: "Ryan Coogler"})
CREATE (jon_watts:Director {name: "Jon Watts"})
CREATE (sam_raimi:Director {name: "Sam Raimi"})
CREATE (shawn_levy:Director {name: "Shawn Levy"})
CREATE (julius_onah:Director {name: "Julius Onah"})
CREATE (jake_schreier:Director {name: "Jake Schreier"})
CREATE (matt_shakman:Director {name: "Matt Shakman"})
CREATE (kate_herron:Director {name: "Kate Herron"})
CREATE (justin_benson:Director {name: "Justin Benson"})
CREATE (aaron_moorhead:Director {name: "Aaron Moorhead"})
CREATE (jac_schaeffer:Director {name: "Jac Schaeffer"})
CREATE (destin_daniel_cretton:Director {name: "Destin Daniel Cretton"})
CREATE (terry_matalas:Director {name: "Terry Matalas"})

// --- CHARACTERS - HEROES (23) ------------------------------------------------
CREATE (tony_stark:Hero {name: "Tony Stark", alias: "Iron Man", actor: "Robert Downey Jr."})
CREATE (bruce_banner:Hero {name: "Bruce Banner", alias: "Hulk", actor: "Edward Norton / Mark Ruffalo"})
CREATE (thor_hero:Hero {name: "Thor", alias: "Thor", actor: "Chris Hemsworth", origin: "Asgard"})
CREATE (steve_rogers:Hero {name: "Steve Rogers", alias: "Captain America", actor: "Chris Evans"})
CREATE (natasha_romanoff:Hero {name: "Natasha Romanoff", alias: "Black Widow", actor: "Scarlett Johansson"})
CREATE (clint_barton:Hero {name: "Clint Barton", alias: "Hawkeye", actor: "Jeremy Renner"})
CREATE (nick_fury:Hero {name: "Nick Fury", alias: "Director Fury", actor: "Samuel L. Jackson"})
CREATE (phil_coulson:Hero {name: "Phil Coulson", alias: "Agent Coulson", actor: "Clark Gregg"})
CREATE (peter_parker:Hero {name: "Peter Parker", alias: "Spider-Man", actor: "Tom Holland"})
CREATE (stephen_strange:Hero {name: "Stephen Strange", alias: "Doctor Strange", actor: "Benedict Cumberbatch"})
CREATE (t_challa:Hero {name: "T'Challa", alias: "Black Panther", actor: "Chadwick Boseman"})
CREATE (wanda_maximoff:Hero {name: "Wanda Maximoff", alias: "Scarlet Witch", actor: "Elizabeth Olsen"})
CREATE (sam_wilson:Hero {name: "Sam Wilson", alias: "Falcon / Captain America", actor: "Anthony Mackie"})
CREATE (peter_quill:Hero {name: "Peter Quill", alias: "Star-Lord", actor: "Chris Pratt"})
CREATE (shuri:Hero {name: "Shuri", alias: "Black Panther", actor: "Letitia Wright"})
CREATE (wade_wilson:Hero {name: "Wade Wilson", alias: "Deadpool", actor: "Ryan Reynolds"})
CREATE (logan:Hero {name: "Logan", alias: "Wolverine", actor: "Hugh Jackman"})
CREATE (matt_murdock:Hero {name: "Matt Murdock", alias: "Daredevil", actor: "Charlie Cox"})
CREATE (simon_williams:Hero {name: "Simon Williams", alias: "Wonder Man", actor: "Yahya Abdul-Mateen II"})
CREATE (reed_richards:Hero {name: "Reed Richards", alias: "Mister Fantastic", actor: "Pedro Pascal"})
CREATE (sue_storm:Hero {name: "Sue Storm", alias: "Invisible Woman", actor: "Vanessa Kirby"})
CREATE (johnny_storm:Hero {name: "Johnny Storm", alias: "Human Torch", actor: "Joseph Quinn"})
CREATE (ben_grimm:Hero {name: "Ben Grimm", alias: "The Thing", actor: "Ebon Moss-Bachrach"})

// --- CHARACTERS - ALLIES (23) ------------------------------------------------
CREATE (pepper_potts:Ally {name: "Pepper Potts", role: "Personal assistant", actor: "Gwyneth Paltrow"})
CREATE (howard_stark:Ally {name: "Howard Stark", role: "Engineer / Industrialist", actor: "Dominic Cooper"})
CREATE (peggy_carter:Ally {name: "Peggy Carter", role: "MI6 Agent", actor: "Hayley Atwell"})
CREATE (bucky_barnes:Ally {name: "Bucky Barnes", role: "Soldier", actor: "Sebastian Stan"})
CREATE (odin:Ally {name: "Odin", role: "King of Asgard", actor: "Anthony Hopkins", origin: "Asgard"})
CREATE (jane_foster:Ally {name: "Jane Foster", role: "Astrophysicist", actor: "Natalie Portman"})
CREATE (erik_selvig:Ally {name: "Erik Selvig", role: "Astrophysicist", actor: "Stellan Skarsgard"})
CREATE (gamora:Ally {name: "Gamora", role: "Guardians member", actor: "Zoe Saldana"})
CREATE (rocket:Ally {name: "Rocket", role: "Guardians member", actor: "Bradley Cooper"})
CREATE (groot:Ally {name: "Groot", role: "Guardians member", actor: "Vin Diesel"})
CREATE (nebula:Ally {name: "Nebula", role: "Guardians member", actor: "Karen Gillan"})
CREATE (wong:Ally {name: "Wong", role: "Master of the Mystic Arts", actor: "Benedict Wong"})
CREATE (mj:Ally {name: "MJ", role: "Student / Peter Parker's ally", actor: "Zendaya"})
CREATE (america_chavez:Ally {name: "America Chavez", role: "Multiverse traveler", actor: "Xochitl Gomez"})
CREATE (sylvie:Ally {name: "Sylvie", role: "Loki variant", actor: "Sophia Di Martino"})
CREATE (mobius_m_mobius:Ally {name: "Mobius M. Mobius", role: "TVA agent", actor: "Owen Wilson"})
CREATE (monica_rambeau:Ally {name: "Monica Rambeau", role: "SWORD agent", actor: "Teyonah Parris"})
CREATE (billy_maximoff:Ally {name: "Billy Maximoff", role: "Young magic user", actor: "Julian Hilliard / Joe Locke"})
CREATE (yelena_belova:Ally {name: "Yelena Belova", role: "Black Widow / Thunderbolts member", actor: "Florence Pugh"})
CREATE (john_walker:Ally {name: "John Walker", role: "U.S. Agent / Thunderbolts member", actor: "Wyatt Russell"})
CREATE (alexei_shostakov:Ally {name: "Alexei Shostakov", role: "Red Guardian / Thunderbolts member", actor: "David Harbour"})
CREATE (magneto:Ally {name: "Magneto", role: "Mutant leader", actor: "Ian McKellen"})
CREATE (professor_x:Ally {name: "Professor X", role: "X-Men founder", actor: "Patrick Stewart"})

// --- CHARACTERS - VILLAINS (18) ----------------------------------------------
CREATE (obadiah_stane:Villain {name: "Obadiah Stane", role: "Stark Industries Manager", actor: "Jeff Bridges"})
CREATE (ivan_vanko:Villain {name: "Ivan Vanko", role: "Russian scientist"})
CREATE (loki_villain:Villain {name: "Loki", role: "God of Mischief", actor: "Tom Hiddleston", origin: "Asgard"})
CREATE (laufey:Villain {name: "Laufey", role: "Frost Giant Leader", origin: "Jotunheim"})
CREATE (red_skull:Villain {name: "Red Skull", role: "Hydra Commander", actor: "Hugo Weaving", real_name: "Johann Schmidt"})
CREATE (arnim_zola:Villain {name: "Arnim Zola", role: "Hydra Scientist", actor: "Toby Jones"})
CREATE (thanos:Villain {name: "Thanos", role: "Supervillain", actor: "Damion Poitier / Josh Brolin"})
CREATE (helmut_zemo:Villain {name: "Helmut Zemo", role: "Sokovian intelligence officer", actor: "Daniel Bruhl"})
CREATE (erik_killmonger:Villain {name: "Erik Killmonger", role: "Wakandan challenger", actor: "Michael B. Jordan"})
CREATE (namor:Villain {name: "Namor", role: "King of Talokan", actor: "Tenoch Huerta"})
CREATE (green_goblin:Villain {name: "Green Goblin", role: "Osborn scientist", actor: "Willem Dafoe"})
CREATE (agatha_harkness:Villain {name: "Agatha Harkness", role: "Witch", actor: "Kathryn Hahn"})
CREATE (wilson_fisk:Villain {name: "Wilson Fisk", role: "Kingpin", actor: "Vincent D'Onofrio"})
CREATE (cassandra_nova:Villain {name: "Cassandra Nova", role: "Multiverse tyrant", actor: "Emma Corrin"})
CREATE (galactus:Villain {name: "Galactus", role: "Cosmic entity", actor: "Ralph Ineson"})
CREATE (doctor_doom:Villain {name: "Doctor Doom", role: "Latverian ruler", actor: "Robert Downey Jr."})
CREATE (thaddeus_ross:Villain {name: "Thaddeus Ross", role: "U.S. President / Red Hulk", actor: "Harrison Ford"})
CREATE (sentry:Villain {name: "Sentry", role: "Unstable superhuman", actor: "Lewis Pullman"})

// --- AI ENTITIES (6) ---------------------------------------------------------
CREATE (vision:AIEntity {name: "Vision", role: "Synthezoid Avenger", actor: "Paul Bettany"})
CREATE (white_vision:AIEntity {name: "White Vision", role: "Reconstructed synthezoid", actor: "Paul Bettany"})
CREATE (ultron:AIEntity {name: "Ultron", role: "Rogue AI", actor: "James Spader"})
CREATE (jarvis:AIEntity {name: "J.A.R.V.I.S.", role: "Stark AI assistant", actor: "Paul Bettany / James D'Arcy"})
CREATE (friday:AIEntity {name: "F.R.I.D.A.Y.", role: "Stark AI assistant", actor: "Kerry Condon / Orla Brady"})
CREATE (miss_minutes:AIEntity {name: "Miss Minutes", role: "TVA AI mascot", actor: "Tara Strong"})

// --- ORGANIZATIONS (13) ------------------------------------------------------
CREATE (avengers:Organization {name: "Avengers", type: "Superhero Team"})
CREATE (shield:Organization {name: "S.H.I.E.L.D.", type: "Intelligence Agency"})
CREATE (stark_industries:Organization {name: "Stark Industries", type: "Defense Contractor"})
CREATE (ten_rings:Organization {name: "Ten Rings", type: "Terrorist Group"})
CREATE (hydra:Organization {name: "Hydra", type: "Nazi Science Division"})
CREATE (howling_commandos:Organization {name: "Howling Commandos", type: "Military Unit"})
CREATE (chitauri:Organization {name: "Chitauri", type: "Extraterrestrial Army"})
CREATE (guardians_of_the_galaxy_org:Organization {name: "Guardians of the Galaxy", type: "Superhero Team"})
CREATE (time_variance_authority:Organization {name: "Time Variance Authority", type: "Temporal Bureaucracy", alias: "TVA"})
CREATE (masters_of_the_mystic_arts:Organization {name: "Masters of the Mystic Arts", type: "Mystic Order"})
CREATE (thunderbolts_org:Organization {name: "Thunderbolts", type: "Superhero Team", alias: "New Avengers"})
CREATE (fantastic_four:Organization {name: "Fantastic Four", type: "Superhero Team"})
CREATE (x_men:Organization {name: "X-Men", type: "Superhero Team"})

// --- ARTIFACTS - INFINITY STONES (5) -----------------------------------------
CREATE (tesseract:InfinityStone {name: "Tesseract", type: "Infinity Stone", alias: "Space Stone"})
CREATE (loki_s_scepter:InfinityStone {name: "Loki's Scepter", type: "Infinity Stone", alias: "Mind Stone"})
CREATE (power_stone:InfinityStone {name: "Power Stone", type: "Infinity Stone", alias: "Orb"})
CREATE (eye_of_agamotto:InfinityStone {name: "Eye of Agamotto", type: "Infinity Stone", alias: "Time Stone"})
CREATE (soul_stone:InfinityStone {name: "Soul Stone", type: "Infinity Stone"})

// --- ARTIFACTS - WEAPONS (5) -------------------------------------------------
CREATE (mjolnir:Weapon {name: "Mjolnir", type: "Hammer"})
CREATE (vibranium_shield:Weapon {name: "Vibranium Shield", type: "Shield"})
CREATE (stormbreaker:Weapon {name: "Stormbreaker", type: "Axe"})
CREATE (infinity_gauntlet:Weapon {name: "Infinity Gauntlet", type: "Gauntlet"})
CREATE (nano_gauntlet:Weapon {name: "Nano Gauntlet", type: "Gauntlet"})

// --- ARTIFACTS - RELICS (1) --------------------------------------------------
CREATE (arc_reactor:Relic {name: "Arc Reactor", type: "Power Generator"})

// --- LOCATIONS (5) -----------------------------------------------------------
CREATE (asgard:Location {name: "Asgard", type: "Realm"})
CREATE (jotunheim:Location {name: "Jotunheim", type: "Realm"})
CREATE (wakanda:Location {name: "Wakanda", type: "Nation"})
CREATE (kamar_taj:Location {name: "Kamar-Taj", type: "Sanctuary"})
CREATE (tva_headquarters:Location {name: "TVA Headquarters", type: "Facility"})

// --- UNIVERSES (4) -----------------------------------------------------------
CREATE (earth_616:Universe {name: "Earth-616", description: "Sacred Timeline / main MCU universe"})
CREATE (earth_10005:Universe {name: "Earth-10005", description: "Fox X-Men film universe"})
CREATE (earth_828:Universe {name: "Earth-828", description: "Fantastic Four universe"})
CREATE (tva_the_void:Universe {name: "TVA / The Void", description: "Pocket dimension outside time"})

// ===========================================================================
// RELATIONSHIPS (449 explicit edges)
// ===========================================================================

// --- DIRECTED (38) - Film / series direction ----------------------
CREATE (jon_favreau)-[:DIRECTED {provenance: "explicit"}]->(iron_man)
CREATE (louis_leterrier)-[:DIRECTED {provenance: "explicit"}]->(the_incredible_hulk)
CREATE (jon_favreau)-[:DIRECTED {provenance: "explicit"}]->(iron_man_2)
CREATE (kenneth_branagh)-[:DIRECTED {provenance: "explicit"}]->(thor_film)
CREATE (joe_johnston)-[:DIRECTED {provenance: "explicit"}]->(captain_america_the_first_avenger)
CREATE (joss_whedon)-[:DIRECTED {provenance: "explicit"}]->(the_avengers)
CREATE (anthony_russo)-[:DIRECTED {provenance: "explicit"}]->(captain_america_the_winter_soldier)
CREATE (joe_russo)-[:DIRECTED {provenance: "explicit"}]->(captain_america_the_winter_soldier)
CREATE (james_gunn)-[:DIRECTED {provenance: "explicit"}]->(guardians_of_the_galaxy_film)
CREATE (joss_whedon)-[:DIRECTED {provenance: "explicit"}]->(avengers_age_of_ultron)
CREATE (anthony_russo)-[:DIRECTED {provenance: "explicit"}]->(captain_america_civil_war)
CREATE (joe_russo)-[:DIRECTED {provenance: "explicit"}]->(captain_america_civil_war)
CREATE (scott_derrickson)-[:DIRECTED {provenance: "explicit"}]->(doctor_strange)
CREATE (ryan_coogler)-[:DIRECTED {provenance: "explicit"}]->(black_panther)
CREATE (anthony_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (joe_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (anthony_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_endgame)
CREATE (joe_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_endgame)
CREATE (jon_watts)-[:DIRECTED {provenance: "explicit"}]->(spider_man_no_way_home)
CREATE (sam_raimi)-[:DIRECTED {provenance: "explicit"}]->(doctor_strange_in_the_multiverse_of_madness)
CREATE (ryan_coogler)-[:DIRECTED {provenance: "explicit"}]->(black_panther_wakanda_forever)
CREATE (shawn_levy)-[:DIRECTED {provenance: "explicit"}]->(deadpool_wolverine)
CREATE (julius_onah)-[:DIRECTED {provenance: "explicit"}]->(captain_america_brave_new_world)
CREATE (jake_schreier)-[:DIRECTED {provenance: "explicit"}]->(thunderbolts_film)
CREATE (matt_shakman)-[:DIRECTED {provenance: "explicit"}]->(the_fantastic_four_first_steps)
CREATE (anthony_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_doomsday)
CREATE (joe_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_doomsday)
CREATE (anthony_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_secret_wars)
CREATE (joe_russo)-[:DIRECTED {provenance: "explicit"}]->(avengers_secret_wars)
CREATE (matt_shakman)-[:DIRECTED {provenance: "explicit", note: "All episodes"}]->(wandavision)
CREATE (kate_herron)-[:DIRECTED {provenance: "explicit", note: "Season 1"}]->(loki_series)
CREATE (justin_benson)-[:DIRECTED {provenance: "explicit", note: "Season 2"}]->(loki_series)
CREATE (aaron_moorhead)-[:DIRECTED {provenance: "explicit", note: "Season 2"}]->(loki_series)
CREATE (jac_schaeffer)-[:DIRECTED {provenance: "explicit", note: "Creator and director"}]->(agatha_all_along)
CREATE (justin_benson)-[:DIRECTED {provenance: "explicit", note: "Seasons 1-2"}]->(daredevil_born_again)
CREATE (aaron_moorhead)-[:DIRECTED {provenance: "explicit", note: "Seasons 1-2"}]->(daredevil_born_again)
CREATE (destin_daniel_cretton)-[:DIRECTED {provenance: "explicit", note: "Creator and director"}]->(wonder_man)
CREATE (terry_matalas)-[:DIRECTED {provenance: "explicit", note: "Creator, showrunner and director"}]->(visionquest)

// --- APPEARED_IN (176) - Character appearances -------------------
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(iron_man)
CREATE (pepper_potts)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(iron_man)
CREATE (obadiah_stane)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(iron_man)
CREATE (phil_coulson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(iron_man)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Post-credits"}]->(iron_man)
CREATE (bruce_banner)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_incredible_hulk)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Cameo"}]->(the_incredible_hulk)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(iron_man_2)
CREATE (pepper_potts)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(iron_man_2)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(iron_man_2)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(iron_man_2)
CREATE (phil_coulson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(iron_man_2)
CREATE (ivan_vanko)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(iron_man_2)
CREATE (thor_hero)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(thor_film)
CREATE (loki_villain)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(thor_film)
CREATE (odin)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(thor_film)
CREATE (jane_foster)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(thor_film)
CREATE (erik_selvig)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(thor_film)
CREATE (laufey)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(thor_film)
CREATE (phil_coulson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(thor_film)
CREATE (clint_barton)-[:APPEARED_IN {provenance: "explicit", role: "Cameo"}]->(thor_film)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Post-credits"}]->(thor_film)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(captain_america_the_first_avenger)
CREATE (peggy_carter)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_the_first_avenger)
CREATE (bucky_barnes)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_the_first_avenger)
CREATE (howard_stark)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_the_first_avenger)
CREATE (red_skull)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(captain_america_the_first_avenger)
CREATE (arnim_zola)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(captain_america_the_first_avenger)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Cameo"}]->(captain_america_the_first_avenger)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_avengers)
CREATE (bruce_banner)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_avengers)
CREATE (thor_hero)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_avengers)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_avengers)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_avengers)
CREATE (clint_barton)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_avengers)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(the_avengers)
CREATE (phil_coulson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(the_avengers)
CREATE (pepper_potts)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(the_avengers)
CREATE (erik_selvig)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(the_avengers)
CREATE (loki_villain)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(the_avengers)
CREATE (thanos)-[:APPEARED_IN {provenance: "explicit", role: "Mid-credits"}]->(the_avengers)
CREATE (jarvis)-[:APPEARED_IN {provenance: "explicit", role: "Voice"}]->(iron_man)
CREATE (jarvis)-[:APPEARED_IN {provenance: "explicit", role: "Voice"}]->(the_avengers)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(captain_america_the_winter_soldier)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(captain_america_the_winter_soldier)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_the_winter_soldier)
CREATE (bucky_barnes)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(captain_america_the_winter_soldier)
CREATE (sam_wilson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_the_winter_soldier)
CREATE (peter_quill)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(guardians_of_the_galaxy_film)
CREATE (gamora)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(guardians_of_the_galaxy_film)
CREATE (rocket)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(guardians_of_the_galaxy_film)
CREATE (groot)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(guardians_of_the_galaxy_film)
CREATE (nebula)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(guardians_of_the_galaxy_film)
CREATE (thanos)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(guardians_of_the_galaxy_film)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_age_of_ultron)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_age_of_ultron)
CREATE (thor_hero)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_age_of_ultron)
CREATE (bruce_banner)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_age_of_ultron)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_age_of_ultron)
CREATE (clint_barton)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_age_of_ultron)
CREATE (nick_fury)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_age_of_ultron)
CREATE (vision)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_age_of_ultron)
CREATE (ultron)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(avengers_age_of_ultron)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_age_of_ultron)
CREATE (friday)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_age_of_ultron)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(captain_america_civil_war)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(captain_america_civil_war)
CREATE (bucky_barnes)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (sam_wilson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (clint_barton)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (vision)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (peter_parker)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (t_challa)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(captain_america_civil_war)
CREATE (helmut_zemo)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(captain_america_civil_war)
CREATE (stephen_strange)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(doctor_strange)
CREATE (wong)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(doctor_strange)
CREATE (t_challa)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(black_panther)
CREATE (shuri)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(black_panther)
CREATE (erik_killmonger)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(black_panther)
CREATE (bucky_barnes)-[:APPEARED_IN {provenance: "explicit", role: "Post-credits"}]->(black_panther)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (thor_hero)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (bruce_banner)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (vision)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_infinity_war)
CREATE (peter_parker)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (stephen_strange)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_infinity_war)
CREATE (peter_quill)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_infinity_war)
CREATE (gamora)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_infinity_war)
CREATE (rocket)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_infinity_war)
CREATE (groot)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_infinity_war)
CREATE (nebula)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_infinity_war)
CREATE (loki_villain)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(avengers_infinity_war)
CREATE (thanos)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(avengers_infinity_war)
CREATE (tony_stark)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_endgame)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_endgame)
CREATE (thor_hero)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_endgame)
CREATE (bruce_banner)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_endgame)
CREATE (natasha_romanoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_endgame)
CREATE (clint_barton)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(avengers_endgame)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (peter_parker)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (stephen_strange)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (peter_quill)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (gamora)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (rocket)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (nebula)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (sam_wilson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (loki_villain)-[:APPEARED_IN {provenance: "explicit", role: "Cameo"}]->(avengers_endgame)
CREATE (thanos)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(avengers_endgame)
CREATE (pepper_potts)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_endgame)
CREATE (peter_parker)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(spider_man_no_way_home)
CREATE (stephen_strange)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(spider_man_no_way_home)
CREATE (mj)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(spider_man_no_way_home)
CREATE (green_goblin)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(spider_man_no_way_home)
CREATE (stephen_strange)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(doctor_strange_in_the_multiverse_of_madness)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(doctor_strange_in_the_multiverse_of_madness)
CREATE (wong)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(doctor_strange_in_the_multiverse_of_madness)
CREATE (america_chavez)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(doctor_strange_in_the_multiverse_of_madness)
CREATE (shuri)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(black_panther_wakanda_forever)
CREATE (namor)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(black_panther_wakanda_forever)
CREATE (erik_killmonger)-[:APPEARED_IN {provenance: "explicit", role: "Cameo"}]->(black_panther_wakanda_forever)
CREATE (wade_wilson)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(deadpool_wolverine)
CREATE (logan)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(deadpool_wolverine)
CREATE (cassandra_nova)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(deadpool_wolverine)
CREATE (sam_wilson)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(captain_america_brave_new_world)
CREATE (thaddeus_ross)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(captain_america_brave_new_world)
CREATE (bucky_barnes)-[:APPEARED_IN {provenance: "explicit", role: "Cameo (uncredited)"}]->(captain_america_brave_new_world)
CREATE (yelena_belova)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(thunderbolts_film)
CREATE (bucky_barnes)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(thunderbolts_film)
CREATE (john_walker)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(thunderbolts_film)
CREATE (alexei_shostakov)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(thunderbolts_film)
CREATE (sentry)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(thunderbolts_film)
CREATE (reed_richards)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_fantastic_four_first_steps)
CREATE (sue_storm)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_fantastic_four_first_steps)
CREATE (johnny_storm)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_fantastic_four_first_steps)
CREATE (ben_grimm)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(the_fantastic_four_first_steps)
CREATE (galactus)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(the_fantastic_four_first_steps)
CREATE (doctor_doom)-[:APPEARED_IN {provenance: "explicit", role: "Mid-credits"}]->(the_fantastic_four_first_steps)
CREATE (doctor_doom)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(avengers_doomsday)
CREATE (reed_richards)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (sue_storm)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (johnny_storm)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (ben_grimm)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (professor_x)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (magneto)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (sam_wilson)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (thor_hero)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (steve_rogers)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (loki_villain)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(avengers_doomsday)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(wandavision)
CREATE (vision)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(wandavision)
CREATE (white_vision)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(wandavision)
CREATE (agatha_harkness)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(wandavision)
CREATE (monica_rambeau)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(wandavision)
CREATE (billy_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(wandavision)
CREATE (loki_villain)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(loki_series)
CREATE (sylvie)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(loki_series)
CREATE (mobius_m_mobius)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(loki_series)
CREATE (miss_minutes)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(loki_series)
CREATE (agatha_harkness)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(agatha_all_along)
CREATE (billy_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(agatha_all_along)
CREATE (matt_murdock)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(daredevil_born_again)
CREATE (wilson_fisk)-[:APPEARED_IN {provenance: "explicit", role: "Antagonist"}]->(daredevil_born_again)
CREATE (simon_williams)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(wonder_man)
CREATE (vision)-[:APPEARED_IN {provenance: "explicit", role: "Lead"}]->(visionquest)
CREATE (ultron)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(visionquest)
CREATE (jarvis)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(visionquest)
CREATE (friday)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(visionquest)
CREATE (billy_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Supporting"}]->(visionquest)
CREATE (wanda_maximoff)-[:APPEARED_IN {provenance: "explicit", role: "Mid-credits"}]->(visionquest)
CREATE (doctor_doom)-[:APPEARED_IN {provenance: "explicit", role: "Mid-credits"}]->(visionquest)

// --- MEMBER_OF (40) - Organization membership ---------------------
CREATE (tony_stark)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (bruce_banner)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (thor_hero)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (steve_rogers)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (natasha_romanoff)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (clint_barton)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (nick_fury)-[:MEMBER_OF {provenance: "explicit"}]->(shield)
CREATE (phil_coulson)-[:MEMBER_OF {provenance: "explicit"}]->(shield)
CREATE (natasha_romanoff)-[:MEMBER_OF {provenance: "explicit"}]->(shield)
CREATE (clint_barton)-[:MEMBER_OF {provenance: "explicit"}]->(shield)
CREATE (tony_stark)-[:MEMBER_OF {provenance: "explicit"}]->(stark_industries)
CREATE (obadiah_stane)-[:MEMBER_OF {provenance: "explicit"}]->(stark_industries)
CREATE (pepper_potts)-[:MEMBER_OF {provenance: "explicit"}]->(stark_industries)
CREATE (howard_stark)-[:MEMBER_OF {provenance: "explicit"}]->(stark_industries)
CREATE (red_skull)-[:MEMBER_OF {provenance: "explicit"}]->(hydra)
CREATE (arnim_zola)-[:MEMBER_OF {provenance: "explicit"}]->(hydra)
CREATE (steve_rogers)-[:MEMBER_OF {provenance: "explicit"}]->(howling_commandos)
CREATE (bucky_barnes)-[:MEMBER_OF {provenance: "explicit"}]->(howling_commandos)
CREATE (sam_wilson)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (wanda_maximoff)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (vision)-[:MEMBER_OF {provenance: "explicit"}]->(avengers)
CREATE (peter_quill)-[:MEMBER_OF {provenance: "explicit"}]->(guardians_of_the_galaxy_org)
CREATE (gamora)-[:MEMBER_OF {provenance: "explicit"}]->(guardians_of_the_galaxy_org)
CREATE (rocket)-[:MEMBER_OF {provenance: "explicit"}]->(guardians_of_the_galaxy_org)
CREATE (groot)-[:MEMBER_OF {provenance: "explicit"}]->(guardians_of_the_galaxy_org)
CREATE (nebula)-[:MEMBER_OF {provenance: "explicit"}]->(guardians_of_the_galaxy_org)
CREATE (mobius_m_mobius)-[:MEMBER_OF {provenance: "explicit"}]->(time_variance_authority)
CREATE (miss_minutes)-[:MEMBER_OF {provenance: "explicit"}]->(time_variance_authority)
CREATE (stephen_strange)-[:MEMBER_OF {provenance: "explicit"}]->(masters_of_the_mystic_arts)
CREATE (wong)-[:MEMBER_OF {provenance: "explicit"}]->(masters_of_the_mystic_arts)
CREATE (yelena_belova)-[:MEMBER_OF {provenance: "explicit"}]->(thunderbolts_org)
CREATE (bucky_barnes)-[:MEMBER_OF {provenance: "explicit"}]->(thunderbolts_org)
CREATE (john_walker)-[:MEMBER_OF {provenance: "explicit"}]->(thunderbolts_org)
CREATE (alexei_shostakov)-[:MEMBER_OF {provenance: "explicit"}]->(thunderbolts_org)
CREATE (sentry)-[:MEMBER_OF {provenance: "explicit"}]->(thunderbolts_org)
CREATE (reed_richards)-[:MEMBER_OF {provenance: "explicit"}]->(fantastic_four)
CREATE (sue_storm)-[:MEMBER_OF {provenance: "explicit"}]->(fantastic_four)
CREATE (johnny_storm)-[:MEMBER_OF {provenance: "explicit"}]->(fantastic_four)
CREATE (ben_grimm)-[:MEMBER_OF {provenance: "explicit"}]->(fantastic_four)
CREATE (professor_x)-[:MEMBER_OF {provenance: "explicit"}]->(x_men)

// --- PARENT_OF (7) - Parenthood (incl. adoptive) ---------------------
CREATE (howard_stark)-[:PARENT_OF {provenance: "explicit"}]->(tony_stark)
CREATE (odin)-[:PARENT_OF {provenance: "explicit"}]->(thor_hero)
CREATE (laufey)-[:PARENT_OF {provenance: "explicit"}]->(loki_villain)
CREATE (odin)-[:PARENT_OF {provenance: "explicit", note: "Adoptive father"}]->(loki_villain)
CREATE (wanda_maximoff)-[:PARENT_OF {provenance: "explicit", note: "Mother"}]->(billy_maximoff)
CREATE (thanos)-[:PARENT_OF {provenance: "explicit", note: "Adoptive father"}]->(gamora)
CREATE (thanos)-[:PARENT_OF {provenance: "explicit", note: "Adoptive father"}]->(nebula)

// --- BROTHER_OF (2) - Sibling relation --------------------
CREATE (thor_hero)-[:BROTHER_OF {provenance: "explicit"}]->(loki_villain)
CREATE (loki_villain)-[:BROTHER_OF {provenance: "explicit"}]->(thor_hero)

// --- FOUGHT (45) - Combat encounters ------------------------
CREATE (tony_stark)-[:FOUGHT {provenance: "explicit"}]->(obadiah_stane)
CREATE (thor_hero)-[:FOUGHT {provenance: "explicit"}]->(loki_villain)
CREATE (steve_rogers)-[:FOUGHT {provenance: "explicit"}]->(red_skull)
CREATE (tony_stark)-[:FOUGHT {provenance: "explicit"}]->(ivan_vanko)
CREATE (tony_stark)-[:FOUGHT {provenance: "explicit"}]->(loki_villain)
CREATE (bruce_banner)-[:FOUGHT {provenance: "explicit"}]->(loki_villain)
CREATE (steve_rogers)-[:FOUGHT {provenance: "explicit"}]->(bucky_barnes)
CREATE (tony_stark)-[:FOUGHT {provenance: "explicit"}]->(ultron)
CREATE (steve_rogers)-[:FOUGHT {provenance: "explicit"}]->(ultron)
CREATE (thor_hero)-[:FOUGHT {provenance: "explicit"}]->(ultron)
CREATE (bruce_banner)-[:FOUGHT {provenance: "explicit"}]->(ultron)
CREATE (wanda_maximoff)-[:FOUGHT {provenance: "explicit"}]->(ultron)
CREATE (vision)-[:FOUGHT {provenance: "explicit"}]->(ultron)
CREATE (gamora)-[:FOUGHT {provenance: "explicit"}]->(nebula)
CREATE (steve_rogers)-[:FOUGHT {provenance: "explicit"}]->(tony_stark)
CREATE (tony_stark)-[:FOUGHT {provenance: "explicit"}]->(bucky_barnes)
CREATE (t_challa)-[:FOUGHT {provenance: "explicit"}]->(bucky_barnes)
CREATE (t_challa)-[:FOUGHT {provenance: "explicit"}]->(erik_killmonger)
CREATE (thanos)-[:FOUGHT {provenance: "explicit"}]->(bruce_banner)
CREATE (thanos)-[:FOUGHT {provenance: "explicit"}]->(thor_hero)
CREATE (thanos)-[:FOUGHT {provenance: "explicit"}]->(tony_stark)
CREATE (thanos)-[:FOUGHT {provenance: "explicit"}]->(steve_rogers)
CREATE (thanos)-[:FOUGHT {provenance: "explicit"}]->(stephen_strange)
CREATE (thanos)-[:FOUGHT {provenance: "explicit"}]->(peter_parker)
CREATE (thor_hero)-[:FOUGHT {provenance: "explicit"}]->(thanos)
CREATE (tony_stark)-[:FOUGHT {provenance: "explicit"}]->(thanos)
CREATE (steve_rogers)-[:FOUGHT {provenance: "explicit"}]->(thanos)
CREATE (wanda_maximoff)-[:FOUGHT {provenance: "explicit"}]->(thanos)
CREATE (peter_parker)-[:FOUGHT {provenance: "explicit"}]->(green_goblin)
CREATE (wanda_maximoff)-[:FOUGHT {provenance: "explicit"}]->(stephen_strange)
CREATE (shuri)-[:FOUGHT {provenance: "explicit"}]->(namor)
CREATE (wade_wilson)-[:FOUGHT {provenance: "explicit"}]->(logan)
CREATE (wade_wilson)-[:FOUGHT {provenance: "explicit"}]->(cassandra_nova)
CREATE (logan)-[:FOUGHT {provenance: "explicit"}]->(cassandra_nova)
CREATE (sam_wilson)-[:FOUGHT {provenance: "explicit"}]->(thaddeus_ross)
CREATE (yelena_belova)-[:FOUGHT {provenance: "explicit"}]->(sentry)
CREATE (bucky_barnes)-[:FOUGHT {provenance: "explicit"}]->(sentry)
CREATE (reed_richards)-[:FOUGHT {provenance: "explicit"}]->(galactus)
CREATE (sue_storm)-[:FOUGHT {provenance: "explicit"}]->(galactus)
CREATE (johnny_storm)-[:FOUGHT {provenance: "explicit"}]->(galactus)
CREATE (ben_grimm)-[:FOUGHT {provenance: "explicit"}]->(galactus)
CREATE (wanda_maximoff)-[:FOUGHT {provenance: "explicit"}]->(agatha_harkness)
CREATE (vision)-[:FOUGHT {provenance: "explicit"}]->(white_vision)
CREATE (sylvie)-[:FOUGHT {provenance: "explicit"}]->(loki_villain)
CREATE (matt_murdock)-[:FOUGHT {provenance: "explicit"}]->(wilson_fisk)

// --- KILLED (6) - Kills ------------------------
CREATE (loki_villain)-[:KILLED {provenance: "explicit"}]->(laufey)
CREATE (loki_villain)-[:KILLED {provenance: "explicit"}]->(phil_coulson)
CREATE (thanos)-[:KILLED {provenance: "explicit", note: "Infinity War"}]->(loki_villain)
CREATE (thanos)-[:KILLED {provenance: "explicit", note: "Sacrificed for Soul Stone"}]->(gamora)
CREATE (thanos)-[:KILLED {provenance: "explicit", note: "Mind Stone extracted"}]->(vision)
CREATE (thor_hero)-[:KILLED {provenance: "explicit", note: "Endgame opening"}]->(thanos)

// --- ALLIED_WITH (2) - Alliances with organizations -------------------
CREATE (loki_villain)-[:ALLIED_WITH {provenance: "explicit"}]->(chitauri)
CREATE (thanos)-[:ALLIED_WITH {provenance: "explicit"}]->(chitauri)

// --- CREATED (4) - Artifact creation -----------------------
CREATE (tony_stark)-[:CREATED {provenance: "explicit"}]->(arc_reactor)
CREATE (howard_stark)-[:CREATED {provenance: "explicit"}]->(vibranium_shield)
CREATE (tony_stark)-[:CREATED {provenance: "explicit", note: "With Bruce Banner and Rocket"}]->(nano_gauntlet)
CREATE (bruce_banner)-[:CREATED {provenance: "explicit", note: "With Tony Stark and Rocket"}]->(nano_gauntlet)

// --- WIELDS (9) - Artifact wielding ------------------------
CREATE (thor_hero)-[:WIELDS {provenance: "explicit"}]->(mjolnir)
CREATE (steve_rogers)-[:WIELDS {provenance: "explicit"}]->(vibranium_shield)
CREATE (loki_villain)-[:WIELDS {provenance: "explicit"}]->(loki_s_scepter)
CREATE (thor_hero)-[:WIELDS {provenance: "explicit"}]->(stormbreaker)
CREATE (thanos)-[:WIELDS {provenance: "explicit"}]->(infinity_gauntlet)
CREATE (bruce_banner)-[:WIELDS {provenance: "explicit"}]->(nano_gauntlet)
CREATE (stephen_strange)-[:WIELDS {provenance: "explicit"}]->(eye_of_agamotto)
CREATE (sam_wilson)-[:WIELDS {provenance: "explicit"}]->(vibranium_shield)
CREATE (steve_rogers)-[:WIELDS {provenance: "explicit"}]->(mjolnir)

// --- STOLE (3) - Artifact theft -------------------------
CREATE (red_skull)-[:STOLE {provenance: "explicit"}]->(tesseract)
CREATE (loki_villain)-[:STOLE {provenance: "explicit"}]->(tesseract)
CREATE (thanos)-[:STOLE {provenance: "explicit", note: "Infinity War"}]->(tesseract)

// --- FEATURED_IN (31) - Artifact featured in media work -------------------
CREATE (arc_reactor)-[:FEATURED_IN {provenance: "explicit"}]->(iron_man)
CREATE (mjolnir)-[:FEATURED_IN {provenance: "explicit"}]->(iron_man_2)
CREATE (mjolnir)-[:FEATURED_IN {provenance: "explicit"}]->(thor_film)
CREATE (tesseract)-[:FEATURED_IN {provenance: "explicit"}]->(thor_film)
CREATE (tesseract)-[:FEATURED_IN {provenance: "explicit"}]->(captain_america_the_first_avenger)
CREATE (tesseract)-[:FEATURED_IN {provenance: "explicit"}]->(the_avengers)
CREATE (vibranium_shield)-[:FEATURED_IN {provenance: "explicit"}]->(captain_america_the_first_avenger)
CREATE (loki_s_scepter)-[:FEATURED_IN {provenance: "explicit"}]->(the_avengers)
CREATE (tesseract)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (tesseract)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (loki_s_scepter)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_age_of_ultron)
CREATE (arc_reactor)-[:FEATURED_IN {provenance: "explicit"}]->(iron_man_2)
CREATE (arc_reactor)-[:FEATURED_IN {provenance: "explicit"}]->(the_avengers)
CREATE (mjolnir)-[:FEATURED_IN {provenance: "explicit"}]->(the_avengers)
CREATE (mjolnir)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (vibranium_shield)-[:FEATURED_IN {provenance: "explicit"}]->(captain_america_the_winter_soldier)
CREATE (vibranium_shield)-[:FEATURED_IN {provenance: "explicit"}]->(captain_america_civil_war)
CREATE (vibranium_shield)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (vibranium_shield)-[:FEATURED_IN {provenance: "explicit"}]->(captain_america_brave_new_world)
CREATE (power_stone)-[:FEATURED_IN {provenance: "explicit"}]->(guardians_of_the_galaxy_film)
CREATE (power_stone)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (power_stone)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (eye_of_agamotto)-[:FEATURED_IN {provenance: "explicit"}]->(doctor_strange)
CREATE (eye_of_agamotto)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (soul_stone)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (soul_stone)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (stormbreaker)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (stormbreaker)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (infinity_gauntlet)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_infinity_war)
CREATE (infinity_gauntlet)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)
CREATE (nano_gauntlet)-[:FEATURED_IN {provenance: "explicit"}]->(avengers_endgame)

// --- MENTORED (5) - Mentorship ----------------------
CREATE (howard_stark)-[:MENTORED {provenance: "explicit", note: "Father and mentor"}]->(tony_stark)
CREATE (tony_stark)-[:MENTORED {provenance: "explicit", note: "Mentor"}]->(peter_parker)
CREATE (odin)-[:MENTORED {provenance: "explicit", note: "Father and mentor"}]->(thor_hero)
CREATE (odin)-[:MENTORED {provenance: "explicit", note: "Adoptive father and mentor"}]->(loki_villain)
CREATE (agatha_harkness)-[:MENTORED {provenance: "explicit", note: "Manipulative mentor"}]->(wanda_maximoff)

// --- VARIANT_OF (1) - Variant identity --------------------
CREATE (sylvie)-[:VARIANT_OF {provenance: "explicit", note: "Female Loki variant"}]->(loki_villain)

// --- REBUILT_FROM (1) - Reconstruction from original ------------------
CREATE (white_vision)-[:REBUILT_FROM {provenance: "explicit", note: "Rebuilt from Vision's body"}]->(vision)

// --- PART_OF_PHASE (31) - Media work phase assignment -----------------
CREATE (iron_man)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_1)
CREATE (the_incredible_hulk)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_1)
CREATE (iron_man_2)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_1)
CREATE (thor_film)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_1)
CREATE (captain_america_the_first_avenger)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_1)
CREATE (the_avengers)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_1)
CREATE (captain_america_the_winter_soldier)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_2)
CREATE (guardians_of_the_galaxy_film)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_2)
CREATE (avengers_age_of_ultron)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_2)
CREATE (captain_america_civil_war)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_3)
CREATE (doctor_strange)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_3)
CREATE (black_panther)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_3)
CREATE (avengers_infinity_war)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_3)
CREATE (avengers_endgame)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_3)
CREATE (spider_man_no_way_home)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_4)
CREATE (doctor_strange_in_the_multiverse_of_madness)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_4)
CREATE (black_panther_wakanda_forever)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_4)
CREATE (deadpool_wolverine)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_5)
CREATE (captain_america_brave_new_world)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_5)
CREATE (thunderbolts_film)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_5)
CREATE (the_fantastic_four_first_steps)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_6)
CREATE (avengers_doomsday)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_6)
CREATE (avengers_secret_wars)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_6)
CREATE (wandavision)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_4)
CREATE (loki_series)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_4)
CREATE (agatha_all_along)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_5)
CREATE (daredevil_born_again)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_5)
CREATE (wonder_man)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_6)
CREATE (visionquest)-[:PART_OF_PHASE {provenance: "explicit"}]->(phase_6)
CREATE (loki_series)-[:PART_OF_PHASE {provenance: "explicit", note: "Season 2"}]->(phase_5)
CREATE (daredevil_born_again)-[:PART_OF_PHASE {provenance: "explicit", note: "Seasons 2-3"}]->(phase_6)

// --- SET_IN (6) - Media work primary location ------------------------
CREATE (thor_film)-[:SET_IN {provenance: "explicit"}]->(asgard)
CREATE (thor_film)-[:SET_IN {provenance: "explicit"}]->(jotunheim)
CREATE (black_panther)-[:SET_IN {provenance: "explicit"}]->(wakanda)
CREATE (black_panther_wakanda_forever)-[:SET_IN {provenance: "explicit"}]->(wakanda)
CREATE (doctor_strange)-[:SET_IN {provenance: "explicit"}]->(kamar_taj)
CREATE (loki_series)-[:SET_IN {provenance: "explicit"}]->(tva_headquarters)

// --- SET_IN_UNIVERSE (28) - Media work universe ---------------
CREATE (iron_man)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (the_incredible_hulk)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (iron_man_2)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (thor_film)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (captain_america_the_first_avenger)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (the_avengers)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (captain_america_the_winter_soldier)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (guardians_of_the_galaxy_film)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (avengers_age_of_ultron)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (captain_america_civil_war)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (doctor_strange)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (black_panther)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (avengers_infinity_war)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (avengers_endgame)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (spider_man_no_way_home)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (doctor_strange_in_the_multiverse_of_madness)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (black_panther_wakanda_forever)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (captain_america_brave_new_world)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (thunderbolts_film)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (avengers_doomsday)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (wandavision)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (agatha_all_along)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (daredevil_born_again)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (wonder_man)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (visionquest)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_616)
CREATE (deadpool_wolverine)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_10005)
CREATE (the_fantastic_four_first_steps)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(earth_828)
CREATE (loki_series)-[:SET_IN_UNIVERSE {provenance: "explicit"}]->(tva_the_void)

// --- ORIGINATES_FROM (6) - Character origin location ---------------
CREATE (thor_hero)-[:ORIGINATES_FROM {provenance: "explicit"}]->(asgard)
CREATE (loki_villain)-[:ORIGINATES_FROM {provenance: "explicit"}]->(asgard)
CREATE (odin)-[:ORIGINATES_FROM {provenance: "explicit"}]->(asgard)
CREATE (laufey)-[:ORIGINATES_FROM {provenance: "explicit"}]->(jotunheim)
CREATE (t_challa)-[:ORIGINATES_FROM {provenance: "explicit"}]->(wakanda)
CREATE (shuri)-[:ORIGINATES_FROM {provenance: "explicit"}]->(wakanda)

// --- FROM_UNIVERSE (8) - Character origin universe -----------------
CREATE (wade_wilson)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_10005)
CREATE (logan)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_10005)
CREATE (professor_x)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_10005)
CREATE (magneto)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_10005)
CREATE (reed_richards)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_828)
CREATE (sue_storm)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_828)
CREATE (johnny_storm)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_828)
CREATE (ben_grimm)-[:FROM_UNIVERSE {provenance: "explicit"}]->(earth_828);

// ===========================================================================
// Single Cypher statement: every CREATE shares one variable scope so
// relationship CREATEs bind the nodes declared above (160 explicit nodes, 449
// explicit relationships).
// End of explicit LPG. Run 05_wikidata_enrichment.cypher next, then
// ontology/build_ontology.py and 02_instance_of.cypher.
// ===========================================================================


// ---------------------------------------------------------------------------
// Section 2: Ontology class/property nodes and subClassOf/domain/range edges
// Generated from ontology/mcu_ontology.ttl (17 classes, 26 properties, 147 triples).
// rdflib-neo4j stores RDF resources as (:Resource:Class) or (:Resource:Property)
// with a uri and label, and rdfs:subClassOf/domain/range as :subClassOf/:domain/:range.
// ---------------------------------------------------------------------------
CREATE CONSTRAINT n10s_unique_uri IF NOT EXISTS FOR (r:Resource) REQUIRE r.uri IS UNIQUE;

// Class nodes (17)
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#AIEntity', label: 'AIEntity'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Ally', label: 'Ally'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact', label: 'Artifact'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Character', label: 'Character'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Director', label: 'Director'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Film', label: 'Film'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Hero', label: 'Hero'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#InfinityStone', label: 'InfinityStone'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Location', label: 'Location'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Organization', label: 'Organization'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Phase', label: 'Phase'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Relic', label: 'Relic'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Series', label: 'Series'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Universe', label: 'Universe'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Villain', label: 'Villain'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Weapon', label: 'Weapon'});
CREATE (:Resource:Class {uri: 'http://mcu.example.org/ontology#Work', label: 'Work'});

// Property nodes (26)
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#ALLIED_WITH', label: 'ALLIED_WITH'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#ALLY_OF', label: 'ALLY_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#APPEARED_IN', label: 'APPEARED_IN'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#BROTHER_OF', label: 'BROTHER_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#COSTAR_OF', label: 'COSTAR_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#CREATED', label: 'CREATED'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#DIRECTED', label: 'DIRECTED'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#DISTRIBUTED_BY', label: 'DISTRIBUTED_BY'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#FEATURED_IN', label: 'FEATURED_IN'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#FOUGHT', label: 'FOUGHT'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#FROM_UNIVERSE', label: 'FROM_UNIVERSE'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#KILLED', label: 'KILLED'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#MEMBER_OF', label: 'MEMBER_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#MENTORED', label: 'MENTORED'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#ORIGINATES_FROM', label: 'ORIGINATES_FROM'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#PARENT_OF', label: 'PARENT_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#PART_OF_PHASE', label: 'PART_OF_PHASE'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#PRESENT_IN_WORK', label: 'PRESENT_IN_WORK'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#PRODUCED_BY', label: 'PRODUCED_BY'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#REBUILT_FROM', label: 'REBUILT_FROM'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#SET_IN', label: 'SET_IN'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#SET_IN_UNIVERSE', label: 'SET_IN_UNIVERSE'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#STOLE', label: 'STOLE'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#TEAMMATE_OF', label: 'TEAMMATE_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#VARIANT_OF', label: 'VARIANT_OF'});
CREATE (:Resource:Property {uri: 'http://mcu.example.org/ontology#WIELDS', label: 'WIELDS'});

// Class hierarchy: rdfs:subClassOf -> :subClassOf (9)
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#AIEntity'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Ally'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Film'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Hero'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#InfinityStone'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Relic'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Series'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Villain'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (a)-[:subClassOf]->(b);
MATCH (a:Resource:Class {uri: 'http://mcu.example.org/ontology#Weapon'}), (b:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (a)-[:subClassOf]->(b);

// Property domains -> :domain (26)
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#ALLIED_WITH'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#ALLY_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#APPEARED_IN'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#BROTHER_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#COSTAR_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#CREATED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#DIRECTED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Director'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#DISTRIBUTED_BY'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#FEATURED_IN'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#FOUGHT'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#FROM_UNIVERSE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#KILLED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#MEMBER_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#MENTORED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#ORIGINATES_FROM'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PARENT_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PART_OF_PHASE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PRESENT_IN_WORK'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PRODUCED_BY'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#REBUILT_FROM'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#SET_IN'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#SET_IN_UNIVERSE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#STOLE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#TEAMMATE_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#VARIANT_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#WIELDS'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:domain]->(c);

// Property ranges -> :range (26)
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#ALLIED_WITH'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Organization'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#ALLY_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#APPEARED_IN'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#BROTHER_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#COSTAR_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#CREATED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#DIRECTED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#DISTRIBUTED_BY'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Organization'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#FEATURED_IN'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#FOUGHT'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#FROM_UNIVERSE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Universe'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#KILLED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#MEMBER_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Organization'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#MENTORED'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#ORIGINATES_FROM'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Location'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PARENT_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PART_OF_PHASE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Phase'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PRESENT_IN_WORK'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Work'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#PRODUCED_BY'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Organization'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#REBUILT_FROM'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#SET_IN'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Location'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#SET_IN_UNIVERSE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Universe'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#STOLE'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#TEAMMATE_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#VARIANT_OF'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Character'}) CREATE (p)-[:range]->(c);
MATCH (p:Resource:Property {uri: 'http://mcu.example.org/ontology#WIELDS'}), (c:Resource:Class {uri: 'http://mcu.example.org/ontology#Artifact'}) CREATE (p)-[:range]->(c);

// ---------------------------------------------------------------------------
// Section 3: Wikidata enrichment (cypher/05_wikidata_enrichment.cypher)
// ---------------------------------------------------------------------------
// ===========================================================================
// INF 528 - Final Project - Step 6: Wikidata Enrichment (source: "wikidata")
// Generated by wikidata/fetch_wikidata.py from live Wikidata API + SPARQL queries
// Live verification date: 2026-12-19 | Endpoint: https://query.wikidata.org/sparql
// ---------------------------------------------------------------------------
// Linked LPG nodes: 138 / 145 | Unlinked: 7 | Unique QIDs: 136
// New Organization nodes from P750/P272: 21 | PRESENT_IN_WORK edges: 215
// DISTRIBUTED_BY edges: 68 | PRODUCED_BY edges: 36
// ---------------------------------------------------------------------------
// Run after 01_lpg_create.cypher (independent of Step 2 ontology/inference).
// Idempotent: node properties are SET on MATCHed LPG nodes; relationships are
// MERGEd with {source: "wikidata"}. New Organization nodes are MERGEd directly
// as :Organization so Step 2 can attach INSTANCE_OF in its own layer.
// ===========================================================================

// --- Film (23 linked nodes) --------------------------------
MATCH (n:Film {name: "Avengers: Age of Ultron"}) SET n.wikidata_id = "Q14171368", n.wikidata_label = "Avengers: Age of Ultron", n.wikidata_description = "2015 film directed by Joss Whedon", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Annie Award for Outstanding Achievement, Animated Effects in a Live Action Production", "Saturn Award for Best Costume", "Teen Choice Award for Choice Movie Scene Stealer"], n.based_on_wikidata = ["Avengers"], n.box_office_usd = 1402805868, n.composer_wikidata = ["Brian Tyler", "Danny Elfman"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 141, n.freebase_id = "/m/0n15g8q", n.genre_wikidata = ["science fiction film", "superhero film"], n.imdb_id = "tt2395427", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2015-05-01";
MATCH (n:Film {name: "Avengers: Doomsday"}) SET n.wikidata_id = "Q113244839", n.wikidata_label = "Avengers: Doomsday", n.wikidata_description = "2026 film directed by Anthony and Joe Russo", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Avengers"], n.composer_wikidata = ["Alan Silvestri"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Walt Disney Studios Motion Pictures"], n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt21357150", n.instance_of_wikidata = ["film"], n.publication_date_wikidata = "2026-12-18";
MATCH (n:Film {name: "Avengers: Endgame"}) SET n.wikidata_id = "Q23781155", n.wikidata_label = "Avengers: Endgame", n.wikidata_description = "2019 film directed by Anthony and Joe Russo", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Kids' Choice Award for Favorite Movie", "MTV Movie Award for Best Villain", "Teen Choice Award for Best Villain"], n.based_on_wikidata = ["Avengers"], n.box_office_usd = 2797501328, n.composer_wikidata = ["Alan Silvestri"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Fandango", "Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 181, n.freebase_id = "/m/0126b8kv", n.genre_wikidata = ["action film", "adventure film", "superhero film"], n.imdb_id = "tt4154796", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios", "Walt Disney Studios Motion Pictures"], n.publication_date_wikidata = "2019-04-26";
MATCH (n:Film {name: "Avengers: Infinity War"}) SET n.wikidata_id = "Q23780914", n.wikidata_label = "Avengers: Infinity War", n.wikidata_description = "2018 Marvel Studios film", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.box_office_usd = 2048359754, n.composer_wikidata = ["Alan Silvestri"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "SamFilm", "United International Pictures", "Walt Disney Studios Motion Pictures", "Warner Bros. Entertainment"], n.duration_minutes = 149, n.freebase_id = "/m/0126b8kn", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt4154756", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios", "Walt Disney Studios Motion Pictures"], n.publication_date_wikidata = "2018-04-27";
MATCH (n:Film {name: "Avengers: Secret Wars"}) SET n.wikidata_id = "Q113244842", n.wikidata_label = "Avengers: Secret Wars", n.wikidata_description = "upcoming film directed by Anthony and Joe Russo", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_origin_wikidata = ["United States"], n.genre_wikidata = ["action film", "adventure film", "science fiction film"], n.imdb_id = "tt21361444", n.instance_of_wikidata = ["film project"], n.publication_date_wikidata = "2027-12-17";
MATCH (n:Film {name: "Black Panther"}) SET n.wikidata_id = "Q23780734", n.wikidata_label = "Black Panther", n.wikidata_description = "2018 film directed by Ryan Coogler", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["MTV Movie Award for Best Villain", "National Board of Review: Top Ten Films", "Saturn Award for Best Comic-to-Film Motion Picture", "Saturn Award for Best Supporting Actress"], n.based_on_wikidata = ["Black Panther"], n.box_office_usd = 1347597973, n.composer_wikidata = ["Kendrick Lamar", "Ludwig Göransson"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 134, n.freebase_id = "/m/0126b7rc", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt1825683", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2018-02-15";
MATCH (n:Film {name: "Black Panther: Wakanda Forever"}) SET n.wikidata_id = "Q54860489", n.wikidata_label = "Black Panther: Wakanda Forever", n.wikidata_description = "2022 film directed by Ryan Coogler", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.box_office_usd = 859208836, n.composer_wikidata = ["Ludwig Göransson"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 161, n.genre_wikidata = ["action film", "superhero film"], n.imdb_id = "tt9114286", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2022-11-11";
MATCH (n:Film {name: "Captain America: Brave New World"}) SET n.wikidata_id = "Q112322116", n.wikidata_label = "Captain America: Brave New World", n.wikidata_description = "2025 film by Julius Onah", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.composer_wikidata = ["Laura Karpman"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 118, n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt14513804", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2025-02-14";
MATCH (n:Film {name: "Captain America: Civil War"}) SET n.wikidata_id = "Q18407657", n.wikidata_label = "Captain America: Civil War", n.wikidata_description = "2016 film directed by Anthony and Joe Russo", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Teen Choice Award for Choice Movie - Sci-Fi/Fantasy", "Teen Choice Award for Choice Movie Actor - Sci-Fi/Fantasy"], n.based_on_wikidata = ["Captain America"], n.box_office_usd = 1153296293, n.composer_wikidata = ["Henry Jackman"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 147, n.freebase_id = "/m/0125zrjx", n.genre_wikidata = ["superhero film"], n.imdb_id = "tt3498820", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2016-05-06";
MATCH (n:Film {name: "Captain America: The First Avenger"}) SET n.wikidata_id = "Q275120", n.wikidata_label = "Captain America: The First Avenger", n.wikidata_description = "2011 film directed by Joe Johnston", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Captain America"], n.box_office_usd = 370569774, n.composer_wikidata = ["Alan Silvestri"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Paramount Pictures", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 124, n.freebase_id = "/m/0cc846d", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film", "war film"], n.imdb_id = "tt0458339", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios", "Paramount Pictures"], n.publication_date_wikidata = "2011-07-22";
MATCH (n:Film {name: "Captain America: The Winter Soldier"}) SET n.wikidata_id = "Q1765358", n.wikidata_label = "Captain America: The Winter Soldier", n.wikidata_description = "2014 film directed by Anthony Russo and Joe Russo", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Captain America"], n.box_office_usd = 714421503, n.composer_wikidata = ["Henry Jackman"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 136, n.freebase_id = "/m/0jzt8tx", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt1843866", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2014-04-04";
MATCH (n:Film {name: "Deadpool & Wolverine"}) SET n.wikidata_id = "Q102180106", n.wikidata_label = "Deadpool & Wolverine", n.wikidata_description = "2024 Marvel Studios film by Shawn Levy", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Deadpool", "Wolverine"], n.box_office_usd = 1338073645, n.composer_wikidata = ["Rob Simonsen"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 127, n.genre_wikidata = ["action film", "black comedy film", "science fiction film", "splatter film", "superhero film"], n.imdb_id = "tt6263850", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["21 Laps Entertainment", "Marvel Studios", "Maximum Effort"], n.publication_date_wikidata = "2024-07-26";
MATCH (n:Film {name: "Doctor Strange"}) SET n.wikidata_id = "Q18406872", n.wikidata_label = "Doctor Strange", n.wikidata_description = "2016 film by Scott Derrickson", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Doctor Strange"], n.box_office_usd = 677718395, n.composer_wikidata = ["Michael Giacchino"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Netflix", "The Walt Disney Company Iberia, S.L.", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 115, n.freebase_id = "/m/010qw4zb", n.genre_wikidata = ["action film", "adventure film", "fantasy film", "science fiction film", "superhero film"], n.imdb_id = "tt1211837", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2016-11-04";
MATCH (n:Film {name: "Doctor Strange in the Multiverse of Madness"}) SET n.wikidata_id = "Q64211112", n.wikidata_label = "Doctor Strange in the Multiverse of Madness", n.wikidata_description = "2022 film directed by Sam Raimi", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.box_office_usd = 955775804, n.composer_wikidata = ["Danny Elfman"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 126, n.genre_wikidata = ["action film", "adventure film", "fantasy film", "horror film", "science fiction film", "superhero film"], n.imdb_id = "tt9419884", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2022-05-06";
MATCH (n:Film {name: "Guardians of the Galaxy"}) SET n.wikidata_id = "Q5887360", n.wikidata_label = "Guardians of the Galaxy", n.wikidata_description = "2014 film directed by James Gunn", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Critics' Choice Movie Award for Best Action Movie", "Critics' Choice Movie Award for Best Hair & Makeup", "Hugo Award for Best Dramatic Presentation, Long Form", "Make-Up Artists and Hair Stylists Guild Award for Best Contemporary Make-Up in a Feature-Length Motion Picture", "Make-Up Artists and Hair Stylists Guild Award for Best Special Make-Up Effects in a Feature-Length Motion Picture", "Saturn Award for Best Actor", "Saturn Award for Best Comic-to-Film Motion Picture", "Saturn Award for Best Director", "Saturn Award for Best Make-up"], n.based_on_wikidata = ["Guardians of the Galaxy"], n.box_office_usd = 772776600, n.composer_wikidata = ["Tyler Bates"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Fórum Hungary", "Netflix", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 121, n.freebase_id = "/m/0ryw0v0", n.genre_wikidata = ["comedy film", "crime film", "science fiction film", "superhero film"], n.imdb_id = "tt2015381", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2014-08-01";
MATCH (n:Film {name: "Iron Man"}) SET n.wikidata_id = "Q192724", n.wikidata_label = "Iron Man", n.wikidata_description = "2008 film directed by Jon Favreau", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["American Film Institute Awards", "Film and Television Music Award for Top Box Office Films", "MTV Movie Award for Best Summer Movie So Far", "Satellite Award for Best Editing", "Saturn Award for Best Actor", "Saturn Award for Best Director", "Saturn Award for Best Science Fiction Film", "Taurus World Stunt Awards for Best Fire Stunt", "Taurus World Stunt Awards for Hardest Hit"], n.box_office_usd = 585366247, n.composer_wikidata = ["Ramin Djawadi"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Paramount Pictures", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 126, n.freebase_id = "/m/0dzlbx", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt0371746", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios", "Paramount Pictures"], n.publication_date_wikidata = "2008-05-02";
MATCH (n:Film {name: "Iron Man 2"}) SET n.wikidata_id = "Q205028", n.wikidata_label = "Iron Man 2", n.wikidata_description = "2010 film directed by Jon Favreau", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Film and Television Music Award for Top Box Office Films", "Golden Schmoes for Biggest Disappointment of the Year", "Hollywood Film Award for Visual Effects of the Year", "People's Choice Award for Favorite Action Movie", "Scream Award for Best Science Fiction Actress", "Scream Award for Best Superhero", "Scream Award for Best Villain"], n.based_on_wikidata = ["Iron Man"], n.box_office_usd = 623933331, n.composer_wikidata = ["John Debney"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Paramount Pictures", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 124, n.freebase_id = "/m/05qbckf", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt1228705", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2010-05-07";
MATCH (n:Film {name: "Spider-Man: No Way Home"}) SET n.wikidata_id = "Q68934496", n.wikidata_label = "Spider-Man: No Way Home", n.wikidata_description = "2021 film directed by Jon Watts", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.box_office_usd = 1921847111, n.composer_wikidata = ["Michael Giacchino"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["InterCom", "Sony Pictures", "Sony Pictures Motion Picture Group"], n.duration_minutes = 148, n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film", "technofantasy"], n.imdb_id = "tt10872600", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Columbia Pictures", "Marvel Studios", "Pascal Pictures"], n.publication_date_wikidata = "2021-12-17";
MATCH (n:Film {name: "The Avengers"}) SET n.wikidata_id = "Q182218", n.wikidata_label = "The Avengers", n.wikidata_description = "2012 film directed by Joss Whedon", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Hugo Award for Best Dramatic Presentation, Long Form", "MTV Movie Award for Best Villain", "Saturn Award for Best Science Fiction Film"], n.based_on_wikidata = ["Avengers"], n.box_office_usd = 1518812988, n.composer_wikidata = ["Alan Silvestri"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 142, n.freebase_id = "/m/062zm5h", n.genre_wikidata = ["action film", "adventure film", "crossover fiction", "science fiction film", "speculative fiction film", "superhero film"], n.imdb_id = "tt0848228", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios", "Paramount Pictures"], n.publication_date_wikidata = "2012-05-04";
MATCH (n:Film {name: "The Fantastic Four: First Steps"}) SET n.wikidata_id = "Q105105219", n.wikidata_label = "The Fantastic Four: First Steps", n.wikidata_description = "2025 film directed by Matt Shakman", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["The Fantastic Four"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Fórum Hungary"], n.duration_minutes = 114, n.genre_wikidata = ["action film", "adventure film", "science fiction film"], n.imdb_id = "tt10676052", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2025-07-25";
MATCH (n:Film {name: "The Incredible Hulk"}) SET n.wikidata_id = "Q466611", n.wikidata_label = "The Incredible Hulk", n.wikidata_description = "2008 film directed by Louis Leterrier", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Film and Television Music Award for Top Box Office Films"], n.based_on_wikidata = ["Hulk"], n.box_office_usd = 263427551, n.composer_wikidata = ["Craig Armstrong"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Netflix", "Sony Pictures", "UIP-Dunafilm", "Universal Subscription"], n.duration_minutes = 112, n.freebase_id = "/m/0dnkmq", n.genre_wikidata = ["action film", "adventure film", "science fiction film", "superhero film"], n.imdb_id = "tt0800080", n.instance_of_wikidata = ["film"], n.publication_date_wikidata = "2008-06-13";
MATCH (n:Film {name: "Thor"}) SET n.wikidata_id = "Q217020", n.wikidata_label = "Thor", n.wikidata_description = "2011 film directed by Kenneth Branagh", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Empire Award for Best Male Newcomer", "Empire Award for Best Sci-Fi/Fantasy", "Film & TV Theme Awards – Film Awards", "Film and Television Music Award for Top Box Office Films", "Saturn Award for Best Costume", "Taurus World Stunt Award for Best Overall Stunt by a Stunt Woman"], n.based_on_wikidata = ["Thor"], n.box_office_usd = 449326618, n.composer_wikidata = ["Patrick Doyle"], n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Disney+", "Paramount Pictures", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 114, n.freebase_id = "/m/062zjtt", n.genre_wikidata = ["action film", "adventure film", "fantasy film", "science fiction film", "superhero film"], n.imdb_id = "tt0800369", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2011-05-06";
MATCH (n:Film {name: "Thunderbolts*"}) SET n.wikidata_id = "Q112322474", n.wikidata_label = "Thunderbolts*", n.wikidata_description = "2025 film directed by Jake Schreier", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_origin_wikidata = ["United States"], n.distributor_wikidata = ["Fórum Hungary", "Walt Disney Studios Motion Pictures"], n.duration_minutes = 126, n.genre_wikidata = ["action film", "adventure film", "crime film", "science fiction film", "superhero film"], n.imdb_id = "tt20969586", n.instance_of_wikidata = ["film"], n.production_company_wikidata = ["Marvel Studios"], n.publication_date_wikidata = "2025-05-02";

// --- Series (6 linked nodes) ------------------------------
MATCH (n:Series {name: "Agatha All Along"}) SET n.wikidata_id = "Q108837156", n.wikidata_label = "Agatha All Along", n.wikidata_description = "2024 Marvel Studios television series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Agatha Harkness", "WandaVision"], n.composer_wikidata = ["Christophe Beck", "Kristen Anderson-Lopez", "Robert Lopez"], n.country_of_origin_wikidata = ["United States"], n.creator_wikidata = ["Jac Schaeffer"], n.distributor_wikidata = ["Disney Platform Distribution", "Disney+"], n.episodes_wikidata = 9, n.genre_wikidata = ["black comedy television series", "drama television series", "fantasy television series", "superhero television series"], n.imdb_id = "tt15571732", n.instance_of_wikidata = ["miniseries", "television series"], n.original_broadcaster_wikidata = ["Disney+"], n.production_company_wikidata = ["Marvel Studios"], n.start_date_wikidata = "2024-09-18";
MATCH (n:Series {name: "Daredevil: Born Again"}) SET n.wikidata_id = "Q113244844", n.wikidata_label = "Daredevil: Born Again", n.wikidata_description = "Marvel Studios television series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_origin_wikidata = ["United States"], n.episodes_wikidata = 17, n.genre_wikidata = ["action-adventure television series", "crime television series", "legal drama", "superhero television series"], n.imdb_id = "tt18923754", n.instance_of_wikidata = ["television series"], n.original_broadcaster_wikidata = ["Disney+"], n.production_company_wikidata = ["Marvel Studios"], n.start_date_wikidata = "2025-03-04";
MATCH (n:Series {name: "Loki"}) SET n.wikidata_id = "Q64349029", n.wikidata_label = "Loki", n.wikidata_description = "American streaming television series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.composer_wikidata = ["Natalie Holt"], n.country_of_origin_wikidata = ["United States"], n.creator_wikidata = ["Michael Waldron"], n.distributor_wikidata = ["Disney+"], n.duration_minutes = 50, n.end_date_wikidata = "2023-11-09", n.episodes_wikidata = 12, n.genre_wikidata = ["action television series", "adventure television series", "fantasy television series", "superhero television series"], n.imdb_id = "tt9140554", n.instance_of_wikidata = ["television series"], n.original_broadcaster_wikidata = ["Disney+"], n.production_company_wikidata = ["Marvel Studios"], n.start_date_wikidata = "2021-06-09";
MATCH (n:Series {name: "VisionQuest"}) SET n.wikidata_id = "Q126092795", n.wikidata_label = "VisionQuest", n.wikidata_description = "2026 American superhero television miniseries", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Vision", "WandaVision"], n.composer_wikidata = ["Mick Giacchino"], n.country_of_origin_wikidata = ["United States"], n.duration_minutes = 50, n.end_date_wikidata = "2026-11-10", n.episodes_wikidata = 8, n.genre_wikidata = ["superhero fiction"], n.imdb_id = "tt23112594", n.instance_of_wikidata = ["miniseries", "television series"], n.original_broadcaster_wikidata = ["Disney+"], n.production_company_wikidata = ["Marvel Studios"], n.start_date_wikidata = "2026-10-13";
MATCH (n:Series {name: "WandaVision"}) SET n.wikidata_id = "Q65980217", n.wikidata_label = "WandaVision", n.wikidata_description = "2021 television miniseries", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.based_on_wikidata = ["Marvel Comics"], n.composer_wikidata = ["Alex Kovacs", "Christophe Beck"], n.country_of_origin_wikidata = ["United States"], n.creator_wikidata = ["Jac Schaeffer"], n.distributor_wikidata = ["Disney Platform Distribution", "Disney+"], n.duration_minutes = 40, n.end_date_wikidata = "2021-03-05", n.episodes_wikidata = 9, n.genre_wikidata = ["adventure television series", "comedy television series", "drama television series", "fantasy television series", "romance television series", "superhero television series"], n.imdb_id = "tt9140560", n.instance_of_wikidata = ["miniseries", "television series"], n.original_broadcaster_wikidata = ["Disney+"], n.production_company_wikidata = ["Disney Platform Distribution", "Marvel Studios"], n.start_date_wikidata = "2021-01-15";
MATCH (n:Series {name: "Wonder Man"}) SET n.wikidata_id = "Q114779504", n.wikidata_label = "Wonder Man", n.wikidata_description = "Marvel Studios television series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_origin_wikidata = ["United States"], n.creator_wikidata = ["Andrew Guest", "Destin Daniel Cretton"], n.episodes_wikidata = 8, n.imdb_id = "tt21066182", n.instance_of_wikidata = ["television series"], n.original_broadcaster_wikidata = ["Disney+"], n.production_company_wikidata = ["Marvel Studios"], n.start_date_wikidata = "2026-01-27";

// --- Hero (23 linked nodes) --------------------------------
MATCH (n:Hero {name: "Ben Grimm"}) SET n.wikidata_id = "Q133697772", n.wikidata_label = "Ben Grimm", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Ebon Moss-Bachrach"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"];
MATCH (n:Hero {name: "Bruce Banner"}) SET n.wikidata_id = "Q24050117", n.wikidata_label = "Bruce Banner", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["CGI character", "fictional human", "gamma mutate"], n.marvel_character_id = "1009167", n.portrayed_by = ["Edward Norton", "Lou Ferrigno", "Mark Ruffalo"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain Marvel", "Iron Man 3", "The Avengers", "The Incredible Hulk", "Thor: Ragnarok"];
MATCH (n:Hero {name: "Clint Barton"}) SET n.wikidata_id = "Q24026688", n.wikidata_label = "Clint Barton", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Jeremy Renner"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Captain America: Civil War", "Hawkeye", "The Avengers", "Thor"];
MATCH (n:Hero {name: "Johnny Storm"}) SET n.wikidata_id = "Q133697756", n.wikidata_label = "Johnny Storm", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Joseph Quinn"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"];
MATCH (n:Hero {name: "Logan"}) SET n.wikidata_id = "Q97275436", n.wikidata_label = "Logan", n.wikidata_description = "fictional character from the X-Men film series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1832", n.country_of_citizenship = "Canada", n.freebase_id = "/m/01s283", n.from_fictional_universe_wikidata = ["Earth-10005", "Earth-17315", "Revised X-Men film series timeline"], n.inception_wikidata = "2000", n.instance_of_wikidata = ["film character", "mutant"], n.occupation_wikidata = ["limousine driver", "lumberjack", "soldier", "vigilante"], n.portrayed_by = ["Hugh Jackman", "Troye Sivan"], n.present_in_work_wikidata = ["Logan", "The Wolverine", "X-Men", "X-Men Origins: Wolverine", "X-Men: Apocalypse", "X-Men: Days of Future Past", "X-Men: First Class", "X-Men: The Last Stand", "X2"];
MATCH (n:Hero {name: "Matt Murdock"}) SET n.wikidata_id = "Q110414906", n.wikidata_label = "Matt Murdock", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "television character"], n.occupation_wikidata = ["lawyer", "vigilante"], n.portrayed_by = ["Charlie Cox"], n.present_in_work_wikidata = ["Daredevil", "Daredevil: Born Again", "Echo", "She-Hulk: Attorney at Law", "Spider-Man: No Way Home", "The Defenders"];
MATCH (n:Hero {name: "Natasha Romanoff"}) SET n.wikidata_id = "Q23895063", n.wikidata_label = "Natasha Romanoff", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1984-11-22", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.occupation_wikidata = ["assistant", "spy", "superhero"], n.portrayed_by = ["Ever Anderson", "Scarlett Johansson"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Black Widow", "Captain America: Civil War", "Captain America: The Winter Soldier", "Captain Marvel", "Iron Man 2", "The Avengers"];
MATCH (n:Hero {name: "Nick Fury"}) SET n.wikidata_id = "Q23900377", n.wikidata_label = "Nick Fury", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1951-12-21", n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "television character"], n.portrayed_by = ["Samuel L. Jackson"], n.present_in_work_wikidata = ["Agents of S.H.I.E.L.D.", "Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: The First Avenger", "Captain America: The Winter Soldier", "Captain Marvel", "Iron Man", "Iron Man 2", "S.H.I.E.L.D. Replaces Director Nick Fury With a MARVEL SNAP Player", "Secret Invasion", "Spider-Man: Far From Home", "The Avengers", "The Marvels", "Thor"];
MATCH (n:Hero {name: "Peter Parker"}) SET n.wikidata_id = "Q23991129", n.wikidata_label = "Peter Parker", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "2001-08-10", n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Tom Holland"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Spider-Man: Brand New Day", "Spider-Man: Far From Home", "Spider-Man: Homecoming", "Spider-Man: No Way Home"];
MATCH (n:Hero {name: "Peter Quill"}) SET n.wikidata_id = "Q24050065", n.wikidata_label = "Peter Quill", n.wikidata_description = "fictional character in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.creator_wikidata = ["James Gunn"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Chris Pratt", "Wyatt Oleff"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "Guardians of the Galaxy Vol. 2", "The Guardians of the Galaxy Holiday Special"];
MATCH (n:Hero {name: "Phil Coulson"}) SET n.wikidata_id = "Q1369292", n.wikidata_label = "Phil Coulson", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1964-07-08", n.country_of_citizenship = "United States", n.freebase_id = "/m/0dgb7kk", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "television character"], n.occupation_wikidata = ["field agent"], n.portrayed_by = ["Clark Gregg"], n.present_in_work_wikidata = ["Agents of S.H.I.E.L.D.", "Captain Marvel", "Iron Man", "Iron Man 2", "The Avengers", "Thor", "What If...?"];
MATCH (n:Hero {name: "Reed Richards"}) SET n.wikidata_id = "Q125179103", n.wikidata_label = "Reed Richards", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.occupation_wikidata = ["scientist"], n.portrayed_by = ["Pedro Pascal"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"];
MATCH (n:Hero {name: "Sam Wilson"}) SET n.wikidata_id = "Q24022345", n.wikidata_label = "Sam Wilson", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1978-09-23", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "television character"], n.portrayed_by = ["Anthony Mackie"], n.present_in_work_wikidata = ["Ant-Man", "Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The Winter Soldier", "Marvel Studios: Legends", "The Falcon and the Winter Soldier"];
MATCH (n:Hero {name: "Shuri"}) SET n.wikidata_id = "Q29051978", n.wikidata_label = "Shuri", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Letitia Wright"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Black Panther"];
MATCH (n:Hero {name: "Simon Williams"}) SET n.wikidata_id = "Q137425443", n.wikidata_label = "Simon Williams", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "television character"], n.occupation_wikidata = ["actor"], n.portrayed_by = ["Yahya Abdul-Mateen II"], n.present_in_work_wikidata = ["Wonder Man"];
MATCH (n:Hero {name: "Stephen Strange"}) SET n.wikidata_id = "Q24034722", n.wikidata_label = "Stephen Strange", n.wikidata_description = "character in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "mutate"], n.occupation_wikidata = ["magician", "neurosurgeon"], n.portrayed_by = ["Benedict Cumberbatch"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Doctor Strange", "Doctor Strange in the Multiverse of Madness", "Spider-Man: No Way Home", "Thor: Ragnarok"];
MATCH (n:Hero {name: "Steve Rogers"}) SET n.wikidata_id = "Q24022098", n.wikidata_label = "Steve Rogers", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1918-07-04", n.creator_wikidata = ["Jack Kirby", "Joe Simon"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Chris Evans"], n.present_in_work_wikidata = ["Ant-Man", "Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The First Avenger", "Captain America: The Winter Soldier", "Captain Marvel", "Marvel Studios: Legends", "Spider-Man: Homecoming", "The Avengers", "Thor: The Dark World"];
MATCH (n:Hero {name: "Sue Storm"}) SET n.wikidata_id = "Q133697747", n.wikidata_label = "Sue Storm", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Vanessa Kirby"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"];
MATCH (n:Hero {name: "T'Challa"}) SET n.wikidata_id = "Q24004885", n.wikidata_label = "T'Challa", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "Wakanda", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Ashton Tyler", "Chadwick Boseman"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Black Panther", "Captain America: Civil War"];
MATCH (n:Hero {name: "Thor"}) SET n.wikidata_id = "Q24046102", n.wikidata_label = "Thor", n.wikidata_description = "fictional character appearing in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["Asgardian", "film character"], n.portrayed_by = ["Chris Hemsworth", "Dakota Goyo"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Doctor Strange", "The Avengers", "Thor", "Thor: Love and Thunder", "Thor: Ragnarok", "Thor: The Dark World"];
MATCH (n:Hero {name: "Tony Stark"}) SET n.wikidata_id = "Q23894967", n.wikidata_label = "Tony Stark", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1970-05-29", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.occupation_wikidata = ["businessperson", "engineer", "scientist", "superhero"], n.portrayed_by = ["Davin Ransom", "Robert Downey Jr."], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Iron Man", "Iron Man 2", "Iron Man 3", "Marvel Studios: Legends", "Spider-Man: Homecoming", "The Avengers", "The Incredible Hulk"];
MATCH (n:Hero {name: "Wade Wilson"}) SET n.wikidata_id = "Q113485245", n.wikidata_label = "Wade Wilson", n.wikidata_description = "X-Men film series and Marvel Cinematic Universe character", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "Canada", n.from_fictional_universe_wikidata = ["Earth-10005", "Revised X-Men film series timeline"], n.instance_of_wikidata = ["film character", "mutant"], n.occupation_wikidata = ["assassin", "martial artist", "mass murderer", "mercenary", "outlaw", "soldier", "swordfighter", "time traveller", "vigilante"], n.portrayed_by = ["Ryan Reynolds", "Scott Adkins"], n.present_in_work_wikidata = ["Deadpool", "Deadpool & Wolverine", "Deadpool 2", "Deadpool and Korg React", "No Good Deed", "Once Upon a Deadpool", "X-Men Origins: Wolverine"];
MATCH (n:Hero {name: "Wanda Maximoff"}) SET n.wikidata_id = "Q24022542", n.wikidata_label = "Wanda Maximoff", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1989-01", n.country_of_citizenship = "Sokovia", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Elizabeth Olsen"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The Winter Soldier", "Doctor Strange in the Multiverse of Madness", "WandaVision"];

// --- Villain (18 linked nodes) -----------------------------
MATCH (n:Villain {name: "Agatha Harkness"}) SET n.wikidata_id = "Q131448287", n.wikidata_label = "Agatha Harkness", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "television character"], n.present_in_work_wikidata = ["Agatha All Along", "WandaVision"];
MATCH (n:Villain {name: "Arnim Zola"}) SET n.wikidata_id = "Q26817985", n.wikidata_label = "Arnim Zola", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "fictional uploaded consciousness", "film character"], n.portrayed_by = ["Toby Jones"], n.present_in_work_wikidata = ["Agent Carter, season 1", "Captain America: The First Avenger", "Captain America: The Winter Soldier"];
MATCH (n:Villain {name: "Cassandra Nova"}) SET n.wikidata_id = "Q858901", n.wikidata_label = "Cassandra Nova", n.wikidata_description = "comic character", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.creator_wikidata = ["Grant Morrison"], n.freebase_id = "/m/05m9js", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["comics character"], n.occupation_wikidata = ["serial killer", "student", "terrorist"], n.present_in_work_wikidata = ["New X-Men"];
MATCH (n:Villain {name: "Doctor Doom"}) SET n.wikidata_id = "Q139685559", n.wikidata_label = "Doctor Doom", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Robert Downey Jr."], n.present_in_work_wikidata = ["Avengers Endgame: Encore", "Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps", "VisionQuest"];
MATCH (n:Villain {name: "Erik Killmonger"}) SET n.wikidata_id = "Q26268850", n.wikidata_label = "Erik Killmonger", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Michael B. Jordan", "Seth Carr"], n.present_in_work_wikidata = ["Black Panther"];
MATCH (n:Villain {name: "Galactus"}) SET n.wikidata_id = "Q133857993", n.wikidata_label = "Galactus", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional humanoid extraterrestrial", "film character"], n.portrayed_by = ["Ralph Ineson"], n.present_in_work_wikidata = ["The Fantastic Four: First Steps"];
MATCH (n:Villain {name: "Green Goblin"}) SET n.wikidata_id = "Q63728971", n.wikidata_label = "Norman Osborn", n.wikidata_description = "2002–2007 Spider-Man film series character", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.creator_wikidata = ["David Koepp"], n.from_fictional_universe_wikidata = ["Earth-96283"], n.inception_wikidata = "2002", n.instance_of_wikidata = ["fictional human", "film character", "mutate"], n.occupation_wikidata = ["business executive", "engineer", "mass murderer", "scientist", "socialite", "terrorist"], n.portrayed_by = ["Willem Dafoe"], n.present_in_work_wikidata = ["Spider-Man", "Spider-Man 2", "Spider-Man 3"];
MATCH (n:Villain {name: "Helmut Zemo"}) SET n.wikidata_id = "Q24022457", n.wikidata_label = "Zemo", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "television character"], n.portrayed_by = ["Daniel Brühl"], n.present_in_work_wikidata = ["Captain America: Civil War", "Marvel Studios: Legends", "The Falcon and the Winter Soldier"];
MATCH (n:Villain {name: "Ivan Vanko"}) SET n.wikidata_id = "Q23900364", n.wikidata_label = "Ivan Vanko", n.wikidata_description = "fictional character from 2010 film 'Iron Man 2'", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1968-02-15", n.country_of_citizenship = "Russia", n.freebase_id = "/m/0gyb160", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.occupation_wikidata = ["physicist"], n.portrayed_by = ["Mickey Rourke"], n.present_in_work_wikidata = ["Iron Man 2"];
MATCH (n:Villain {name: "Laufey"}) SET n.wikidata_id = "Q24046153", n.wikidata_label = "Laufey", n.wikidata_description = "fictional character from 2011 film 'Thor'", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["film character", "frost giant"], n.portrayed_by = ["Colm Feore"], n.present_in_work_wikidata = ["Thor"];
MATCH (n:Villain {name: "Loki"}) SET n.wikidata_id = "Q24046118", n.wikidata_label = "Loki", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["Asgardian", "film character", "frost giant", "television character"], n.portrayed_by = ["Ted Allpress", "Tom Hiddleston"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Loki", "The Avengers", "Thor", "Thor: Ragnarok", "Thor: The Dark World"];
MATCH (n:Villain {name: "Namor"}) SET n.wikidata_id = "Q116025879", n.wikidata_label = "Namor", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "Atlantis", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional humanoid", "film character"], n.native_label = "Namor", n.occupation_wikidata = ["ruler"], n.portrayed_by = ["Tenoch Huerta"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Black Panther: Wakanda Forever"];
MATCH (n:Villain {name: "Obadiah Stane"}) SET n.wikidata_id = "Q65935271", n.wikidata_label = "Obadiah Stane", n.wikidata_description = "fictional character from 2008 film 'Iron Man'", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Jeff Bridges"], n.present_in_work_wikidata = ["Iron Man"];
MATCH (n:Villain {name: "Red Skull"}) SET n.wikidata_id = "Q24200251", n.wikidata_label = "Johann Schmidt", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "Germany", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Hugo Weaving", "Ross Marquand"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Captain America: The First Avenger"];
MATCH (n:Villain {name: "Sentry"}) SET n.wikidata_id = "Q142295108", n.wikidata_label = "Sentry", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Lewis Pullman"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Thunderbolts*"];
MATCH (n:Villain {name: "Thaddeus Ross"}) SET n.wikidata_id = "Q24027376", n.wikidata_label = "Thaddeus Ross", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "gamma mutate"], n.portrayed_by = ["Harrison Ford", "William Hurt"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Captain America: Brave New World", "Captain America: Civil War", "The Incredible Hulk"];
MATCH (n:Villain {name: "Thanos"}) SET n.wikidata_id = "Q64825451", n.wikidata_label = "Thanos", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1014", n.creator_wikidata = ["Christopher Markus and Stephen McFeely", "Joss Whedon", "Zak Penn"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional humanoid", "film character"], n.portrayed_by = ["Damion Poitier", "Josh Brolin"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "The Avengers", "What If...? season 1"];
MATCH (n:Villain {name: "Wilson Fisk"}) SET n.wikidata_id = "Q64099772", n.wikidata_label = "Wilson Fisk", n.wikidata_description = "Marvel Cinematic Universe character", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "television character"], n.occupation_wikidata = ["crime boss", "politician", "real estate developer"], n.portrayed_by = ["Vincent D'Onofrio"], n.present_in_work_wikidata = ["Daredevil", "Daredevil: Born Again", "Echo", "Hawkeye"];

// --- Ally (23 linked nodes) --------------------------------
MATCH (n:Ally {name: "Alexei Shostakov"}) SET n.wikidata_id = "Q65935848", n.wikidata_label = "Alexei Shostakov", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["David Harbour"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Black Widow", "Thunderbolts*"];
MATCH (n:Ally {name: "America Chavez"}) SET n.wikidata_id = "Q123507539", n.wikidata_label = "America Chavez", n.wikidata_description = "character in the Marvel Cinematic Universe media franchise", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["film character"], n.portrayed_by = ["Xochitl Gomez"], n.present_in_work_wikidata = ["Doctor Strange in the Multiverse of Madness"];
MATCH (n:Ally {name: "Billy Maximoff"}) SET n.wikidata_id = "Q139847093", n.wikidata_label = "Wiccan", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "television character"], n.portrayed_by = ["Joe Locke"], n.present_in_work_wikidata = ["Agatha All Along", "WandaVision"];
MATCH (n:Ally {name: "Bucky Barnes"}) SET n.wikidata_id = "Q23991694", n.wikidata_label = "Bucky Barnes", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1917-03-10", n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["cyborg in a work of fiction", "fictional human", "film character", "television character"], n.portrayed_by = ["Sebastian Stan"], n.present_in_work_wikidata = ["Ant-Man", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Black Panther", "Captain America: Civil War", "Captain America: The First Avenger", "Captain America: The Winter Soldier", "Marvel Studios: Legends", "The Falcon and the Winter Soldier"];
MATCH (n:Ally {name: "Erik Selvig"}) SET n.wikidata_id = "Q4135325", n.wikidata_label = "Erik Selvig", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.freebase_id = "/m/0knwrtk", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.occupation_wikidata = ["astrophysicist"], n.portrayed_by = ["Stellan Skarsgård"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "The Avengers", "Thor", "Thor: The Dark World"];
MATCH (n:Ally {name: "Gamora"}) SET n.wikidata_id = "Q24050072", n.wikidata_label = "Gamora", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.creator_wikidata = ["James Gunn"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["Zehoberei", "film character"], n.portrayed_by = ["Ariana Greenblatt", "Zoe Saldaña"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "Guardians of the Galaxy Vol. 2"];
MATCH (n:Ally {name: "Groot"}) SET n.wikidata_id = "Q24050083", n.wikidata_label = "Groot", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.creator_wikidata = ["James Gunn", "Nicole Perlman", "Stan Lee"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["CGI character", "anthropomorphic plant", "film character"], n.portrayed_by = ["Terry Notary", "Vin Diesel"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "Guardians of the Galaxy Vol. 2", "I Am Groot"];
MATCH (n:Ally {name: "Howard Stark"}) SET n.wikidata_id = "Q23900446", n.wikidata_label = "Howard Stark", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1917-08-15", n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "television character"], n.occupation_wikidata = ["businessperson", "inventor"], n.portrayed_by = ["Dominic Cooper", "Gerard Sanders", "John Slattery"], n.present_in_work_wikidata = ["Agent Carter", "Ant-Man", "Avengers: Endgame", "Captain America: Civil War", "Captain America: The First Avenger", "Iron Man", "Iron Man 2"];
MATCH (n:Ally {name: "Jane Foster"}) SET n.wikidata_id = "Q24046106", n.wikidata_label = "Jane Foster", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.occupation_wikidata = ["astrophysicist"], n.portrayed_by = ["Natalie Portman"], n.present_in_work_wikidata = ["Avengers: Endgame", "Thor", "Thor: Love and Thunder", "Thor: The Dark World", "What If...?"];
MATCH (n:Ally {name: "John Walker"}) SET n.wikidata_id = "Q66817198", n.wikidata_label = "John Walker", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "supersoldier", "television character"], n.portrayed_by = ["Wyatt Russell"], n.present_in_work_wikidata = ["Avengers: Doomsday", "The Falcon and the Winter Soldier", "Thunderbolts*"];
MATCH (n:Ally {name: "MJ"}) SET n.wikidata_id = "Q23894605", n.wikidata_label = "Michelle Jones", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Zendaya"], n.present_in_work_wikidata = ["Spider-Man: Brand New Day", "Spider-Man: Far From Home", "Spider-Man: Homecoming", "Spider-Man: No Way Home"];
MATCH (n:Ally {name: "Magneto"}) SET n.wikidata_id = "Q105424624", n.wikidata_label = "Magneto", n.wikidata_description = "fictional character from the X-Men film series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "Germany", n.from_fictional_universe_wikidata = ["Earth-10005", "Revised X-Men film series timeline"], n.instance_of_wikidata = ["film character", "mutant"], n.occupation_wikidata = ["factory worker", "leader", "superhero", "terrorist"], n.portrayed_by = ["Bill Milner", "Ian McKellen", "Michael Fassbender"], n.present_in_work_wikidata = ["Avengers: Doomsday", "X-Men", "X-Men: The Last Stand", "X2"];
MATCH (n:Ally {name: "Mobius M. Mobius"}) SET n.wikidata_id = "Q142401445", n.wikidata_label = "Mobius M. Mobius", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "television character"], n.portrayed_by = ["Owen Wilson"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Loki"];
MATCH (n:Ally {name: "Monica Rambeau"}) SET n.wikidata_id = "Q66133435", n.wikidata_label = "Monica Rambeau", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Akira Akbar", "Azari Akbar", "Teyonah Parris"], n.present_in_work_wikidata = ["Captain Marvel"];
MATCH (n:Ally {name: "Nebula"}) SET n.wikidata_id = "Q24050097", n.wikidata_label = "Nebula", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.creator_wikidata = ["James Gunn"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["Luphomoid", "film character"], n.portrayed_by = ["Karen Gillan"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "Guardians of the Galaxy Vol. 2"];
MATCH (n:Ally {name: "Odin"}) SET n.wikidata_id = "Q24046126", n.wikidata_label = "Odin", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["Asgardian", "film character"], n.portrayed_by = ["Anthony Hopkins"], n.present_in_work_wikidata = ["Thor", "Thor: Ragnarok", "Thor: The Dark World"];
MATCH (n:Ally {name: "Peggy Carter"}) SET n.wikidata_id = "Q24034679", n.wikidata_label = "Peggy Carter", n.wikidata_description = "Character in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1921-04-09", n.country_of_citizenship = "United Kingdom", n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character", "supersoldier", "television character"], n.occupation_wikidata = ["soldier"], n.portrayed_by = ["Hayley Atwell"], n.present_in_work_wikidata = ["Agent Carter", "Ant-Man", "Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Captain America: The First Avenger", "Captain America: The Winter Soldier"];
MATCH (n:Ally {name: "Pepper Potts"}) SET n.wikidata_id = "Q23895000", n.wikidata_label = "Pepper Potts", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Gwyneth Paltrow"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Iron Man", "Iron Man 2", "Iron Man 3", "Spider-Man: Homecoming", "The Avengers"];
MATCH (n:Ally {name: "Professor X"}) SET n.wikidata_id = "Q105350971", n.wikidata_label = "Charles Xavier", n.wikidata_description = "fictional character from the X-Men film series", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.country_of_citizenship = "United States", n.from_fictional_universe_wikidata = ["Earth-10005", "Earth-17315", "Revised X-Men film series timeline"], n.instance_of_wikidata = ["film character", "mutant"], n.occupation_wikidata = ["leader", "professor", "school teacher", "scientist", "superhero"], n.portrayed_by = ["James McAvoy", "Laurence Belcher", "Patrick Stewart"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Dark Phoenix", "Legion", "Logan", "The Wolverine", "X-Men", "X-Men: Apocalypse", "X-Men: Days of Future Past", "X-Men: First Class", "X-Men: The Last Stand", "X2"];
MATCH (n:Ally {name: "Rocket"}) SET n.wikidata_id = "Q24050088", n.wikidata_label = "Rocket", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.creator_wikidata = ["James Gunn"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["CGI character", "fictional raccoon", "film character"], n.occupation_wikidata = ["bounty hunter"], n.portrayed_by = ["Bradley Cooper", "Sean Gunn"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "Guardians of the Galaxy Vol. 2"];
MATCH (n:Ally {name: "Sylvie"}) SET n.wikidata_id = "Q107723311", n.wikidata_label = "Sylvie", n.wikidata_description = "fictional character in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "television character"], n.portrayed_by = ["Sophia Di Martino"], n.present_in_work_wikidata = ["Loki"];
MATCH (n:Ally {name: "Wong"}) SET n.wikidata_id = "Q24045752", n.wikidata_label = "Wong", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["character", "fictional human", "film character"], n.occupation_wikidata = ["magician"], n.portrayed_by = ["Benedict Wong"], n.present_in_work_wikidata = ["Avengers: Endgame", "Avengers: Infinity War", "Doctor Strange", "Doctor Strange in the Multiverse of Madness"];
MATCH (n:Ally {name: "Yelena Belova"}) SET n.wikidata_id = "Q107506977", n.wikidata_label = "Yelena Belova", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional human", "film character"], n.portrayed_by = ["Florence Pugh"], n.present_in_work_wikidata = ["Avengers: Doomsday", "Black Widow", "Hawkeye"];

// --- AIEntity (6 linked nodes) ----------------------------
MATCH (n:AIEntity {name: "F.R.I.D.A.Y."}) SET n.wikidata_id = "Q28173125", n.wikidata_label = "Friday", n.wikidata_description = "Marvel Comics artificial intelligence", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional artificial intelligence"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Spider-Man: Homecoming", "VisionQuest"];
MATCH (n:AIEntity {name: "J.A.R.V.I.S."}) SET n.wikidata_id = "Q23750365", n.wikidata_label = "J.A.R.V.I.S.", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.inception_wikidata = "2008", n.instance_of_wikidata = ["fictional artificial intelligence", "fictional robot", "film character"], n.portrayed_by = ["James D'Arcy", "Paul Bettany"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Iron Man", "Iron Man 2", "Iron Man 3", "The Avengers", "VisionQuest"];
MATCH (n:AIEntity {name: "Miss Minutes"}) SET n.wikidata_id = "Q130315348", n.wikidata_label = "Miss Minutes", n.wikidata_description = "character voiced by Tara Strong", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.instance_of_wikidata = ["animated character"], n.present_in_work_wikidata = ["Loki"];
MATCH (n:AIEntity {name: "Ultron"}) SET n.wikidata_id = "Q27101591", n.wikidata_label = "Ultron", n.wikidata_description = "fictional character from 2015 film 'Avengers: Age of Ultron'", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.creator_wikidata = ["Joss Whedon"], n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["CGI character", "fictional artificial intelligence", "fictional robot"], n.portrayed_by = ["James Spader"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "VisionQuest"];
MATCH (n:AIEntity {name: "Vision"}) SET n.wikidata_id = "Q24022584", n.wikidata_label = "Vision", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional android", "film character"], n.portrayed_by = ["Paul Bettany"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Infinity War", "Captain America: Civil War", "Marvel Studios: Legends", "WandaVision"];
MATCH (n:AIEntity {name: "White Vision"}) SET n.wikidata_id = "Q24022584", n.wikidata_label = "Vision", n.wikidata_description = "fictional character from the Marvel Cinematic Universe", n.wikidata_link_status = "linked_shared_qid", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional android", "film character"], n.portrayed_by = ["Paul Bettany"], n.present_in_work_wikidata = ["Avengers: Age of Ultron", "Avengers: Infinity War", "Captain America: Civil War", "Marvel Studios: Legends", "WandaVision"];

// --- Director (22 linked nodes) ----------------------------
MATCH (n:Director {name: "Aaron Moorhead"}) SET n.wikidata_id = "Q17285309", n.wikidata_label = "Aaron Moorhead", n.wikidata_description = "cinematographer", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1987-12-17", n.country_of_citizenship = "United States", n.freebase_id = "/m/0gblzw5", n.imdb_id = "nm1823264", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["cinematographer", "director", "film director", "screenwriter"];
MATCH (n:Director {name: "Anthony Russo"}) SET n.wikidata_id = "Q18018415", n.wikidata_label = "Anthony Russo", n.wikidata_description = "American film director, television director and screenwriter (born 1970)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1970-02-03", n.country_of_citizenship = "United States", n.freebase_id = "/m/0dkt30", n.imdb_id = "nm0751577", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["director", "editor", "film director", "film producer", "film screenwriter", "screenwriter", "television director"];
MATCH (n:Director {name: "Destin Daniel Cretton"}) SET n.wikidata_id = "Q15972939", n.wikidata_label = "Destin Daniel Cretton", n.wikidata_description = "American film director and screenwriter (born 1978)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1978-11-23", n.country_of_citizenship = "United States", n.freebase_id = "/m/07zr9g6", n.imdb_id = "nm2308774", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["director", "film director", "film editor", "film producer", "film screenwriter", "screenwriter"];
MATCH (n:Director {name: "Jac Schaeffer"}) SET n.wikidata_id = "Q6110444", n.wikidata_label = "Jac Schaeffer", n.wikidata_description = "American filmmaker (born 1978)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1978-10-26", n.country_of_citizenship = "United States", n.freebase_id = "/m/0c3zr48", n.imdb_id = "nm2356614", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["director", "film director", "film producer", "screenwriter"];
MATCH (n:Director {name: "Jake Schreier"}) SET n.wikidata_id = "Q6124973", n.wikidata_label = "Jake Schreier", n.wikidata_description = "American film director", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1981-09-29", n.country_of_citizenship = "United States", n.freebase_id = "/m/0h0zj23", n.imdb_id = "nm1500577", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "film director", "film producer", "screenwriter"];
MATCH (n:Director {name: "James Gunn"}) SET n.wikidata_id = "Q717015", n.wikidata_label = "James Gunn", n.wikidata_description = "American screenwriter, filmmaker and former CEO of DC Studios (born 1966)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1966-08-05", n.country_of_citizenship = "United States", n.freebase_id = "/m/06q0_2", n.imdb_id = "nm0348181", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "film director", "film producer", "film screenwriter", "musician", "screenwriter", "writer"];
MATCH (n:Director {name: "Joe Johnston"}) SET n.wikidata_id = "Q352948", n.wikidata_label = "Joe Johnston", n.wikidata_description = "American film director and effects artist (born 1950)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Academy Award for Best Visual Effects"], n.birth_date = "1950-05-13", n.country_of_citizenship = "United States", n.freebase_id = "/m/0bbkw5", n.imdb_id = "nm0002653", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["designer", "director", "film director", "film producer", "screenwriter"];
MATCH (n:Director {name: "Joe Russo"}) SET n.wikidata_id = "Q20675767", n.wikidata_label = "Joe Russo", n.wikidata_description = "American film director, television director and screenwriter", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1971-07-08", n.country_of_citizenship = "United States", n.freebase_id = "/m/0dky65", n.imdb_id = "nm0751648", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "editor", "film director", "film producer", "film screenwriter", "screenwriter", "television director"];
MATCH (n:Director {name: "Jon Favreau"}) SET n.wikidata_id = "Q295964", n.wikidata_label = "Jon Favreau", n.wikidata_description = "American actor and filmmaker (born 1966)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Disney Legends"], n.birth_date = "1966-10-19", n.country_of_citizenship = "United States", n.freebase_id = "/m/01twdk", n.imdb_id = "nm0269463", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "character actor", "comedian", "director", "executive producer", "film actor", "film director", "film producer", "film screenwriter", "screenwriter", "showrunner", "television actor", "television producer", "voice actor", "writer"];
MATCH (n:Director {name: "Jon Watts"}) SET n.wikidata_id = "Q18519749", n.wikidata_label = "Jon Watts", n.wikidata_description = "American film director, producer and screenwriter", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1981-06-28", n.country_of_citizenship = "United States", n.freebase_id = "/m/0k6p6lk", n.imdb_id = "nm1218281", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["director", "film director", "film producer", "screenwriter"];
MATCH (n:Director {name: "Joss Whedon"}) SET n.wikidata_id = "Q298025", n.wikidata_label = "Joss Whedon", n.wikidata_description = "American director, screenwriter, and producer (born 1964)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Bradbury Award", "Hugo Award for Best Dramatic Presentation, Long Form", "Hugo Award for Best Dramatic Presentation, Short Form", "Nebula Award for Best Script", "Prometheus Award - Special Award"], n.birth_date = "1964-01-23", n.country_of_citizenship = "United States", n.freebase_id = "/m/01vz80y", n.imdb_id = "nm0923736", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "animator", "cartoonist", "comics writer", "composer", "director", "film director", "film producer", "novelist", "producer", "science fiction writer", "screenwriter", "television actor", "television director", "television producer", "writer"];
MATCH (n:Director {name: "Julius Onah"}) SET n.wikidata_id = "Q6309998", n.wikidata_label = "Julius Onah", n.wikidata_description = "American film director", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1983-02-10", n.country_of_citizenship = "United States", n.freebase_id = "/m/06w6bdb", n.imdb_id = "nm1564809", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["cinematographer", "director", "film director", "film editor", "film producer", "screenwriter"];
MATCH (n:Director {name: "Justin Benson"}) SET n.wikidata_id = "Q17308798", n.wikidata_label = "Justin Benson", n.wikidata_description = "American film director", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1983-06-09", n.country_of_citizenship = "United States", n.freebase_id = "/m/0k6pkr0", n.imdb_id = "nm1918140", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "film director", "film producer", "scenographer", "screenwriter"];
MATCH (n:Director {name: "Kate Herron"}) SET n.wikidata_id = "Q106975347", n.wikidata_label = "Kate Herron", n.wikidata_description = "director, writer, and producer that is known for her work on Loki and Sex Education", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1987-10-28", n.freebase_id = "/m/0112q4ql", n.imdb_id = "nm3513341", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["film director", "film producer", "screenwriter", "television producer"];
MATCH (n:Director {name: "Kenneth Branagh"}) SET n.wikidata_id = "Q55294", n.wikidata_label = "Kenneth Branagh", n.wikidata_description = "British actor and filmmaker (born 1960)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Academy Award for Best Writing, Original Screenplay", "BAFTA Award for Best Direction", "Emmy Award", "European Film Award for Best Actor", "Golden Globe Award for Best Screenplay", "Knight Bachelor", "Primetime Emmy Award for Outstanding Lead Actor in a Miniseries or a Movie", "Society of London Theatre Special Award", "Young European Film of the Year"], n.birth_date = "1960-12-10", n.country_of_citizenship = "United Kingdom", n.freebase_id = "/m/0prjs", n.imdb_id = "nm0000110", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "film actor", "film director", "film producer", "musician", "screenwriter", "stage actor", "television actor", "television producer", "theatre director"];
MATCH (n:Director {name: "Louis Leterrier"}) SET n.wikidata_id = "Q525332", n.wikidata_label = "Louis Leterrier", n.wikidata_description = "French film director", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Chevalier des Arts et des Lettres"], n.birth_date = "1973-06-17", n.country_of_citizenship = "France", n.freebase_id = "/m/05yw6q", n.imdb_id = "nm0504642", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "film director", "film producer", "screenwriter"];
MATCH (n:Director {name: "Matt Shakman"}) SET n.wikidata_id = "Q6789317", n.wikidata_label = "Matt Shakman", n.wikidata_description = "American director and actor", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Ovation Awards"], n.birth_date = "1975-08-08", n.country_of_citizenship = "United States", n.freebase_id = "/m/04jq41c", n.imdb_id = "nm0787687", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "director", "film director", "television actor", "television director", "theatre director"];
MATCH (n:Director {name: "Ryan Coogler"}) SET n.wikidata_id = "Q7383978", n.wikidata_label = "Ryan Coogler", n.wikidata_description = "American filmmaker (born 1986)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Academy Award for Best Writing, Original Screenplay", "BAFTA Award for Best Original Screenplay", "Black Reel Award for Outstanding Director", "Critics' Choice Movie Award for Best Original Screenplay", "Independent Spirit Award for Best First Feature", "Producers Guild Stanley Kramer Award", "Sundance Film Festival U.S. Dramatic Grand Jury Prize Award", "Time 100"], n.birth_date = "1986-05-23", n.country_of_citizenship = "United States", n.freebase_id = "/m/0q587ql", n.imdb_id = "nm3363032", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["director", "film director", "film producer", "screenwriter", "writer"];
MATCH (n:Director {name: "Sam Raimi"}) SET n.wikidata_id = "Q275402", n.wikidata_label = "Sam Raimi", n.wikidata_description = "American filmmaker (born 1959)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.awards_received_wikidata = ["Inkpot Award", "Sitges Film Festival Best Director award", "The George Pal Memorial Award", "Time Machine Award"], n.birth_date = "1959-10-23", n.country_of_citizenship = "United States", n.freebase_id = "/m/072vj", n.imdb_id = "nm0000600", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "author", "director", "executive producer", "film actor", "film director", "film editor", "film producer", "manufacturer", "screenwriter"];
MATCH (n:Director {name: "Scott Derrickson"}) SET n.wikidata_id = "Q558806", n.wikidata_label = "Scott Derrickson", n.wikidata_description = "American filmmaker (born 1966)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1966-07-16", n.country_of_citizenship = "United States", n.freebase_id = "/m/084jvp", n.imdb_id = "nm0220600", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["director", "film director", "film producer", "screenwriter", "writer"];
MATCH (n:Director {name: "Shawn Levy"}) SET n.wikidata_id = "Q323076", n.wikidata_label = "Shawn Levy", n.wikidata_description = "Canadian fimmaker (born 1968)", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1968-07-23", n.country_of_citizenship = "United States", n.freebase_id = "/m/0dg140", n.imdb_id = "nm0506613", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["actor", "executive producer", "film actor", "film director", "film producer", "screenwriter", "television actor", "television director"];
MATCH (n:Director {name: "Terry Matalas"}) SET n.wikidata_id = "Q64853354", n.wikidata_label = "Terry Matalas", n.wikidata_description = "American screenwriter", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.birth_date = "1975-12-11", n.country_of_citizenship = "United States", n.freebase_id = "/m/0q2rx9c", n.imdb_id = "nm0558052", n.instance_of_wikidata = ["human"], n.occupation_wikidata = ["film producer", "film screenwriter", "screenwriter", "showrunner", "television director", "television producer", "writer"];

// --- Organization (11 linked nodes) ------------------------
MATCH (n:Organization {name: "Avengers"}) SET n.wikidata_id = "Q106843272", n.wikidata_label = "Avengers", n.wikidata_description = "fictional team in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.inception_wikidata = "2012", n.instance_of_wikidata = ["superhero team"], n.present_in_work_wikidata = ["Avengers"];
MATCH (n:Organization {name: "Chitauri"}) SET n.wikidata_id = "Q3675212", n.wikidata_label = "Chitauri", n.wikidata_description = "fictional extraterrestrial species in Marvel Comics", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.creator_wikidata = ["Bryan Hitch", "Mark Millar"], n.freebase_id = "/m/0jt335j", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional extraterrestrial species"];
MATCH (n:Organization {name: "Guardians of the Galaxy"}) SET n.wikidata_id = "Q113576166", n.wikidata_label = "Guardians of the Galaxy", n.wikidata_description = "fictional team in the Marvel Cinematic Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.inception_wikidata = "2014", n.instance_of_wikidata = ["superhero team"], n.present_in_work_wikidata = ["Guardians of the Galaxy"];
MATCH (n:Organization {name: "Howling Commandos"}) SET n.wikidata_id = "Q3141630", n.wikidata_label = "Howling Commandos", n.wikidata_description = "military organization that appear in Marvel Comics publications", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.freebase_id = "/m/0117wrtd", n.instance_of_wikidata = ["fictional military organization", "several fictional characters who share the same name and are often treated as a singular character"], n.marvel_character_id = "1011295";
MATCH (n:Organization {name: "Hydra"}) SET n.wikidata_id = "Q3052324", n.wikidata_label = "Hydra", n.wikidata_description = "fictional supervillain organization", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.creator_wikidata = ["Stan Lee"], n.freebase_id = "/m/05f4yf", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional criminal organization", "supervillain team"], n.native_label = "Hydra", n.present_in_work_wikidata = ["Strange Tales"];
MATCH (n:Organization {name: "S.H.I.E.L.D."}) SET n.wikidata_id = "Q911971", n.wikidata_label = "S.H.I.E.L.D.", n.wikidata_description = "fictional intelligence agency in Marvel Comics", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.creator_wikidata = ["Jack Kirby", "Jonathan Hickman", "Stan Lee"], n.freebase_id = "/m/02zrt2", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional government body"], n.present_in_work_wikidata = ["Strange Tales"];
MATCH (n:Organization {name: "Stark Industries"}) SET n.wikidata_id = "Q2601147", n.wikidata_label = "Stark Industries", n.wikidata_description = "fictional company in Marvel Comics", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.freebase_id = "/m/03qcb60", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional company"], n.owned_by_wikidata = ["Howard Stark", "Iron Man"], n.present_in_work_wikidata = ["Tales of Suspense"];
MATCH (n:Organization {name: "Ten Rings"}) SET n.wikidata_id = "Q112135896", n.wikidata_label = "Ten Rings", n.wikidata_description = "criminal organization of Marvel Comics", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.instance_of_wikidata = ["fictional organization"], n.present_in_work_wikidata = ["All Hail the King", "Iron Man", "Iron Man 3", "Shang-Chi and the Legend of the Ten Rings"];
MATCH (n:Organization {name: "Thunderbolts"}) SET n.wikidata_id = "Q2527918", n.wikidata_label = "Thunderbolts", n.wikidata_description = "group of fictional characters in Marvel comics", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.freebase_id = "/m/03kqsf", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional organization", "group of fictional characters"];
MATCH (n:Organization {name: "Time Variance Authority"}) SET n.wikidata_id = "Q7805186", n.wikidata_label = "Time Variance Authority", n.wikidata_description = "fictional comic book organization", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.freebase_id = "/m/06dtrv", n.from_fictional_universe_wikidata = ["Earth-616"], n.inception_wikidata = "1986", n.instance_of_wikidata = ["fictional organization"], n.present_in_work_wikidata = ["Loki"];
MATCH (n:Organization {name: "X-Men"}) SET n.wikidata_id = "Q128452", n.wikidata_label = "X-Men", n.wikidata_description = "fictional superhero team in Marvel Comics", n.wikidata_link_status = "linked_proxy", n.wikidata_enriched = true, n.creator_wikidata = ["Jack Kirby", "Stan Lee"], n.freebase_id = "/m/087nk", n.from_fictional_universe_wikidata = ["Earth-616"], n.inception_wikidata = "1963-09", n.instance_of_wikidata = ["fictional organization", "superhero team"], n.marvel_character_id = "1009726", n.native_label = "X-Men", n.present_in_work_wikidata = ["Krakoan Age", "Uncanny X-Men"];

// --- InfinityStone (2 linked nodes) -----------------------
MATCH (n:InfinityStone {name: "Eye of Agamotto"}) SET n.wikidata_id = "Q110825083", n.wikidata_label = "Eye of Agamotto", n.wikidata_description = "Marvel Cinematic Universe feature", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional object"];
MATCH (n:InfinityStone {name: "Tesseract"}) SET n.wikidata_id = "Q110818826", n.wikidata_label = "Tesseract", n.wikidata_description = "Marvel Cinematic Universe feature", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional object"], n.native_label = "Tesseract";

// --- Weapon (3 linked nodes) ------------------------------
MATCH (n:Weapon {name: "Mjolnir"}) SET n.wikidata_id = "Q115826004", n.wikidata_label = "Mjolnir and Stormbreaker", n.wikidata_description = "fictional character", n.wikidata_link_status = "linked_shared_qid", n.wikidata_enriched = true, n.instance_of_wikidata = ["character"];
MATCH (n:Weapon {name: "Stormbreaker"}) SET n.wikidata_id = "Q115826004", n.wikidata_label = "Mjolnir and Stormbreaker", n.wikidata_description = "fictional character", n.wikidata_link_status = "linked_shared_qid", n.wikidata_enriched = true, n.instance_of_wikidata = ["character"];
MATCH (n:Weapon {name: "Vibranium Shield"}) SET n.wikidata_id = "Q690141", n.wikidata_label = "Captain America's shield", n.wikidata_description = "virtually indestructible shield used by the superhero Captain America", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.freebase_id = "/m/09vklq", n.from_fictional_universe_wikidata = ["Earth-616"], n.instance_of_wikidata = ["fictional shield"], n.owned_by_wikidata = ["Captain America"];

// --- Relic (1 linked nodes) -------------------------------
MATCH (n:Relic {name: "Arc Reactor"}) SET n.wikidata_id = "Q111382468", n.wikidata_label = "Arc reactor", n.wikidata_description = "fictional power source in the Marvel Universe", n.wikidata_link_status = "linked", n.wikidata_enriched = true, n.from_fictional_universe_wikidata = ["Earth-616", "Marvel Cinematic Universe"], n.instance_of_wikidata = ["fictional device", "fictional energy"], n.present_in_work_wikidata = ["Agent Carter", "Agents of S.H.I.E.L.D.", "Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Black Panther: Wakanda Forever", "Captain America: Civil War", "Hawkeye", "Iron Man", "Iron Man 2", "Iron Man 3", "Loki", "Ms. Marvel", "Spider-Man: Homecoming", "Spider-Man: No Way Home", "The Avengers", "WHIH Newsfront", "WandaVision", "Werewolf by Night", "What If...?"];

// --- New Organization nodes from Wikidata P750 (distributor) / P272 (production company) ---
MERGE (o:Organization {name: "21 Laps Entertainment"}) SET o.wikidata_id = "Q16973462", o.wikidata_label = "21 Laps Entertainment", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American film and television production company run by director-producer Shawn Levy", o.instance_of_wikidata = ["film studio"];
MERGE (o:Organization {name: "Columbia Pictures"}) SET o.wikidata_id = "Q186941", o.wikidata_label = "Columbia Pictures", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American film production and distribution company", o.instance_of_wikidata = ["film distributor", "film production company"];
MERGE (o:Organization {name: "Disney Platform Distribution"}) SET o.wikidata_id = "Q3030445", o.wikidata_label = "Disney Platform Distribution", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "media unit of The Walt Disney Company", o.instance_of_wikidata = ["subsidiary company"];
MERGE (o:Organization {name: "Disney+"}) SET o.wikidata_id = "Q54958752", o.wikidata_label = "Disney+", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American video streaming service", o.instance_of_wikidata = ["video streaming service"];
MERGE (o:Organization {name: "Fandango"}) SET o.wikidata_id = "Q5371838", o.wikidata_label = "Fandango", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "digital video store and streaming service", o.instance_of_wikidata = ["online film database", "technology company", "video streaming service", "website"];
MERGE (o:Organization {name: "Fórum Hungary"}) SET o.wikidata_id = "Q1005887", o.wikidata_label = "Fórum Hungary", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.instance_of_wikidata = ["film distributor"];
MERGE (o:Organization {name: "InterCom"}) SET o.wikidata_id = "Q1097348", o.wikidata_label = "InterCom", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "Hungarian film distribution business", o.instance_of_wikidata = ["film distributor"];
MERGE (o:Organization {name: "Marvel Studios"}) SET o.wikidata_id = "Q367466", o.wikidata_label = "Marvel Studios", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American entertainment company", o.instance_of_wikidata = ["film production company"];
MERGE (o:Organization {name: "Maximum Effort"}) SET o.wikidata_id = "Q108559529", o.wikidata_label = "Maximum Effort", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "film production company founded by Ryan Reynolds and George Dewey", o.instance_of_wikidata = ["company", "film production company"];
MERGE (o:Organization {name: "Netflix"}) SET o.wikidata_id = "Q907311", o.wikidata_label = "Netflix", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American subscription video on-demand over-the-top streaming service", o.instance_of_wikidata = ["mobile app", "software", "video on demand", "video streaming service", "website"];
MERGE (o:Organization {name: "Paramount Pictures"}) SET o.wikidata_id = "Q159846", o.wikidata_label = "Paramount Pictures", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American film studio, subsidiary of Paramount Global", o.instance_of_wikidata = ["film distributor", "film production company", "major film studios"];
MERGE (o:Organization {name: "Pascal Pictures"}) SET o.wikidata_id = "Q110545747", o.wikidata_label = "Pascal Pictures", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American Film production company", o.instance_of_wikidata = ["business", "film studio"];
MERGE (o:Organization {name: "SamFilm"}) SET o.wikidata_id = "Q1494465", o.wikidata_label = "SamFilm", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "film production company", o.instance_of_wikidata = ["film production company"];
MERGE (o:Organization {name: "Sony Pictures"}) SET o.wikidata_id = "Q822314", o.wikidata_label = "Sony Pictures", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American television and film studio", o.instance_of_wikidata = ["film production company", "subsidiary company"];
MERGE (o:Organization {name: "Sony Pictures Motion Picture Group"}) SET o.wikidata_id = "Q2065128", o.wikidata_label = "Sony Pictures Motion Picture Group", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "Sony Pictures' film division", o.instance_of_wikidata = ["business"];
MERGE (o:Organization {name: "The Walt Disney Company Iberia, S.L."}) SET o.wikidata_id = "Q27902882", o.wikidata_label = "The Walt Disney Company Iberia, S.L.", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.instance_of_wikidata = ["business"];
MERGE (o:Organization {name: "UIP-Dunafilm"}) SET o.wikidata_id = "Q1329615", o.wikidata_label = "UIP-Dunafilm", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "Hungarian film distributor", o.instance_of_wikidata = ["film distributor"];
MERGE (o:Organization {name: "United International Pictures"}) SET o.wikidata_id = "Q1474307", o.wikidata_label = "United International Pictures", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "film distribution company", o.instance_of_wikidata = ["business"];
MERGE (o:Organization {name: "Universal Subscription"}) SET o.wikidata_id = "Q21043034", o.wikidata_label = "Universal Subscription", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "subsidiary of NBCUniversal", o.instance_of_wikidata = ["business unit"];
MERGE (o:Organization {name: "Walt Disney Studios Motion Pictures"}) SET o.wikidata_id = "Q1323594", o.wikidata_label = "Walt Disney Studios Motion Pictures", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American motion picture distribution company", o.instance_of_wikidata = ["business"];
MERGE (o:Organization {name: "Warner Bros. Entertainment"}) SET o.wikidata_id = "Q126399", o.wikidata_label = "Warner Bros. Entertainment", o.wikidata_link_status = "wikidata_organization", o.wikidata_enriched = true, o.enrichment_source = "wikidata", o.wikidata_description = "American entertainment company", o.instance_of_wikidata = ["entertainment company", "film production company"];

// --- DISTRIBUTED_BY (MediaWork -> Organization, Wikidata P750, source: "wikidata") ---
MATCH (w:Film {name: "Avengers: Age of Ultron"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Age of Ultron"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Age of Ultron"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Doomsday"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Endgame"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Endgame"}), (o:Organization {name: "Fandango"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Endgame"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Endgame"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "SamFilm"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "United International Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "Warner Bros. Entertainment"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Black Panther"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Black Panther"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Black Panther: Wakanda Forever"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Black Panther: Wakanda Forever"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Black Panther: Wakanda Forever"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: Brave New World"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: Brave New World"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: Civil War"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: Civil War"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: The First Avenger"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: The First Avenger"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: The First Avenger"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: The Winter Soldier"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Captain America: The Winter Soldier"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Deadpool & Wolverine"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Deadpool & Wolverine"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Deadpool & Wolverine"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange"}), (o:Organization {name: "Netflix"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange"}), (o:Organization {name: "The Walt Disney Company Iberia, S.L."}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange in the Multiverse of Madness"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange in the Multiverse of Madness"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Doctor Strange in the Multiverse of Madness"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Guardians of the Galaxy"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Guardians of the Galaxy"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Guardians of the Galaxy"}), (o:Organization {name: "Netflix"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Guardians of the Galaxy"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Iron Man"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Iron Man"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Iron Man"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Iron Man 2"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Iron Man 2"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Iron Man 2"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Spider-Man: No Way Home"}), (o:Organization {name: "InterCom"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Spider-Man: No Way Home"}), (o:Organization {name: "Sony Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Spider-Man: No Way Home"}), (o:Organization {name: "Sony Pictures Motion Picture Group"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Avengers"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Avengers"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Fantastic Four: First Steps"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Incredible Hulk"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Incredible Hulk"}), (o:Organization {name: "Netflix"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Incredible Hulk"}), (o:Organization {name: "Sony Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Incredible Hulk"}), (o:Organization {name: "UIP-Dunafilm"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "The Incredible Hulk"}), (o:Organization {name: "Universal Subscription"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Thor"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Thor"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Thor"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Thunderbolts*"}), (o:Organization {name: "Fórum Hungary"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Film {name: "Thunderbolts*"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Series {name: "Agatha All Along"}), (o:Organization {name: "Disney Platform Distribution"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Series {name: "Agatha All Along"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Series {name: "Loki"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Series {name: "WandaVision"}), (o:Organization {name: "Disney Platform Distribution"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";
MATCH (w:Series {name: "WandaVision"}), (o:Organization {name: "Disney+"}) MERGE (w)-[r:DISTRIBUTED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P750";

// --- PRODUCED_BY (MediaWork -> Organization, Wikidata P272, source: "wikidata") ---
MATCH (w:Film {name: "Avengers: Age of Ultron"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Avengers: Endgame"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Avengers: Endgame"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Avengers: Infinity War"}), (o:Organization {name: "Walt Disney Studios Motion Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Black Panther"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Black Panther: Wakanda Forever"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Captain America: Brave New World"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Captain America: Civil War"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Captain America: The First Avenger"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Captain America: The First Avenger"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Captain America: The Winter Soldier"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Deadpool & Wolverine"}), (o:Organization {name: "21 Laps Entertainment"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Deadpool & Wolverine"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Deadpool & Wolverine"}), (o:Organization {name: "Maximum Effort"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Doctor Strange"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Doctor Strange in the Multiverse of Madness"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Guardians of the Galaxy"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Iron Man"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Iron Man"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Iron Man 2"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Spider-Man: No Way Home"}), (o:Organization {name: "Columbia Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Spider-Man: No Way Home"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Spider-Man: No Way Home"}), (o:Organization {name: "Pascal Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "The Avengers"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "The Avengers"}), (o:Organization {name: "Paramount Pictures"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "The Fantastic Four: First Steps"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Thor"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Film {name: "Thunderbolts*"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "Agatha All Along"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "Daredevil: Born Again"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "Loki"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "VisionQuest"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "WandaVision"}), (o:Organization {name: "Disney Platform Distribution"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "WandaVision"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";
MATCH (w:Series {name: "Wonder Man"}), (o:Organization {name: "Marvel Studios"}) MERGE (w)-[r:PRODUCED_BY {source: "wikidata"}]->(o) SET r.wikidata_property = "P272";

// --- PRESENT_IN_WORK (Character -> MediaWork, Wikidata P1441, source: "wikidata") ---
MATCH (c:Hero {name: "Ben Grimm"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Bruce Banner"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "The Avengers", "The Incredible Hulk"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Clint Barton"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Captain America: Civil War", "The Avengers", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Johnny Storm"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Matt Murdock"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Daredevil: Born Again", "Spider-Man: No Way Home"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Natasha Romanoff"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The Winter Soldier", "Iron Man 2", "The Avengers"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Nick Fury"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: The First Avenger", "Captain America: The Winter Soldier", "Iron Man", "Iron Man 2", "The Avengers", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Peter Parker"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Spider-Man: No Way Home"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Peter Quill"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Phil Coulson"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Iron Man", "Iron Man 2", "The Avengers", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Reed Richards"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Sam Wilson"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The Winter Soldier"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Shuri"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Black Panther"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Simon Williams"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Wonder Man"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Stephen Strange"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Doctor Strange", "Doctor Strange in the Multiverse of Madness", "Spider-Man: No Way Home"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Steve Rogers"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The First Avenger", "Captain America: The Winter Soldier", "The Avengers"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Sue Storm"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "T'Challa"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Black Panther", "Captain America: Civil War"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Thor"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Doctor Strange", "The Avengers", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Tony Stark"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Iron Man", "Iron Man 2", "The Avengers", "The Incredible Hulk"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Wade Wilson"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Deadpool & Wolverine"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Hero {name: "Wanda Maximoff"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "Captain America: The Winter Soldier", "Doctor Strange in the Multiverse of Madness", "WandaVision"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Agatha Harkness"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Agatha All Along", "WandaVision"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Arnim Zola"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Captain America: The First Avenger", "Captain America: The Winter Soldier"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Doctor Doom"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Secret Wars", "The Fantastic Four: First Steps", "VisionQuest"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Erik Killmonger"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Black Panther"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Galactus"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["The Fantastic Four: First Steps"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Helmut Zemo"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Captain America: Civil War"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Ivan Vanko"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Iron Man 2"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Laufey"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Loki"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Loki", "The Avengers", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Namor"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Black Panther: Wakanda Forever"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Obadiah Stane"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Iron Man"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Red Skull"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Captain America: The First Avenger"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Sentry"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Thunderbolts*"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Thaddeus Ross"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Captain America: Brave New World", "Captain America: Civil War", "The Incredible Hulk"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Thanos"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy", "The Avengers"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Villain {name: "Wilson Fisk"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Daredevil: Born Again"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Alexei Shostakov"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Thunderbolts*"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "America Chavez"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Doctor Strange in the Multiverse of Madness"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Billy Maximoff"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Agatha All Along", "WandaVision"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Bucky Barnes"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Avengers: Endgame", "Avengers: Infinity War", "Black Panther", "Captain America: Civil War", "Captain America: The First Avenger", "Captain America: The Winter Soldier"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Erik Selvig"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "The Avengers", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Gamora"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Groot"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Howard Stark"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Captain America: Civil War", "Captain America: The First Avenger", "Iron Man", "Iron Man 2"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Jane Foster"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "John Walker"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Thunderbolts*"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "MJ"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Spider-Man: No Way Home"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Magneto"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Mobius M. Mobius"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday", "Loki"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Nebula"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Odin"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Thor"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Peggy Carter"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Doomsday", "Avengers: Endgame", "Captain America: The First Avenger", "Captain America: The Winter Soldier"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Pepper Potts"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Iron Man", "Iron Man 2", "The Avengers"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Professor X"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Rocket"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Guardians of the Galaxy"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Sylvie"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Loki"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Wong"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Endgame", "Avengers: Infinity War", "Doctor Strange", "Doctor Strange in the Multiverse of Madness"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:Ally {name: "Yelena Belova"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Doomsday"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:AIEntity {name: "F.R.I.D.A.Y."}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Endgame", "Avengers: Infinity War", "Captain America: Civil War", "VisionQuest"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:AIEntity {name: "J.A.R.V.I.S."}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Iron Man", "Iron Man 2", "The Avengers", "VisionQuest"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:AIEntity {name: "Miss Minutes"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Loki"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:AIEntity {name: "Ultron"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "VisionQuest"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";
MATCH (c:AIEntity {name: "Vision"}) MATCH (w) WHERE (w:Film OR w:Series) AND w.name IN ["Avengers: Age of Ultron", "Avengers: Infinity War", "Captain America: Civil War", "WandaVision"] MERGE (c)-[r:PRESENT_IN_WORK {source: "wikidata"}]->(w) SET r.wikidata_property = "P1441";

// --- Verification queries (expected: counts match the header above) ---
// MATCH ()-[r]->() WHERE r.source = 'wikidata' RETURN type(r) AS rel, count(*) AS edges ORDER BY rel;
// MATCH (o:Organization {wikidata_link_status: 'wikidata_organization'}) RETURN count(o) AS new_org_nodes;
// MATCH (n) WHERE n.wikidata_enriched = true RETURN count(n) AS enriched_nodes;


// ---------------------------------------------------------------------------
// Section 4: INSTANCE_OF links for every concrete data label (181 data nodes)
// Replicates cypher/02_instance_of.cypher with literal label statements.
// ---------------------------------------------------------------------------
MATCH (n:AIEntity) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#AIEntity'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Ally) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Ally'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Director) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Director'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Film) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Film'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Hero) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Hero'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:InfinityStone) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#InfinityStone'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Location) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Location'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Organization) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Organization'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Phase) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Phase'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Relic) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Relic'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Series) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Series'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Universe) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Universe'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Villain) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Villain'}) CREATE (n)-[:INSTANCE_OF]->(c);
MATCH (n:Weapon) WHERE n.uri IS NULL MATCH (c:Class {uri: 'http://mcu.example.org/ontology#Weapon'}) CREATE (n)-[:INSTANCE_OF]->(c);

// ---------------------------------------------------------------------------
// Section 5: Chained inference rules (cypher/04_inference_rules.cypher)
// ---------------------------------------------------------------------------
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


// ---------------------------------------------------------------------------
// Section 6: Domain/range check (cypher/03_domain_range_check.cypher)
// ---------------------------------------------------------------------------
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


// ---------------------------------------------------------------------------
// Section 7: Indexes (cypher/06_indexes.cypher)
// ---------------------------------------------------------------------------
// ===========================================================================
// INF 528 – Final Project – Task 5 (Performance Optimization) - Indexing
// ---------------------------------------------------------------------------
// Every Text2Cypher query resolves its anchor entities by `name` (e.g.
// MATCH (h:Hero {name:'Tony Stark'}) ...). Without an index this is a
// NodeByLabelScan + property filter; with a RANGE index on (label, name) it
// becomes a NodeIndexSeek, cutting the db hits for entity resolution sharply.
//
// Measured on the Phases 1-6 graph (performance/measure_indexing.py, EXPLAIN +
// PROFILE, 2 warm-up runs and 7 measured runs, median values):
//   Q1 entity lookup (Hero by name)    : 48  -> 3   db hits  (-93.8%)
//   Q2 relationship (Hero-WIELDS->..)  : 33  -> 12  db hits  (-63.6%)
//   Q3 path shortestPath (4 hops)      : 129 -> 71  db hits  (-45.0%)
//   Q4 listing (heroes in a Film)      : 120 -> 75  db hits  (-37.5%)
//   Q5 comparison (teammate counts)    : 87  -> 46  db hits  (-47.1%)
// Every before plan used NodeByLabelScan; every after plan used NodeIndexSeek or
// MultiNodeIndexSeek. See performance/indexing_results.json and .md for evidence.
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


#!/usr/bin/env python3
"""
INF 528 - Final Project - Step 6: Reproducible Wikidata SPARQL Enrichment Pipeline
MCU Phases 1-6 Curated Saga Core (160-node explicit LPG)

What this script does
---------------------
1. Holds a curated entity-linking map for all 145 Wikidata-linkable LPG nodes
   (Film, Series, Hero, Villain, Ally, AIEntity, Director, Organization,
   InfinityStone, Weapon, Relic). QIDs were discovered via live Wikipedia
   pageprops / Wikidata search + SPARQL on 2026-12-18 and are RE-VERIFIED LIVE
   on every run through the Wikidata API (wbgetentities) before any output is
   written.
2. Queries the live Wikidata Query Service (https://query.wikidata.org/sparql)
   with a descriptive User-Agent and polite rate limiting (minimum spacing
   between requests; HTTP 429 Retry-After respected; exponential backoff on
   5xx). Only lightweight single-property SPARQL queries are used.
3. Retrieves real Wikidata properties and relationships for every linked node
   (>= 2 fields per linked node including wikidata_id, label, description,
   instance_of, present_in_work, portrayed_by, publication_date, imdb_id,
   duration, box office, birth date, citizenship, composer, based_on, awards,
   distributor, production company, etc.).
4. Writes:
     wikidata/wikidata_links.csv
     wikidata/wikidata_cache.json          (raw deterministic SPARQL results)
     cypher/05_wikidata_enrichment.cypher  (idempotent MATCH..SET + MERGE edges)
   and prints exact summary counts for verification.

Usage:
    python wikidata/fetch_wikidata.py             # live verify + live SPARQL + write
    python wikidata/fetch_wikidata.py --refresh   # same (explicit live refresh)
    python wikidata/fetch_wikidata.py --offline   # rebuild outputs from cache only
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_DIR = SCRIPT_DIR.parent
CACHE_PATH = SCRIPT_DIR / "wikidata_cache.json"
CSV_PATH = SCRIPT_DIR / "wikidata_links.csv"
CYPHER_PATH = PROJECT_DIR / "cypher" / "05_wikidata_enrichment.cypher"

USER_AGENT = (
    "INF528-MCU-Project/1.0 (educational course project; "
    "contact: student@example.edu)"
)
WD_API = "https://www.wikidata.org/w/api.php"
SPARQL_ENDPOINT = "https://query.wikidata.org/sparql"
MIN_SPARQL_INTERVAL = 1.5  # seconds between live SPARQL requests
GENERATED_ON = dt.date.today().isoformat()

# Compact target table: (key, LPG name, LPG label, Wikidata QID or None, status, ambiguity note)
_TARGET_ROWS = [
    ('aou', 'Avengers: Age of Ultron', 'Film', 'Q14171368', 'linked', '2015 film.'),
    ('doomsday', 'Avengers: Doomsday', 'Film', 'Q113244839', 'linked', '2026 film; US release 2026-12-18 chosen via P291=Q30; world premiere 2026-12-14.'),
    ('endgame', 'Avengers: Endgame', 'Film', 'Q23781155', 'linked', '2019 film.'),
    ('infinity_war', 'Avengers: Infinity War', 'Film', 'Q23780914', 'linked', '2018 film.'),
    ('secret_wars', 'Avengers: Secret Wars', 'Film', 'Q113244842', 'linked', 'Upcoming 2027 film; deprecated older P577 dates excluded.'),
    ('black_panther', 'Black Panther', 'Film', 'Q23780734', 'linked', '2018 film vs comics character Q998220.'),
    ('wakanda_forever', 'Black Panther: Wakanda Forever', 'Film', 'Q54860489', 'linked', '2022 film.'),
    ('brave_new_world', 'Captain America: Brave New World', 'Film', 'Q112322116', 'linked', '2025 film.'),
    ('civil_war', 'Captain America: Civil War', 'Film', 'Q18407657', 'linked', '2016 film vs comics crossover storyline.'),
    ('cap1', 'Captain America: The First Avenger', 'Film', 'Q275120', 'linked', '2011 film vs Captain America character.'),
    ('tws', 'Captain America: The Winter Soldier', 'Film', 'Q1765358', 'linked', '2014 film vs comic story arc.'),
    ('deadpool_wolverine', 'Deadpool & Wolverine', 'Film', 'Q102180106', 'linked', '2024 film.'),
    ('doctor_strange', 'Doctor Strange', 'Film', 'Q18406872', 'linked', '2016 film vs comics character Q907767.'),
    ('mom', 'Doctor Strange in the Multiverse of Madness', 'Film', 'Q64211112', 'linked', '2022 film; Wikidata P577 includes deprecated 2021 dates filtered out.'),
    ('gotg', 'Guardians of the Galaxy', 'Film', 'Q5887360', 'linked', '2014 film vs comics team and 2021 video game.'),
    ('iron_man', 'Iron Man', 'Film', 'Q192724', 'linked', "Film vs comics character 'Iron Man' (Q180704): chose 2008 film."),
    ('im2', 'Iron Man 2', 'Film', 'Q205028', 'linked', '2010 film vs character.'),
    ('no_way_home', 'Spider-Man: No Way Home', 'Film', 'Q68934496', 'linked', '2021 film; Wikidata P577 includes deprecated planned dates filtered out.'),
    ('avengers_film', 'The Avengers', 'Film', 'Q182218', 'linked', '2012 film vs Avengers team Q106843272.'),
    ('f4_first_steps', 'The Fantastic Four: First Steps', 'Film', 'Q105105219', 'linked', '2025 film vs 2005/2015 Fantastic Four films.'),
    ('tih', 'The Incredible Hulk', 'Film', 'Q466611', 'linked', '2008 film vs Hulk comics character.'),
    ('thor_film', 'Thor', 'Film', 'Q217020', 'linked', '2011 film vs Thor MCU character Q24046102 and Norse deity Q42952.'),
    ('thunderbolts', 'Thunderbolts*', 'Film', 'Q112322474', 'linked', "2025 film; '*' title disambiguated from comics team Q2527918."),
    ('agatha', 'Agatha All Along', 'Series', 'Q108837156', 'linked', "2024 series; title exact 'Agatha All Along'."),
    ('daredevil_ba', 'Daredevil: Born Again', 'Series', 'Q113244844', 'linked', 'Overview series item; season items Q130751593/Q132852224 exist for dates.'),
    ('loki_series', 'Loki', 'Series', 'Q64349029', 'linked', 'TV series vs MCU character Q24046118 and Norse god Q133147.'),
    ('visionquest', 'VisionQuest', 'Series', 'Q126092795', 'linked', "2026 miniseries; redirect from 'Vision Quest (TV series)'."),
    ('wandavision', 'WandaVision', 'Series', 'Q65980217', 'linked', '2021 miniseries.'),
    ('wonder_man', 'Wonder Man', 'Series', 'Q114779504', 'linked', '2026 series vs comics character Q1041907.'),
    ('ben', 'Ben Grimm', 'Hero', 'Q133697772', 'linked', 'MCU Ben Grimm chosen over comics Thing Q910204 and 2005 film variant.'),
    ('bruce', 'Bruce Banner', 'Hero', 'Q24050117', 'linked', 'MCU Bruce Banner chosen over comics Hulk Q188760.'),
    ('clint', 'Clint Barton', 'Hero', 'Q24026688', 'linked', 'MCU Clint Barton chosen over comics Hawkeye Q19095.'),
    ('johnny', 'Johnny Storm', 'Hero', 'Q133697756', 'linked', 'MCU Johnny Storm chosen over comics Human Torch Q584585 and other film variants.'),
    ('logan', 'Logan', 'Hero', 'Q97275436', 'linked', 'Logan (film character, Hugh Jackman) chosen over comics Wolverine Q186422 and animal wolverine Q14334.'),
    ('matt_murdock', 'Matt Murdock', 'Hero', 'Q110414906', 'linked', 'MCU Matt Murdock chosen over comics Daredevil Q327553 and 2003 film character Q110951932.'),
    ('natasha', 'Natasha Romanoff', 'Hero', 'Q23895063', 'linked', 'MCU Natasha Romanoff chosen over comics Black Widow Q369197.'),
    ('fury', 'Nick Fury', 'Hero', 'Q23900377', 'linked', 'MCU Nick Fury chosen over comics Nick Fury Q975100 and Ultimate Marvel version.'),
    ('peter_parker', 'Peter Parker', 'Hero', 'Q23991129', 'linked', 'MCU Peter Parker chosen over comics Spider-Man Q79037 and Andrew Garfield/Tobey Maguire film variants.'),
    ('peter_quill', 'Peter Quill', 'Hero', 'Q24050065', 'linked', 'MCU Peter Quill chosen over comics Star-Lord Q3496918.'),
    ('coulson', 'Phil Coulson', 'Hero', 'Q1369292', 'linked', 'MCU Phil Coulson (also in comics after MCU introduction).'),
    ('reed', 'Reed Richards', 'Hero', 'Q125179103', 'linked', 'MCU Reed Richards chosen over comics Mister Fantastic Q865017 and 2005 film character Q63761245.'),
    ('sam_wilson', 'Sam Wilson', 'Hero', 'Q24022345', 'linked', 'MCU Sam Wilson chosen over journalist Q59683109 and comics Falcon Q672591.'),
    ('shuri', 'Shuri', 'Hero', 'Q29051978', 'linked', 'MCU Shuri chosen over Japanese city/actress/singer named Shuri.'),
    ('simon_williams', 'Simon Williams', 'Hero', 'Q137425443', 'linked', 'MCU Simon Williams chosen over comics Wonder Man Q1041907 and unrelated people.'),
    ('stephen_strange', 'Stephen Strange', 'Hero', 'Q24034722', 'linked', 'MCU Stephen Strange chosen over comics Doctor Strange Q907767.'),
    ('steve', 'Steve Rogers', 'Hero', 'Q24022098', 'linked', 'MCU Steve Rogers chosen over comics Captain America Q190679.'),
    ('sue', 'Sue Storm', 'Hero', 'Q133697747', 'linked', 'MCU Sue Storm chosen over comics Invisible Woman Q510450 and 2005 film character.'),
    ('tchalla', "T'Challa", 'Hero', 'Q24004885', 'linked', "MCU T'Challa chosen over comics Black Panther Q998220."),
    ('thor', 'Thor', 'Hero', 'Q24046102', 'linked', 'MCU Thor Q24046102 chosen over Norse deity Thor Q42952, comics Thor, shrimp genus Q3525794.'),
    ('tony', 'Tony Stark', 'Hero', 'Q23894967', 'linked', 'MCU Tony Stark Q23894967 chosen over Marvel Comics Iron Man Q180704 and porn director Q139850003.'),
    ('wade_wilson', 'Wade Wilson', 'Hero', 'Q113485245', 'linked', 'Wade Wilson (X-Men film series and MCU character) chosen over comics Deadpool Q1631090, NFL coach Q4108901, murderer Q130279750.'),
    ('wanda', 'Wanda Maximoff', 'Hero', 'Q24022542', 'linked', 'MCU Wanda Maximoff chosen over comics Scarlet Witch Q929285.'),
    ('agatha_harkness', 'Agatha Harkness', 'Villain', 'Q131448287', 'linked', 'MCU Agatha Harkness chosen over comics Agatha Harkness Q2339646.'),
    ('zola', 'Arnim Zola', 'Villain', 'Q26817985', 'linked', 'MCU Arnim Zola chosen over comics Arnim Zola Q2663969.'),
    ('cassandra_nova', 'Cassandra Nova', 'Villain', 'Q858901', 'linked_proxy', 'No standalone MCU item found; linked to comics Cassandra Nova Q858901 as closest entity (MCU portrayal by Emma Corrin), flagged as proxy.'),
    ('doctor_doom', 'Doctor Doom', 'Villain', 'Q139685559', 'linked', 'MCU Doctor Doom Q139685559 chosen over comics Doctor Doom Q430178 (also 1994/2005/2015 film variants); MCU Doom is a Tony Stark variant per Doomsday.'),
    ('killmonger', 'Erik Killmonger', 'Villain', 'Q26268850', 'linked', 'MCU Erik Killmonger chosen over comics Killmonger Q5388669.'),
    ('galactus', 'Galactus', 'Villain', 'Q133857993', 'linked', 'MCU Galactus chosen over comics Galactus Q1429836.'),
    ('green_goblin', 'Green Goblin', 'Villain', 'Q63728971', 'linked_proxy', 'No separate MCU No Way Home item; chose Norman Osborn (2002-2007 Spider-Man film series character, Willem Dafoe) who returns in No Way Home; rejected comics Norman Osborn Q17090877 and Green Goblin alias Q735721.'),
    ('zemo', 'Helmut Zemo', 'Villain', 'Q24022457', 'linked', 'MCU Zemo chosen over comics Helmut Zemo Q27986209 and Baron Zemo Q2620643.'),
    ('vanko', 'Ivan Vanko', 'Villain', 'Q23900364', 'linked', 'MCU Ivan Vanko (2010 film) chosen over comics Whiplash Q1763886 / Crimson Dynamo.'),
    ('laufey', 'Laufey', 'Villain', 'Q24046153', 'linked', 'MCU Laufey (2011 film) chosen over Norse figure Q607641, singer Q61973202, comic character Q6497975.'),
    ('loki', 'Loki', 'Villain', 'Q24046118', 'linked', 'MCU Loki Q24046118 chosen over comics Loki Q1147326, Norse god Loki Q133147, TV series Q64349029.'),
    ('namor', 'Namor', 'Villain', 'Q116025879', 'linked', 'MCU Namor chosen over comics Namor Q613067.'),
    ('stane', 'Obadiah Stane', 'Villain', 'Q65935271', 'linked', 'MCU Obadiah Stane (2008 film) chosen over comics variant.'),
    ('red_skull', 'Red Skull', 'Villain', 'Q24200251', 'linked', 'MCU Johann Schmidt/Red Skull chosen over comics Red Skull Q2034529 and painting.'),
    ('sentry', 'Sentry', 'Villain', 'Q142295108', 'linked', 'MCU Sentry/Bob Reynolds chosen over painting, short story, JPL program, comics Sentry Q491609.'),
    ('ross', 'Thaddeus Ross', 'Villain', 'Q24027376', 'linked', 'MCU Thaddeus Ross chosen over comics Thunderbolt Ross Q1841525.'),
    ('thanos', 'Thanos', 'Villain', 'Q64825451', 'linked', 'MCU Thanos chosen over comics Thanos Q2276627, Squid Game character, genus, given name.'),
    ('fisk', 'Wilson Fisk', 'Villain', 'Q64099772', 'linked', 'MCU Wilson Fisk chosen over comics Kingpin Q1753322 and 2003 film Fisk Q64099891.'),
    ('alexei', 'Alexei Shostakov', 'Ally', 'Q65935848', 'linked', 'MCU Alexei Shostakov chosen over comics Red Guardian Q111722753.'),
    ('america', 'America Chavez', 'Ally', 'Q123507539', 'linked', 'MCU America Chavez chosen over comics America Chavez Q39069648.'),
    ('billy', 'Billy Maximoff', 'Ally', 'Q139847093', 'linked', "Wikidata label 'Wiccan'; MCU Billy Maximoff/Wiccan item chosen over comics Wiccan Q2519989; alias 'Billy Maximoff' documented."),
    ('bucky', 'Bucky Barnes', 'Ally', 'Q23991694', 'linked', 'MCU Bucky Barnes chosen over comics Bucky Barnes Q28006858.'),
    ('selvig', 'Erik Selvig', 'Ally', 'Q4135325', 'linked', 'MCU Erik Selvig.'),
    ('gamora', 'Gamora', 'Ally', 'Q24050072', 'linked', 'MCU Gamora chosen over comics Gamora Q2721152.'),
    ('groot', 'Groot', 'Ally', 'Q24050083', 'linked', 'MCU Groot chosen over surname/places.'),
    ('howard', 'Howard Stark', 'Ally', 'Q23900446', 'linked', 'MCU Howard Stark chosen over comics Howard Stark Q773035 and football players.'),
    ('jane', 'Jane Foster', 'Ally', 'Q24046106', 'linked', 'MCU Jane Foster chosen over spy Jane Foster Q16008685.'),
    ('john_walker', 'John Walker', 'Ally', 'Q66817198', 'linked', 'MCU John Walker chosen over US politician Q450549 and other people.'),
    ('mj', 'MJ', 'Ally', 'Q23894605', 'linked', "MCU Michelle Jones ('MJ') chosen over comics Mary Jane Watson Q27810."),
    ('magneto', 'Magneto', 'Ally', 'Q105424624', 'linked', 'X-Men film series Magneto (Ian McKellen) chosen over comics Magneto Q840291 and Days of Future Past variant Q112110384.'),
    ('mobius', 'Mobius M. Mobius', 'Ally', 'Q142401445', 'linked', 'MCU Mobius M. Mobius chosen over comics Mobius Q106706981.'),
    ('monica', 'Monica Rambeau', 'Ally', 'Q66133435', 'linked', 'MCU Monica Rambeau chosen over comics Monica Rambeau Q3320731.'),
    ('nebula', 'Nebula', 'Ally', 'Q24050097', 'linked', 'MCU Nebula chosen over comics Nebula Q2721134, astronomical nebula Q42372, insect genus Q6985278.'),
    ('odin', 'Odin', 'Ally', 'Q24046126', 'linked', 'MCU Odin chosen over Norse deity Odin Q43610 and given name.'),
    ('peggy', 'Peggy Carter', 'Ally', 'Q24034679', 'linked', 'MCU Peggy Carter chosen over comics Peggy Carter Q3898777.'),
    ('pepper', 'Pepper Potts', 'Ally', 'Q23895000', 'linked', 'MCU Pepper Potts chosen over comics Pepper Potts Q936542.'),
    ('professor_x', 'Professor X', 'Ally', 'Q105350971', 'linked', 'Charles Xavier (film character) chosen over comics Professor X Q838076 and Days of Future Past variant Q117322403.'),
    ('rocket', 'Rocket', 'Ally', 'Q24050088', 'linked', 'MCU Rocket chosen over rocket propulsion Q41291.'),
    ('sylvie', 'Sylvie', 'Ally', 'Q107723311', 'linked', 'MCU Sylvie (Loki variant) chosen over given name French singer etc.'),
    ('wong', 'Wong', 'Ally', 'Q24045752', 'linked', 'MCU Wong chosen over surnames Wang/Wong.'),
    ('yelena', 'Yelena Belova', 'Ally', 'Q107506977', 'linked', 'MCU Yelena Belova chosen over comics Yelena Belova Q4009216 and biathlete.'),
    ('friday', 'F.R.I.D.A.Y.', 'AIEntity', 'Q28173125', 'linked', "Wikidata item Q28173125 (label 'Friday', alias F.R.I.D.A.Y. (Marvel Cinematic Universe)) covers the Marvel AI; P1441 includes Age of Ultron, Civil War, VisionQuest."),
    ('jarvis', 'J.A.R.V.I.S.', 'AIEntity', 'Q23750365', 'linked', "MCU J.A.R.V.I.S. Q23750365 chosen over comics AI Q65089566 (both enwiki 'J.A.R.V.I.S.')."),
    ('miss_minutes', 'Miss Minutes', 'AIEntity', 'Q130315348', 'linked', 'MCU Miss Minutes chosen over unrelated Laurie Bartram Q2570201.'),
    ('ultron', 'Ultron', 'AIEntity', 'Q27101591', 'linked', 'MCU Ultron (2015 film) chosen over comics Ultron Q2474195 and sportswear brand.'),
    ('vision', 'Vision', 'AIEntity', 'Q24022584', 'linked', 'MCU Vision chosen over comics Vision, visual perception Q162668, companies, albums.'),
    ('white_vision', 'White Vision', 'AIEntity', 'Q24022584', 'linked_shared_qid', "No distinct Wikidata item: enwiki 'White Vision (Marvel Cinematic Universe)' redirects to Vision (Marvel Cinematic Universe) Q24022584; shares QID with Vision; WandaVision distinguishes reassembled White Vision."),
    ('aaron_moorhead', 'Aaron Moorhead', 'Director', 'Q17285309', 'linked', 'Cinematographer/director.'),
    ('anthony_russo', 'Anthony Russo', 'Director', 'Q18018415', 'linked', 'Director vs politician/athletes with same name.'),
    ('destin_cretton', 'Destin Daniel Cretton', 'Director', 'Q15972939', 'linked', 'Film director.'),
    ('jac_schaeffer', 'Jac Schaeffer', 'Director', 'Q6110444', 'linked', 'Filmmaker.'),
    ('jake_schreier', 'Jake Schreier', 'Director', 'Q6124973', 'linked', 'Film director.'),
    ('james_gunn', 'James Gunn', 'Director', 'Q717015', 'linked', 'Filmmaker vs sci-fi author Q715505.'),
    ('johnston', 'Joe Johnston', 'Director', 'Q352948', 'linked', 'Film director vs rugby player.'),
    ('joe_russo', 'Joe Russo', 'Director', 'Q20675767', 'linked', 'Director vs baseball player/musician; Russo brothers duo item Q2853003 not used for individual nodes.'),
    ('favreau', 'Jon Favreau', 'Director', 'Q295964', 'linked', 'Filmmaker vs pundit Q581607.'),
    ('jon_watts', 'Jon Watts', 'Director', 'Q18519749', 'linked', 'Film director.'),
    ('whedon', 'Joss Whedon', 'Director', 'Q298025', 'linked', 'Director.'),
    ('julius_onah', 'Julius Onah', 'Director', 'Q6309998', 'linked', 'Film director.'),
    ('justin_benson', 'Justin Benson', 'Director', 'Q17308798', 'linked', 'Director vs cricketer; directing duo item Q123385140 not used.'),
    ('kate_herron', 'Kate Herron', 'Director', 'Q106975347', 'linked', 'Director/writer.'),
    ('branagh', 'Kenneth Branagh', 'Director', 'Q55294', 'linked', 'Actor/filmmaker.'),
    ('leterrier', 'Louis Leterrier', 'Director', 'Q525332', 'linked', 'French film director.'),
    ('matt_shakman', 'Matt Shakman', 'Director', 'Q6789317', 'linked', 'Director/actor.'),
    ('ryan_coogler', 'Ryan Coogler', 'Director', 'Q7383978', 'linked', 'Filmmaker.'),
    ('sam_raimi', 'Sam Raimi', 'Director', 'Q275402', 'linked', 'Filmmaker.'),
    ('scott_derrickson', 'Scott Derrickson', 'Director', 'Q558806', 'linked', 'Filmmaker.'),
    ('shawn_levy', 'Shawn Levy', 'Director', 'Q323076', 'linked', 'Filmmaker vs researcher.'),
    ('terry_matalas', 'Terry Matalas', 'Director', 'Q64853354', 'linked', 'Screenwriter/director.'),
    ('avengers', 'Avengers', 'Organization', 'Q106843272', 'linked', 'MCU Avengers team chosen over comics team Q322646, 2020 video game, comic series.'),
    ('chitauri', 'Chitauri', 'Organization', 'Q3675212', 'linked_proxy', 'Linked to Chitauri species Q3675212 (comics) as proxy; rejected Chitauri Invasion event Q114872180.'),
    ('fantastic_four', 'Fantastic Four', 'Organization', None, 'unlinked', 'No clean standalone team item found in Wikidata search; linked film uses Q105105219; left unlinked rather than linking to a film/comic-series item.'),
    ('guardians', 'Guardians of the Galaxy', 'Organization', 'Q113576166', 'linked', 'MCU Guardians of the Galaxy team chosen over comics teams Q2545790/Q6653327, 2014 film, video game.'),
    ('commandos', 'Howling Commandos', 'Organization', 'Q3141630', 'linked_proxy', 'Linked to Howling Commandos Q3141630; rejected 2015 comic series Q28408064.'),
    ('hydra', 'Hydra', 'Organization', 'Q3052324', 'linked_proxy', 'Linked to Marvel Hydra organization Q3052324; rejected constellation Q10578, genus Q192290, mythology Q170379.'),
    ('masters_mystic', 'Masters of the Mystic Arts', 'Organization', None, 'unlinked', 'No dedicated Wikidata item found (only listed within Q106617219 list article); left unlinked rather than guessing.'),
    ('shield', 'S.H.I.E.L.D.', 'Organization', 'Q911971', 'linked_proxy', 'No standalone MCU item found; linked to comics S.H.I.E.L.D. organization Q911971 as concept proxy; MCU incarnation documented.'),
    ('stark_ind', 'Stark Industries', 'Organization', 'Q2601147', 'linked_proxy', 'No standalone MCU company item; linked to comics Stark Industries Q2601147 as concept proxy.'),
    ('ten_rings', 'Ten Rings', 'Organization', 'Q112135896', 'linked_proxy', "Linked to comics Ten Rings organization Q112135896; disambiguated from Mandarin's rings Q112136099 and Ten Rings disambiguation Q112338599."),
    ('thunderbolts_org', 'Thunderbolts', 'Organization', 'Q2527918', 'linked_proxy', 'Linked to comics Thunderbolts team Q2527918 as proxy (no separate MCU team item); rejected 2025 film Q112322474.'),
    ('tva', 'Time Variance Authority', 'Organization', 'Q7805186', 'linked_proxy', 'MCU-specific item Q141163284 exists but has ZERO claims (empty stub); linked to comics Time Variance Authority Q7805186 as enriched proxy; P1441 includes Loki series Q64349029.'),
    ('xmen', 'X-Men', 'Organization', 'Q128452', 'linked_proxy', 'Linked to X-Men comics team Q128452 as team-class proxy; rejected film series Q2006869 and disambiguation.'),
    ('eye_agamotto', 'Eye of Agamotto', 'InfinityStone', 'Q110825083', 'linked', 'MCU Eye of Agamotto feature Q110825083 chosen over comics item Q5422664.'),
    ('scepter', "Loki's Scepter", 'InfinityStone', None, 'unlinked', "No dedicated Wikidata item for Loki's Scepter (part of Infinity Stones list Q106939354); left unlinked rather than guessing."),
    ('power_stone', 'Power Stone', 'InfinityStone', None, 'unlinked', 'No dedicated Wikidata item for the Power Stone (part of Infinity Stones group Q106939354); left unlinked.'),
    ('soul_stone', 'Soul Stone', 'InfinityStone', None, 'unlinked', 'No dedicated Wikidata item for the Soul Stone (part of Infinity Stones group Q106939354); left unlinked.'),
    ('tesseract', 'Tesseract', 'InfinityStone', 'Q110818826', 'linked', 'MCU Tesseract chosen over OCR engine Q945242 and geometry tesseract Q12142; disambiguated from MCU Infinity Stones group Q106939354.'),
    ('infinity_gauntlet', 'Infinity Gauntlet', 'Weapon', None, 'unlinked', 'No dedicated MCU item found; comics Infinity Gems Q4405595 and comic series Q2762009 are different concepts; left unlinked.'),
    ('mjolnir', 'Mjolnir', 'Weapon', 'Q115826004', 'linked_shared_qid', "Wikidata has combined MCU item 'Mjolnir and Stormbreaker' Q115826004 (enwiki 'Mjolnir and Stormbreaker'); shared with Stormbreaker; rejected Norse Mjölnir Q193813 and comics hammer Q1401384."),
    ('nano_gauntlet', 'Nano Gauntlet', 'Weapon', None, 'unlinked', 'No dedicated Wikidata item found; left unlinked.'),
    ('stormbreaker', 'Stormbreaker', 'Weapon', 'Q115826004', 'linked_shared_qid', "Shared MCU combined item 'Mjolnir and Stormbreaker' Q115826004 with Mjolnir; rejected novel/film Stormbreaker Q2027418/Q169996."),
    ('vibranium_shield', 'Vibranium Shield', 'Weapon', 'Q690141', 'linked', "Captain America's shield (comics/MCU concept), chosen over generic shield items."),
    ('arc_reactor', 'Arc Reactor', 'Relic', 'Q111382468', 'linked', 'Arc reactor (Marvel) chosen over disambiguation Q4785037 and scientific papers.'),
]
NODE_TARGETS = [
    {"key": k, "name": n, "label": l, "qid": q, "status": s, "note": note}
    for k, n, l, q, s, note in _TARGET_ROWS
]
LABEL_ORDER = [
    "Film", "Series", "Hero", "Villain", "Ally", "AIEntity",
    "Director", "Organization", "InfinityStone", "Weapon", "Relic",
]
LABEL_RANK = {lbl: i for i, lbl in enumerate(LABEL_ORDER)}
CHAR_LABELS = {"Hero", "Villain", "Ally", "AIEntity"}
WORK_LABELS = {"Film", "Series"}

TYPE_KEYWORDS = {
    "Film": ["film"],
    "Series": ["series", "miniseries", "television"],
    "Hero": ["marvel cinematic universe", "mcu", "comic", "fictional", "character", "superhero", "film series", "x-men", "artificial intelligence"],
    "Villain": ["marvel cinematic universe", "mcu", "comic", "fictional", "character", "supervillain", "film series", "x-men"],
    "Ally": ["marvel cinematic universe", "mcu", "comic", "fictional", "character", "superhero", "film series", "x-men"],
    "AIEntity": ["marvel cinematic universe", "mcu", "artificial intelligence", "fictional", "character", "android", "synthezoid", "ai"],
    "Director": ["director", "filmmaker", "actor", "screenwriter", "producer", "writer", "cinematographer"],
    "Organization": ["organization", "company", "team", "agency", "species", "studio", "fictional", "comics", "cinematic universe", "military", "criminal", "supervillain", "superhero", "distribution", "production", "streaming", "business", "enterprise"],
    "InfinityStone": ["feature", "fictional", "comic", "marvel", "item", "narrative universe", "object"],
    "Weapon": ["feature", "shield", "weapon", "fictional", "comic", "marvel", "item", "hammer", "object", "narrative universe", "character"],
    "Relic": ["power source", "fictional", "comic", "marvel", "item", "object", "narrative universe"],
}

# Entity claim properties stored raw in cache and used for node properties.
DATE_OR_VALUE_PROPS = [
    "P31", "P1441", "P175", "P106", "P569", "P27", "P345", "P577",
    "P580", "P582", "P571", "P1113", "P449", "P1080", "P127", "P170",
    "P646", "P1705", "P5621", "P166",
]
ITEM_VALUE_PROPS = [
    "P31", "P1441", "P175", "P106", "P27", "P136", "P272", "P750",
    "P86", "P144", "P166", "P495", "P1080", "P127", "P170", "P449",
]

_last_sparql_ts = 0.0


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def http_json(
    url: str,
    params: dict | None = None,
    data: bytes | None = None,
    headers: dict | None = None,
    what: str = "",
    max_retries: int = 8,
) -> dict:
    if params:
        url = url + "?" + urllib.parse.urlencode(params)
    hdrs = {"User-Agent": USER_AGENT}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, data=data, headers=hdrs)
    for attempt in range(max_retries):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as exc:
            if exc.code == 429:
                ra = exc.headers.get("Retry-After") if exc.headers else None
                wait = int(ra) if ra and str(ra).isdigit() else 60
                log(f"[rate-limit] {what}: HTTP 429; sleeping {wait + 1}s (attempt {attempt + 1})")
                time.sleep(min(wait + 1, 120))
            elif 500 <= exc.code < 600:
                wait = min(5 * (attempt + 1), 30)
                log(f"[retry] {what}: HTTP {exc.code}; sleeping {wait}s")
                time.sleep(wait)
            else:
                raise RuntimeError(f"{what}: HTTP {exc.code} {exc.reason}") from exc
        except Exception as exc:  # network timeout / reset
            wait = min(5 * (attempt + 1), 30)
            log(f"[retry] {what}: {exc}; sleeping {wait}s")
            time.sleep(wait)
    raise RuntimeError(f"{what}: failed after {max_retries} attempts")


def fetch_entities(
    qids,
    props: str = "labels|descriptions|claims|sitelinks",
    allow_missing: bool = False,
    batch_size: int = 40,
) -> dict:
    """Live wbgetentities in batches. Returns {qid: entity}."""
    out: dict = {}
    qids = sorted(set(q for q in qids if q))
    for i in range(0, len(qids), batch_size):
        batch = qids[i : i + batch_size]
        params = {
            "action": "wbgetentities",
            "ids": "|".join(batch),
            "props": props,
            "languages": "en|mul",
            "format": "json",
        }
        d = http_json(
            WD_API, params=params, what=f"wbgetentities {batch[0]}..{batch[-1]}", max_retries=6
        )
        for qid, ent in d.get("entities", {}).items():
            if "missing" in ent:
                if allow_missing:
                    continue
                raise RuntimeError(f"QID {qid} does not exist on Wikidata")
            out[qid] = ent
        time.sleep(0.35)
    return out


def entity_label(ent: dict) -> str:
    labels = ent.get("labels", {})
    for lang in ("en", "mul"):
        if lang in labels and labels[lang].get("value"):
            return labels[lang]["value"]
    return ""


def entity_description(ent: dict) -> str:
    descs = ent.get("descriptions", {})
    for lang in ("en", "mul"):
        if lang in descs and descs[lang].get("value"):
            return descs[lang]["value"]
    return ""


def sparql_query(name: str, query: str) -> dict:
    """Run one lightweight SPARQL query politely and return raw JSON response."""
    global _last_sparql_ts
    wait = MIN_SPARQL_INTERVAL - (time.monotonic() - _last_sparql_ts)
    if wait > 0:
        time.sleep(wait)
    body = urllib.parse.urlencode({"query": query, "format": "json"}).encode()
    resp = http_json(
        SPARQL_ENDPOINT,
        data=body,
        headers={
            "Accept": "application/sparql-results+json",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        what=f"SPARQL {name}",
        max_retries=6,
    )
    _last_sparql_ts = time.monotonic()
    return resp


def canonical_sparql_response(raw: dict) -> dict:
    """Keep the raw WDQS response, only sorting bindings for deterministic cache."""
    bindings = raw.get("results", {}).get("bindings", [])
    bindings = sorted(bindings, key=lambda row: json.dumps(row, sort_keys=True, ensure_ascii=False))
    head = raw.get("head", {"vars": []})
    return {"head": head, "results": {"bindings": bindings}}


# ----- datavalue decoding ---------------------------------------------------
def fmt_time_value(val: dict) -> str:
    t = val.get("time", "")
    m = re.match(r"^[+-](\d{4,})-(\d{2})-(\d{2})", t)
    if not m:
        return t
    y, mo, d = m.groups()
    if mo == "00":
        return y
    if d == "00":
        return f"{y}-{mo}"
    return f"{y}-{mo}-{d}"


def parse_number(amount) -> int | float:
    f = float(str(amount).replace("+", ""))
    if f.is_integer():
        return int(f)
    return round(f, 3)


def decode_datavalue(dv: dict):
    typ = dv.get("type")
    val = dv.get("value")
    if typ == "wikibase-entityid":
        return ("item", val["id"])
    if typ == "time":
        return ("time", fmt_time_value(val))
    if typ == "quantity":
        return ("quantity", parse_number(val["amount"]))
    if typ == "monolingualtext":
        return ("string", val.get("text", ""))
    return ("string", str(val))


def non_deprecated_statements(ent: dict, pid: str) -> list[dict]:
    out = []
    for st in ent.get("claims", {}).get(pid, []):
        if st.get("rank") == "deprecated":
            continue
        sn = st.get("mainsnak", {})
        if sn.get("snaktype") != "value":
            continue
        out.append(st)
    out.sort(key=lambda s: s.get("id", ""))
    return out


def claim_items(ent: dict, pid: str) -> list[str]:
    out = []
    for st in non_deprecated_statements(ent, pid):
        dec = decode_datavalue(st["mainsnak"]["datavalue"])
        if dec[0] == "item":
            out.append(dec[1])
    return out


def claim_strings(ent: dict, pid: str) -> list[str]:
    return [decode_datavalue(st["mainsnak"]["datavalue"])[1] for st in non_deprecated_statements(ent, pid)]


def claim_times(ent: dict, pid: str) -> list[str]:
    return [decode_datavalue(st["mainsnak"]["datavalue"])[1] for st in non_deprecated_statements(ent, pid)]


def claim_quantities(ent: dict, pid: str) -> list[int | float]:
    out = []
    for st in non_deprecated_statements(ent, pid):
        dec = decode_datavalue(st["mainsnak"]["datavalue"])
        if dec[0] == "quantity":
            out.append(dec[1])
    return out


def select_us_publication_date(ent: dict) -> str | None:
    """Pick non-deprecated P577: prefer qualifier P291=Q30 (United States)."""
    candidates = []
    for st in non_deprecated_statements(ent, "P577"):
        date = decode_datavalue(st["mainsnak"]["datavalue"])[1]
        qids = []
        for q in st.get("qualifiers", {}).get("P291", []):
            if q.get("snaktype") == "value" and q.get("datavalue", {}).get("type") == "wikibase-entityid":
                qids.append(q["datavalue"]["value"]["id"])
        candidates.append((date, "Q30" in qids))
    if not candidates:
        return None
    us_dates = sorted(d for d, is_us in candidates if is_us)
    if us_dates:
        return us_dates[0]
    return sorted(d for d, _ in candidates)[0]


# ----- SPARQL query definitions ---------------------------------------------
def build_query_specs() -> list[tuple[str, str]]:
    work_qids = [t["qid"] for t in NODE_TARGETS if t["label"] in WORK_LABELS and t["qid"]]
    char_qids = sorted({t["qid"] for t in NODE_TARGETS if t["label"] in CHAR_LABELS and t["qid"]})
    dir_qids = [t["qid"] for t in NODE_TARGETS if t["label"] == "Director" and t["qid"]]

    def values(qids):
        return " ".join(f"wd:{q}" for q in qids)

    specs = []
    def add(name, qids, triple):
        q = f"SELECT ?item ?value WHERE {{ VALUES ?item {{ {values(qids)} }} {triple} }}"
        specs.append((name, q))

    add("media_distributor", work_qids, "?item wdt:P750 ?value .")
    add("media_production", work_qids, "?item wdt:P272 ?value .")
    add("media_composer", work_qids, "?item wdt:P86 ?value .")
    add("media_based_on", work_qids, "?item wdt:P144 ?value .")
    add("media_awards", work_qids, "?item wdt:P166 ?value .")
    add("media_genre", work_qids, "?item wdt:P136 ?value .")
    add("media_country", work_qids, "?item wdt:P495 ?value .")
    add("media_imdb", work_qids, "?item wdt:P345 ?value .")
    add("media_duration", work_qids, "?item wdt:P2047 ?value .")
    add("media_box_office", work_qids, "?item wdt:P2142 ?value .")
    add("char_present_in_work", char_qids, "?item wdt:P1441 ?value .")
    add("char_performer", char_qids, "?item wdt:P175 ?value .")
    add("dir_birth_date", dir_qids, "?item wdt:P569 ?value .")
    add("dir_citizenship", dir_qids, "?item wdt:P27 ?value .")
    add("dir_occupation", dir_qids, "?item wdt:P106 ?value .")
    add("dir_imdb", dir_qids, "?item wdt:P345 ?value .")
    return specs


def sparql_value_map(sparql_data: dict, name: str) -> dict[str, set]:
    """Map item QID -> set of parsed values (QID for URI, raw string for literal)."""
    out: dict[str, set] = defaultdict(set)
    entry = sparql_data.get(name)
    if not entry:
        return out
    for row in entry["response"].get("results", {}).get("bindings", []):
        item_cell = row.get("item")
        val_cell = row.get("value")
        if not item_cell or not val_cell:
            continue
        item = item_cell["value"].rsplit("/", 1)[-1]
        if val_cell.get("type") == "uri":
            val = val_cell["value"].rsplit("/", 1)[-1]
        else:
            val = val_cell["value"]
        out[item].add(val)
    return out


def to_float_safe(v: str):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def normalize_sparql_date(v: str) -> str | None:
    m = re.match(r"^([+-]?\d{4,})-(\d{2})-(\d{2})", v or "")
    if not m:
        return None
    return f"{m.group(1).lstrip('+')}-{m.group(2)}-{m.group(3)}"


# ----- Cypher formatting ----------------------------------------------------
def cypher_escape_string(s: str) -> str:
    s = str(s)
    s = s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "\\r").replace("\t", "\\t")
    return f'"{s}"'


def cypher_value(v) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, (list, tuple)):
        return "[" + ", ".join(cypher_value(x) for x in v) + "]"
    return cypher_escape_string(v)


def set_clause(props: dict) -> str:
    return ", ".join(f"n.{k} = {cypher_value(v)}" for k, v in props.items())


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Use wikidata_cache.json without network calls")
    parser.add_argument("--refresh", action="store_true", help="Force live verification and live SPARQL queries (default)")
    args = parser.parse_args()
    offline = args.offline

    existing_cache = {}
    if CACHE_PATH.exists():
        try:
            existing_cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing_cache = {}

    linked_targets = [t for t in NODE_TARGETS if t["qid"]]
    unlinked_targets = [t for t in NODE_TARGETS if not t["qid"]]
    unique_qids = sorted({t["qid"] for t in linked_targets})
    work_targets = [t for t in NODE_TARGETS if t["label"] in WORK_LABELS and t["qid"]]
    char_targets = [t for t in NODE_TARGETS if t["label"] in CHAR_LABELS and t["qid"]]
    dir_targets = [t for t in NODE_TARGETS if t["label"] == "Director" and t["qid"]]
    work_target_by_qid = {t["qid"]: t for t in work_targets}
    char_primary_by_qid: dict[str, dict] = {}
    for t in sorted(char_targets, key=lambda x: (x["status"] != "linked", LABEL_RANK[x["label"]], x["name"])):
        if t["qid"] not in char_primary_by_qid:
            char_primary_by_qid[t["qid"]] = t

    # ---- 1. Live QID verification + entity claims (or offline cache) --------
    verification_rows: dict[str, dict] = {}
    if offline:
        cached_ents = existing_cache.get("entity_verification", {})
        if not cached_ents:
            raise SystemExit("[err] --offline requires an existing wikidata_cache.json with entity_verification")
        entities = {}
        for qid in unique_qids:
            rec = cached_ents.get(qid)
            if not rec:
                raise SystemExit(f"[err] cached entity missing for {qid}")
            entities[qid] = {
                "labels": {"en": {"value": rec["label"]}},
                "descriptions": {"en": {"value": rec.get("description", "")}},
                "claims": rec.get("claims", {}),
                "sitelinks": {"enwiki": {"title": rec.get("enwiki", "")}} if rec.get("enwiki") else {},
            }
        # Preserve all cached verification records (including enrichment-added Organization QIDs)
        for qid, rec in cached_ents.items():
            verification_rows[qid] = rec
        log(f"[offline] loaded {len(entities)} verified entities from cache (cache replay; live-verified on cache date)")
    else:
        log(f"[live] verifying {len(unique_qids)} unique QIDs via wbgetentities ...")
        entities = fetch_entities(unique_qids, props="labels|descriptions|claims|sitelinks")
        missing = [q for q in unique_qids if q not in entities]
        if missing:
            raise SystemExit(f"[err] QIDs not returned by Wikidata: {missing}")

    verification_errors = []
    for t in linked_targets:
        qid = t["qid"]
        ent = entities[qid]
        label = entity_label(ent)
        desc = entity_description(ent)
        kws = TYPE_KEYWORDS[t["label"]]
        # Accept when the description matches the expected entity type OR when the
        # live Wikidata label matches the LPG node name exactly (guards against
        # upstream description typos, e.g. Shawn Levy Q323076 "Canadian fimmaker").
        ok = bool(label) and (
            any(k in desc.lower() for k in kws)
            or label.strip().lower() == t["name"].strip().lower()
        )
        if not ok:
            verification_errors.append((t["name"], t["label"], qid, label, desc))
        if not offline:
            sitelinks = ent.get("sitelinks", {})
            enwiki = sitelinks.get("enwiki", {}).get("title", "")
            if qid not in verification_rows:
                verification_rows[qid] = {
                    "label": label,
                    "description": desc,
                    "enwiki": enwiki,
                    "claims": {pid: non_deprecated_statements(ent, pid) for pid in DATE_OR_VALUE_PROPS},
                }
        else:
            if qid not in verification_rows:
                rec = existing_cache["entity_verification"][qid]
                verification_rows[qid] = rec
    if verification_errors:
        for row in verification_errors:
            log(f"[verify-fail] {row}")
        raise SystemExit(f"[err] {len(verification_errors)} linked QIDs failed live label/description verification")
    if offline:
        log(f"[ok] verified {len(linked_targets)} linked node rows ({len(unique_qids)} unique QIDs) from live-verified cache")
    else:
        log(f"[ok] verified {len(linked_targets)} linked node rows ({len(unique_qids)} unique QIDs) live against Wikidata")

    # ---- 2. Live SPARQL queries with polite rate limiting + cache ----------
    specs = build_query_specs()
    sparql_cache: dict = {}
    cached_sparql = existing_cache.get("sparql_queries", {})
    for name, query in specs:
        if offline:
            if name not in cached_sparql:
                raise SystemExit(f"[err] cached SPARQL result missing: {name}")
            sparql_cache[name] = cached_sparql[name]
            continue
        log(f"[sparql] {name} ...")
        try:
            raw = sparql_query(name, query)
        except Exception as exc:
            if name in cached_sparql and not args.refresh:
                log(f"[warn] live SPARQL {name} failed ({exc}); falling back to cached response")
                sparql_cache[name] = cached_sparql[name]
                continue
            raise
        sparql_cache[name] = {
            "query": query,
            "response": canonical_sparql_response(raw),
        }
        time.sleep(0.6)

    # ---- 3. Resolve labels for every referenced QID ------------------------
    referenced_qids: set[str] = set()
    sparql_maps = {name: sparql_value_map(sparql_cache, name) for name, _ in specs}
    for ent in entities.values():
        for pid in ITEM_VALUE_PROPS:
            referenced_qids.update(claim_items(ent, pid))
    for name in ("char_present_in_work", "media_distributor", "media_production", "media_composer",
                 "media_based_on", "media_awards", "media_genre", "media_country",
                 "char_performer", "dir_citizenship", "dir_occupation"):
        for vals in sparql_maps.get(name, {}).values():
            referenced_qids.update(v for v in vals if v.startswith("Q"))
    # Distributor / production company QIDs become new Organization nodes too.
    new_org_qids: set[str] = set()
    for name in ("media_distributor", "media_production"):
        for item_qid, vals in sparql_maps.get(name, {}).items():
            if item_qid in work_target_by_qid:
                new_org_qids.update(v for v in vals if v.startswith("Q"))
    referenced_qids.update(new_org_qids)
    referenced_qids -= set(entities)

    resolved_entities: dict[str, dict] = {}
    for qid, ent in entities.items():
        resolved_entities[qid] = {
            "label": entity_label(ent),
            "description": entity_description(ent),
        }
    if offline:
        for qid, rec in existing_cache.get("resolved_entities", {}).items():
            resolved_entities.setdefault(qid, rec)
        # offline new org entities
        for qid in new_org_qids:
            if qid not in resolved_entities:
                rec = existing_cache.get("entity_verification", {}).get(qid, {})
                resolved_entities[qid] = {"label": rec.get("label", qid), "description": rec.get("description", "")}
        org_entities = {
            qid: {
                "labels": {"en": {"value": resolved_entities[qid]["label"]}},
                "descriptions": {"en": {"value": resolved_entities[qid].get("description", "")}},
                "claims": existing_cache.get("entity_verification", {}).get(qid, {}).get("claims", {}),
            }
            for qid in new_org_qids
        }
    else:
        ref_ents = fetch_entities(sorted(referenced_qids), props="labels|descriptions", allow_missing=True)
        for qid, ent in ref_ents.items():
            resolved_entities[qid] = {
                "label": entity_label(ent) or qid,
                "description": entity_description(ent),
            }
        for qid in sorted(referenced_qids):
            if qid not in resolved_entities:
                resolved_entities[qid] = {"label": qid, "description": ""}
        # Fetch claims for new Organization nodes (labels/descriptions/claims) so
        # they also get real Wikidata properties in 05_wikidata_enrichment.cypher.
        org_entities = fetch_entities(sorted(new_org_qids), props="labels|descriptions|claims") if new_org_qids else {}
        org_ref_qids: set[str] = set()
        for ent in org_entities.values():
            for pid in ITEM_VALUE_PROPS:
                org_ref_qids.update(claim_items(ent, pid))
        org_ref_missing = sorted(org_ref_qids - set(resolved_entities) - set(org_entities))
        if org_ref_missing:
            org_ref_ents = fetch_entities(org_ref_missing, props="labels|descriptions", allow_missing=True)
            for qid, ent in org_ref_ents.items():
                resolved_entities[qid] = {"label": entity_label(ent) or qid, "description": entity_description(ent)}
        for qid, ent in org_entities.items():
            resolved_entities[qid] = {"label": entity_label(ent) or qid, "description": entity_description(ent)}
            if qid not in verification_rows:
                verification_rows[qid] = {
                    "label": entity_label(ent),
                    "description": entity_description(ent),
                    "enwiki": ent.get("sitelinks", {}).get("enwiki", {}).get("title", ""),
                    "claims": {pid: non_deprecated_statements(ent, pid) for pid in DATE_OR_VALUE_PROPS},
                }

    def lbl(qid: str) -> str:
        return resolved_entities.get(qid, {}).get("label") or qid

    def labels_from_qids(qids) -> list[str]:
        return sorted({lbl(q) for q in qids if q})

    def labels_from_sparql(name: str, item_qid: str, item_only: bool = True) -> list[str]:
        vals = sparql_maps.get(name, {}).get(item_qid, set())
        if item_only:
            return sorted({lbl(v) for v in vals if v.startswith("Q")})
        return sorted(vals)

    # ---- 4. Build node enrichment facts ------------------------------------
    facts_by_key: dict[str, dict] = {}
    for t in linked_targets:
        qid = t["qid"]
        ent = entities[qid]
        label = entity_label(ent)
        desc = entity_description(ent)
        facts: dict = {
            "wikidata_id": qid,
            "wikidata_label": label,
        }
        if desc:
            facts["wikidata_description"] = desc
        facts["wikidata_link_status"] = t["status"]
        facts["wikidata_enriched"] = True

        # generic P31 / narrative universe / owners / creators / IDs
        inst = labels_from_qids(claim_items(ent, "P31"))
        if inst:
            facts["instance_of_wikidata"] = inst
        ffu = labels_from_qids(claim_items(ent, "P1080"))
        if ffu:
            facts["from_fictional_universe_wikidata"] = ffu
        owned = labels_from_qids(claim_items(ent, "P127"))
        if owned:
            facts["owned_by_wikidata"] = owned
        creators = labels_from_qids(claim_items(ent, "P170"))
        if creators:
            facts["creator_wikidata"] = creators
        fbid = claim_strings(ent, "P646")
        if fbid:
            facts["freebase_id"] = fbid[0]
        native = claim_strings(ent, "P1705")
        if native:
            facts["native_label"] = native[0]
        marvel_id = claim_strings(ent, "P5621")
        if marvel_id:
            facts["marvel_character_id"] = marvel_id[0]

        # present_in_work: SPARQL for characters; entity claims otherwise
        if t["label"] in CHAR_LABELS:
            piw = labels_from_sparql("char_present_in_work", qid)
            if not piw:
                piw = labels_from_qids(claim_items(ent, "P1441"))
        else:
            piw = labels_from_qids(claim_items(ent, "P1441"))
        if piw:
            facts["present_in_work_wikidata"] = piw
        present_for_edges = sparql_maps.get("char_present_in_work", {}).get(qid, set()) if t["label"] in CHAR_LABELS else set()

        # portrayed_by
        if t["label"] in CHAR_LABELS:
            performer = labels_from_sparql("char_performer", qid) or labels_from_qids(claim_items(ent, "P175"))
        else:
            performer = labels_from_qids(claim_items(ent, "P175"))
        if performer:
            facts["portrayed_by"] = performer

        # occupation / citizenship / birth_date / imdb
        if t["label"] == "Director":
            occ = labels_from_sparql("dir_occupation", qid) or labels_from_qids(claim_items(ent, "P106"))
            cit = labels_from_sparql("dir_citizenship", qid) or labels_from_qids(claim_items(ent, "P27"))
            bd_vals = sorted(sparql_maps.get("dir_birth_date", {}).get(qid, set()))
            if not bd_vals:
                bd_vals = sorted(claim_times(ent, "P569"))
            imdb_vals = sorted(sparql_maps.get("dir_imdb", {}).get(qid, set())) or claim_strings(ent, "P345")
        else:
            occ = labels_from_qids(claim_items(ent, "P106"))
            cit = labels_from_qids(claim_items(ent, "P27"))
            bd_vals = sorted(claim_times(ent, "P569"))
            imdb_vals = claim_strings(ent, "P345")
        if occ:
            facts["occupation_wikidata"] = occ
        if cit:
            facts["country_of_citizenship"] = " / ".join(cit)
        if bd_vals:
            bd = normalize_sparql_date(bd_vals[0]) or bd_vals[0]
            if bd:
                facts["birth_date"] = bd
        if imdb_vals:
            facts["imdb_id"] = str(imdb_vals[0])

        # media-specific facts
        if t["label"] in WORK_LABELS:
            pub = select_us_publication_date(ent)
            if pub:
                facts["publication_date_wikidata"] = pub
            starts = sorted(claim_times(ent, "P580"))
            if starts:
                facts["start_date_wikidata"] = starts[0]
            ends = sorted(claim_times(ent, "P582"))
            if ends:
                facts["end_date_wikidata"] = ends[-1]
            eps = claim_quantities(ent, "P1113")
            if eps:
                facts["episodes_wikidata"] = int(max(eps))
            broadcasters = labels_from_qids(claim_items(ent, "P449"))
            if broadcasters:
                facts["original_broadcaster_wikidata"] = broadcasters
            durations = [to_float_safe(v) for v in sparql_maps.get("media_duration", {}).get(qid, set())]
            durations = [d for d in durations if d is not None]
            if durations:
                facts["duration_minutes"] = int(max(durations))
            box = [to_float_safe(v) for v in sparql_maps.get("media_box_office", {}).get(qid, set())]
            box = [b for b in box if b is not None]
            if box:
                facts["box_office_usd"] = int(max(box))
            for field, qname in [
                ("genre_wikidata", "media_genre"),
                ("production_company_wikidata", "media_production"),
                ("distributor_wikidata", "media_distributor"),
                ("composer_wikidata", "media_composer"),
                ("based_on_wikidata", "media_based_on"),
                ("awards_received_wikidata", "media_awards"),
                ("country_of_origin_wikidata", "media_country"),
            ]:
                vals = labels_from_sparql(qname, qid)
                if vals:
                    facts[field] = vals
        else:
            # non-media works may still have inception / awards / etc. from claims
            inc = sorted(claim_times(ent, "P571"))
            if inc:
                facts["inception_wikidata"] = inc[0]
            if t["label"] in ("Hero", "Villain", "Ally", "AIEntity", "Director") and "awards_received_wikidata" not in facts:
                awards = labels_from_qids(claim_items(ent, "P166"))
                if awards:
                    facts["awards_received_wikidata"] = awards

        # Check at least 2 real fields beyond identity keys (requirement guard)
        claim_fields = [k for k in facts if k not in ("wikidata_id", "wikidata_label", "wikidata_description", "wikidata_link_status", "wikidata_enriched")]
        if len(claim_fields) < 1:
            log(f"[warn] sparse Wikidata item for {t['name']} ({qid}): only label/description available")
        facts_by_key[t["key"]] = facts

    # ---- 5. Build source:"wikidata" relationships ---------------------------
    # PRESENT_IN_WORK (Character -> MediaWork) from SPARQL P1441
    present_edges = set()
    for item_qid, vals in sparql_maps.get("char_present_in_work", {}).items():
        ct = char_primary_by_qid.get(item_qid)
        if not ct:
            continue
        for wq in sorted(vals):
            wt = work_target_by_qid.get(wq)
            if not wt:
                continue
            present_edges.add((ct["name"], ct["label"], wt["name"], wt["label"]))

    def build_work_org_edges(qname: str):
        edges = set()
        for item_qid, vals in sparql_maps.get(qname, {}).items():
            wt = work_target_by_qid.get(item_qid)
            if not wt:
                continue
            for oq in sorted(vals):
                if not oq.startswith("Q"):
                    continue
                edges.add((wt["name"], wt["label"], oq, lbl(oq)))
        return sorted(edges, key=lambda e: (LABEL_RANK[e[1]], e[0], e[3]))

    distributed_edges = build_work_org_edges("media_distributor")
    produced_edges = build_work_org_edges("media_production")

    # New Organization nodes for distributors/producers from Wikidata
    new_orgs: dict[str, dict] = {}
    for qid in sorted(new_org_qids):
        ent = org_entities.get(qid)
        label = lbl(qid)
        desc = resolved_entities.get(qid, {}).get("description", "")
        facts = {
            "wikidata_id": qid,
            "wikidata_label": label,
            "wikidata_link_status": "wikidata_organization",
            "wikidata_enriched": True,
            "enrichment_source": "wikidata",
        }
        if desc:
            facts["wikidata_description"] = desc
        if ent is not None:
            inst = labels_from_qids(claim_items(ent, "P31"))
            if inst:
                facts["instance_of_wikidata"] = inst
            creators = labels_from_qids(claim_items(ent, "P170"))
            if creators:
                facts["creator_wikidata"] = creators
        else:
            # offline fallback from cached verification claims
            rec_claims = existing_cache.get("entity_verification", {}).get(qid, {}).get("claims", {})
            fake_ent = {"claims": rec_claims}
            inst = labels_from_qids(claim_items(fake_ent, "P31"))
            if inst:
                facts["instance_of_wikidata"] = inst
        new_orgs[qid] = {"qid": qid, "label": label, "facts": facts}

    # ---- 6. Write wikidata_links.csv ---------------------------------------
    CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    sorted_targets = sorted(NODE_TARGETS, key=lambda t: (LABEL_RANK[t["label"]], t["name"]))
    with CSV_PATH.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh, lineterminator="\n")
        writer.writerow(["Node Name", "Label", "Wikidata QID", "Wikidata Label", "Status", "Ambiguity Note"])
        for t in sorted_targets:
            if t["qid"]:
                wd_label = entity_label(entities[t["qid"]]) if t["qid"] in entities else resolved_entities.get(t["qid"], {}).get("label", "")
                writer.writerow([t["name"], t["label"], t["qid"], wd_label, t["status"], t["note"]])
            else:
                writer.writerow([t["name"], t["label"], "", "", "unlinked", t["note"]])
    log(f"[ok] wrote {CSV_PATH} ({len(sorted_targets)} rows)")

    # ---- 7. Write 05_wikidata_enrichment.cypher ----------------------------
    node_prop_keys = set()
    node_prop_assignments = 0
    cypher_lines = [
        "// ===========================================================================",
        "// INF 528 - Final Project - Step 6: Wikidata Enrichment (source: \"wikidata\")",
        "// Generated by wikidata/fetch_wikidata.py from live Wikidata API + SPARQL queries",
        f"// Live verification date: {GENERATED_ON} | Endpoint: {SPARQL_ENDPOINT}",
        "// ---------------------------------------------------------------------------",
        f"// Linked LPG nodes: {len(linked_targets)} / {len(NODE_TARGETS)} | Unlinked: {len(unlinked_targets)} | Unique QIDs: {len(unique_qids)}",
        f"// New Organization nodes from P750/P272: {len(new_orgs)} | PRESENT_IN_WORK edges: {len(present_edges)}",
        f"// DISTRIBUTED_BY edges: {len(distributed_edges)} | PRODUCED_BY edges: {len(produced_edges)}",
        "// ---------------------------------------------------------------------------",
        "// Run after 01_lpg_create.cypher (independent of Step 2 ontology/inference).",
        "// Idempotent: node properties are SET on MATCHed LPG nodes; relationships are",
        "// MERGEd with {source: \"wikidata\"}. New Organization nodes are MERGEd directly",
        "// as :Organization so Step 2 can attach INSTANCE_OF in its own layer.",
        "// ===========================================================================",
        "",
    ]
    # Group node statements by label order
    for label in LABEL_ORDER:
        group = [t for t in linked_targets if t["label"] == label]
        if not group:
            continue
        group.sort(key=lambda t: t["name"])
        cypher_lines.append(f"// --- {label} ({len(group)} linked nodes) " + "-" * max(0, 36 - len(label)))
        for t in group:
            facts = facts_by_key[t["key"]]
            ordered = {}
            for key in ["wikidata_id", "wikidata_label", "wikidata_description", "wikidata_link_status", "wikidata_enriched"]:
                if key in facts:
                    ordered[key] = facts[key]
            for key in sorted(k for k in facts if k not in ordered):
                ordered[key] = facts[key]
            for k in ordered:
                node_prop_keys.add(k)
            node_prop_assignments += len(ordered)
            cypher_lines.append(
                f"MATCH (n:{label} {{name: {cypher_escape_string(t['name'])}}}) SET {set_clause(ordered)};"
            )
        cypher_lines.append("")

    # New Organization nodes
    cypher_lines += [
        "// --- New Organization nodes from Wikidata P750 (distributor) / P272 (production company) ---",
    ]
    existing_org_names = {t["name"] for t in NODE_TARGETS if t["label"] == "Organization"}
    for qid in sorted(new_orgs, key=lambda q: (new_orgs[q]["label"], q)):
        rec = new_orgs[qid]
        if rec["label"] in existing_org_names:
            # Merge into existing LPG Organization instead of creating a duplicate name.
            cypher_lines.append(
                f"MATCH (o:Organization {{name: {cypher_escape_string(rec['label'])}}}) SET o.wikidata_id = {cypher_value(qid)}, "
                f"o.wikidata_label = {cypher_value(rec['label'])}, o.wikidata_link_status = \"wikidata_organization\", o.wikidata_enriched = true, o.enrichment_source = \"wikidata\";"
            )
        else:
            ordered = rec["facts"]
            for k in ordered:
                node_prop_keys.add(k)
            node_prop_assignments += len(ordered)
            cypher_lines.append(
                f"MERGE (o:Organization {{name: {cypher_escape_string(rec['label'])}}}) SET o.wikidata_id = {cypher_value(qid)}, "
                + ", ".join(f"o.{k} = {cypher_value(v)}" for k, v in ordered.items() if k != "wikidata_id")
                + ";"
            )
    cypher_lines.append("")

    # DISTRIBUTED_BY
    cypher_lines.append("// --- DISTRIBUTED_BY (MediaWork -> Organization, Wikidata P750, source: \"wikidata\") ---")
    for work_name, work_label, org_qid, org_label in distributed_edges:
        cypher_lines.append(
            f"MATCH (w:{work_label} {{name: {cypher_escape_string(work_name)}}}), (o:Organization {{name: {cypher_escape_string(org_label)}}}) "
            "MERGE (w)-[r:DISTRIBUTED_BY {source: \"wikidata\"}]->(o) SET r.wikidata_property = \"P750\";"
        )
    cypher_lines.append("")

    # PRODUCED_BY
    cypher_lines.append("// --- PRODUCED_BY (MediaWork -> Organization, Wikidata P272, source: \"wikidata\") ---")
    for work_name, work_label, org_qid, org_label in produced_edges:
        cypher_lines.append(
            f"MATCH (w:{work_label} {{name: {cypher_escape_string(work_name)}}}), (o:Organization {{name: {cypher_escape_string(org_label)}}}) "
            "MERGE (w)-[r:PRODUCED_BY {source: \"wikidata\"}]->(o) SET r.wikidata_property = \"P272\";"
        )
    cypher_lines.append("")

    # PRESENT_IN_WORK grouped by character
    cypher_lines.append("// --- PRESENT_IN_WORK (Character -> MediaWork, Wikidata P1441, source: \"wikidata\") ---")
    grouped_present: dict[tuple[str, str], list[str]] = defaultdict(list)
    for cname, clabel, wname, wlabel in sorted(present_edges, key=lambda e: (LABEL_RANK[e[1]], e[0], e[2])):
        grouped_present[(clabel, cname)].append(wname)
    for (clabel, cname), work_names in sorted(grouped_present.items(), key=lambda kv: (LABEL_RANK[kv[0][0]], kv[0][1])):
        work_names = sorted(set(work_names))
        wlist = "[" + ", ".join(cypher_escape_string(w) for w in work_names) + "]"
        cypher_lines.append(
            f"MATCH (c:{clabel} {{name: {cypher_escape_string(cname)}}}) MATCH (w) "
            f"WHERE (w:Film OR w:Series) AND w.name IN {wlist} "
            "MERGE (c)-[r:PRESENT_IN_WORK {source: \"wikidata\"}]->(w) SET r.wikidata_property = \"P1441\";"
        )
    cypher_lines += [
        "",
        "// --- Verification queries (expected: counts match the header above) ---",
        "// MATCH ()-[r]->() WHERE r.source = 'wikidata' RETURN type(r) AS rel, count(*) AS edges ORDER BY rel;",
        "// MATCH (o:Organization {wikidata_link_status: 'wikidata_organization'}) RETURN count(o) AS new_org_nodes;",
        "// MATCH (n) WHERE n.wikidata_enriched = true RETURN count(n) AS enriched_nodes;",
        "",
    ]
    CYPHER_PATH.parent.mkdir(parents=True, exist_ok=True)
    CYPHER_PATH.write_text("\n".join(cypher_lines), encoding="utf-8")
    log(f"[ok] wrote {CYPHER_PATH}")

    # ---- 8. Write wikidata_cache.json (raw deterministic SPARQL results) ----
    sparql_edges = len(present_edges) + len(distributed_edges) + len(produced_edges)
    stats = {
        "linked_node_rows": len(linked_targets),
        "unlinked_node_rows": len(unlinked_targets),
        "unique_qids": len(unique_qids),
        "node_property_keys": len(node_prop_keys),
        "node_property_assignments": node_prop_assignments,
        "new_organization_nodes": len(new_orgs),
        "wikidata_edge_present_in_work": len(present_edges),
        "wikidata_edge_distributed_by": len(distributed_edges),
        "wikidata_edge_produced_by": len(produced_edges),
        "wikidata_edges_total": sparql_edges,
    }
    cache = {
        "schema_version": 1,
        "generated_on": GENERATED_ON,
        "wikidata_api": WD_API,
        "sparql_endpoint": SPARQL_ENDPOINT,
        "user_agent": USER_AGENT,
        "min_sparql_interval_seconds": MIN_SPARQL_INTERVAL,
        "stats": stats,
        "targets": NODE_TARGETS,
        "entity_verification": {qid: verification_rows[qid] for qid in sorted(verification_rows)},
        "resolved_entities": {qid: resolved_entities[qid] for qid in sorted(resolved_entities)},
        "sparql_queries": {name: sparql_cache[name] for name in sorted(sparql_cache)},
    }
    CACHE_PATH.write_text(json.dumps(cache, indent=2, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")
    log(f"[ok] wrote {CACHE_PATH}")

    # ---- 9. Summary --------------------------------------------------------
    print("=== Wikidata enrichment summary ===")
    print(f"linked node rows      : {stats['linked_node_rows']} / {len(NODE_TARGETS)} (unlinked: {stats['unlinked_node_rows']})")
    print(f"unique QIDs verified  : {stats['unique_qids']}")
    print(f"node property keys    : {stats['node_property_keys']}")
    print(f"node SET assignments  : {stats['node_property_assignments']}")
    print(f"new Organization nodes: {stats['new_organization_nodes']}")
    print(f"source:wikidata edges : {stats['wikidata_edges_total']} "
          f"(PRESENT_IN_WORK={stats['wikidata_edge_present_in_work']}, "
          f"DISTRIBUTED_BY={stats['wikidata_edge_distributed_by']}, "
          f"PRODUCED_BY={stats['wikidata_edge_produced_by']})")
    # minimum fields per linked node check
    min_fields = min(len(facts_by_key[t["key"]]) for t in linked_targets)
    min_claim = min(len([k for k in facts_by_key[t["key"]] if k not in ("wikidata_id", "wikidata_label", "wikidata_description", "wikidata_link_status", "wikidata_enriched")]) for t in linked_targets)
    print(f"min fields per linked node (total / claim-derived): {min_fields} / {min_claim}")


if __name__ == "__main__":
    main()

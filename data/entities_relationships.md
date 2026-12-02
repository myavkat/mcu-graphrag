# Task 1: Flat Entity and Relationship List (MCU Phase 1)

Extracted from the 5 Wikipedia pages indexed in [source_text.md](source_text.md).

## Entities (45 Nodes)

### Films (6)
- `Iron Man` (release_year: 2008, us_release_date: 2008-05-02, distributor: Paramount Pictures)
- `The Incredible Hulk` (release_year: 2008, us_release_date: 2008-06-13, distributor: Universal Pictures)
- `Iron Man 2` (release_year: 2010, us_release_date: 2010-05-07, distributor: Paramount Pictures)
- `Thor` (release_year: 2011, us_release_date: 2011-05-06, distributor: Paramount Pictures)
- `Captain America: The First Avenger` (release_year: 2011, us_release_date: 2011-07-22, distributor: Paramount Pictures)
- `The Avengers` (release_year: 2012, us_release_date: 2012-05-04, distributor: Walt Disney Studios Motion Pictures)

### Heroes (8)
- `Tony Stark` (alias: Iron Man, actor: Robert Downey Jr.)
- `Bruce Banner` (alias: Hulk, actor: Edward Norton / Mark Ruffalo)
- `Thor` (alias: Thor, actor: Chris Hemsworth, origin: Asgard)
- `Steve Rogers` (alias: Captain America, actor: Chris Evans)
- `Natasha Romanoff` (alias: Black Widow, actor: Scarlett Johansson)
- `Clint Barton` (alias: Hawkeye, actor: Jeremy Renner)
- `Nick Fury` (alias: Director Fury, actor: Samuel L. Jackson)
- `Phil Coulson` (alias: Agent Coulson, actor: Clark Gregg)

### Allies (7)
- `Pepper Potts` (role: Personal assistant, actor: Gwyneth Paltrow)
- `Howard Stark` (role: Engineer / Industrialist, actor: Dominic Cooper)
- `Peggy Carter` (role: MI6 Agent, actor: Hayley Atwell)
- `Bucky Barnes` (role: Soldier, actor: Sebastian Stan)
- `Odin` (role: King of Asgard, origin: Asgard, actor: Anthony Hopkins)
- `Jane Foster` (role: Astrophysicist, actor: Natalie Portman)
- `Erik Selvig` (role: Astrophysicist, actor: Stellan Skarsgard)

### Villains (7)
- `Obadiah Stane` (role: Stark Industries Manager, actor: Jeff Bridges)
- `Ivan Vanko` (role: Russian scientist)
- `Loki` (origin: Asgard, actor: Tom Hiddleston)
- `Laufey` (role: Frost Giant Leader, origin: Jotunheim)
- `Red Skull` (real_name: Johann Schmidt, actor: Hugo Weaving)
- `Arnim Zola` (role: Hydra Scientist, actor: Toby Jones)
- `Thanos` (role: Supervillain, actor: Damion Poitier)

### Directors (5)
- `Jon Favreau`
- `Louis Leterrier`
- `Kenneth Branagh`
- `Joe Johnston`
- `Joss Whedon`

### Organizations (7)
- `Avengers` (type: Superhero Team)
- `S.H.I.E.L.D.` (type: Intelligence Agency)
- `Stark Industries` (type: Defense Contractor)
- `Ten Rings` (type: Terrorist Group)
- `Hydra` (type: Nazi Science Division)
- `Howling Commandos` (type: Military Unit)
- `Chitauri` (type: Extraterrestrial Army)

### Artifacts (5)
- `Arc Reactor` (type: Power Generator)
- `Mjolnir` (type: Hammer)
- `Tesseract` (type: Cosmic Artifact)
- `Vibranium Shield` (type: Shield)
- `Loki's Scepter` (type: Weapon)

---

## Relationships (91 Edges)

### Film Direction (`DIRECTED`, 6)
- Jon Favreau -- DIRECTED --> Iron Man
- Louis Leterrier -- DIRECTED --> The Incredible Hulk
- Jon Favreau -- DIRECTED --> Iron Man 2
- Kenneth Branagh -- DIRECTED --> Thor
- Joe Johnston -- DIRECTED --> Captain America: The First Avenger
- Joss Whedon -- DIRECTED --> The Avengers

### Film Appearances (`APPEARED_IN`, 41)
- Tony Stark -- APPEARED_IN (role: Lead) --> Iron Man
- Pepper Potts -- APPEARED_IN (role: Supporting) --> Iron Man
- Obadiah Stane -- APPEARED_IN (role: Antagonist) --> Iron Man
- Phil Coulson -- APPEARED_IN (role: Supporting) --> Iron Man
- Nick Fury -- APPEARED_IN (role: Post-credits) --> Iron Man
- Bruce Banner -- APPEARED_IN (role: Lead) --> The Incredible Hulk
- Tony Stark -- APPEARED_IN (role: Cameo) --> The Incredible Hulk
- Tony Stark -- APPEARED_IN (role: Lead) --> Iron Man 2
- Pepper Potts -- APPEARED_IN (role: Supporting) --> Iron Man 2
- Natasha Romanoff -- APPEARED_IN (role: Supporting) --> Iron Man 2
- Nick Fury -- APPEARED_IN (role: Supporting) --> Iron Man 2
- Phil Coulson -- APPEARED_IN (role: Supporting) --> Iron Man 2
- Ivan Vanko -- APPEARED_IN (role: Antagonist) --> Iron Man 2
- Thor -- APPEARED_IN (role: Lead) --> Thor
- Loki -- APPEARED_IN (role: Antagonist) --> Thor
- Odin -- APPEARED_IN (role: Supporting) --> Thor
- Jane Foster -- APPEARED_IN (role: Supporting) --> Thor
- Erik Selvig -- APPEARED_IN (role: Supporting) --> Thor
- Laufey -- APPEARED_IN (role: Antagonist) --> Thor
- Phil Coulson -- APPEARED_IN (role: Supporting) --> Thor
- Clint Barton -- APPEARED_IN (role: Cameo) --> Thor
- Nick Fury -- APPEARED_IN (role: Post-credits) --> Thor
- Steve Rogers -- APPEARED_IN (role: Lead) --> Captain America: The First Avenger
- Peggy Carter -- APPEARED_IN (role: Supporting) --> Captain America: The First Avenger
- Bucky Barnes -- APPEARED_IN (role: Supporting) --> Captain America: The First Avenger
- Howard Stark -- APPEARED_IN (role: Supporting) --> Captain America: The First Avenger
- Red Skull -- APPEARED_IN (role: Antagonist) --> Captain America: The First Avenger
- Arnim Zola -- APPEARED_IN (role: Antagonist) --> Captain America: The First Avenger
- Nick Fury -- APPEARED_IN (role: Cameo) --> Captain America: The First Avenger
- Tony Stark -- APPEARED_IN (role: Lead) --> The Avengers
- Bruce Banner -- APPEARED_IN (role: Lead) --> The Avengers
- Thor -- APPEARED_IN (role: Lead) --> The Avengers
- Steve Rogers -- APPEARED_IN (role: Lead) --> The Avengers
- Natasha Romanoff -- APPEARED_IN (role: Lead) --> The Avengers
- Clint Barton -- APPEARED_IN (role: Lead) --> The Avengers
- Nick Fury -- APPEARED_IN (role: Supporting) --> The Avengers
- Phil Coulson -- APPEARED_IN (role: Supporting) --> The Avengers
- Pepper Potts -- APPEARED_IN (role: Supporting) --> The Avengers
- Erik Selvig -- APPEARED_IN (role: Supporting) --> The Avengers
- Loki -- APPEARED_IN (role: Antagonist) --> The Avengers
- Thanos -- APPEARED_IN (role: Mid-credits) --> The Avengers

### Organization Membership (`MEMBER_OF`, 18)
- Tony Stark -- MEMBER_OF --> Avengers
- Bruce Banner -- MEMBER_OF --> Avengers
- Thor -- MEMBER_OF --> Avengers
- Steve Rogers -- MEMBER_OF --> Avengers
- Natasha Romanoff -- MEMBER_OF --> Avengers
- Clint Barton -- MEMBER_OF --> Avengers
- Nick Fury -- MEMBER_OF --> S.H.I.E.L.D.
- Phil Coulson -- MEMBER_OF --> S.H.I.E.L.D.
- Natasha Romanoff -- MEMBER_OF --> S.H.I.E.L.D.
- Clint Barton -- MEMBER_OF --> S.H.I.E.L.D.
- Tony Stark -- MEMBER_OF --> Stark Industries
- Obadiah Stane -- MEMBER_OF --> Stark Industries
- Pepper Potts -- MEMBER_OF --> Stark Industries
- Howard Stark -- MEMBER_OF --> Stark Industries
- Red Skull -- MEMBER_OF --> Hydra
- Arnim Zola -- MEMBER_OF --> Hydra
- Steve Rogers -- MEMBER_OF --> Howling Commandos
- Bucky Barnes -- MEMBER_OF --> Howling Commandos

### Family, Conflict & Plot Relations (11)
- Howard Stark -- PARENT_OF --> Tony Stark
- Odin -- PARENT_OF --> Thor
- Laufey -- PARENT_OF --> Loki
- Thor -- BROTHER_OF --> Loki
- Loki -- BROTHER_OF --> Thor
- Tony Stark -- FOUGHT --> Obadiah Stane
- Thor -- FOUGHT --> Loki
- Steve Rogers -- FOUGHT --> Red Skull
- Loki -- KILLED --> Laufey
- Loki -- KILLED --> Phil Coulson
- Loki -- ALLIED_WITH --> Chitauri

### Artifact Relations (15)
- Tony Stark -- CREATED --> Arc Reactor
- Howard Stark -- CREATED --> Vibranium Shield
- Thor -- WIELDS --> Mjolnir
- Steve Rogers -- WIELDS --> Vibranium Shield
- Loki -- WIELDS --> Loki's Scepter
- Red Skull -- STOLE --> Tesseract
- Loki -- STOLE --> Tesseract
- Arc Reactor -- FEATURED_IN --> Iron Man
- Mjolnir -- FEATURED_IN --> Iron Man 2
- Mjolnir -- FEATURED_IN --> Thor
- Tesseract -- FEATURED_IN --> Thor
- Tesseract -- FEATURED_IN --> Captain America: The First Avenger
- Tesseract -- FEATURED_IN --> The Avengers
- Vibranium Shield -- FEATURED_IN --> Captain America: The First Avenger
- Loki's Scepter -- FEATURED_IN --> The Avengers

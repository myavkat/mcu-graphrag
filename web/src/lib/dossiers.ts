import {
  isDeadpoolLabel,
  makeNodeSlug,
  type DossierProfile,
  type EntityLabel,
  type GraphNode,
  type NewsItem,
} from './types';

export interface StaticNodeEntry {
  slug: string;
  name: string;
  label: EntityLabel;
  properties: Record<string, string | number | boolean | null>;
}

export const ALL_NODES: StaticNodeEntry[] = [
  // Films (6 - Deadpool Red)
  { slug: 'iron-man', name: 'Iron Man', label: 'Film', properties: { name: 'Iron Man', release_year: 2008, us_release_date: '2008-05-02', distributor: 'Paramount Pictures' } },
  { slug: 'the-incredible-hulk', name: 'The Incredible Hulk', label: 'Film', properties: { name: 'The Incredible Hulk', release_year: 2008, us_release_date: '2008-06-13', distributor: 'Universal Pictures' } },
  { slug: 'iron-man-2', name: 'Iron Man 2', label: 'Film', properties: { name: 'Iron Man 2', release_year: 2010, us_release_date: '2010-05-07', distributor: 'Paramount Pictures' } },
  { slug: 'thor-film', name: 'Thor', label: 'Film', properties: { name: 'Thor', release_year: 2011, us_release_date: '2011-05-06', distributor: 'Paramount Pictures' } },
  { slug: 'captain-america-the-first-avenger', name: 'Captain America: The First Avenger', label: 'Film', properties: { name: 'Captain America: The First Avenger', release_year: 2011, us_release_date: '2011-07-22', distributor: 'Paramount Pictures' } },
  { slug: 'the-avengers', name: 'The Avengers', label: 'Film', properties: { name: 'The Avengers', release_year: 2012, us_release_date: '2012-05-04', distributor: 'Walt Disney Studios Motion Pictures' } },

  // Heroes (8 - S.H.I.E.L.D. Blue)
  { slug: 'tony-stark', name: 'Tony Stark', label: 'Hero', properties: { name: 'Tony Stark', alias: 'Iron Man', actor: 'Robert Downey Jr.' } },
  { slug: 'bruce-banner', name: 'Bruce Banner', label: 'Hero', properties: { name: 'Bruce Banner', alias: 'Hulk', actor: 'Edward Norton / Mark Ruffalo' } },
  { slug: 'thor-hero', name: 'Thor', label: 'Hero', properties: { name: 'Thor', alias: 'Thor', actor: 'Chris Hemsworth', origin: 'Asgard' } },
  { slug: 'steve-rogers', name: 'Steve Rogers', label: 'Hero', properties: { name: 'Steve Rogers', alias: 'Captain America', actor: 'Chris Evans' } },
  { slug: 'natasha-romanoff', name: 'Natasha Romanoff', label: 'Hero', properties: { name: 'Natasha Romanoff', alias: 'Black Widow', actor: 'Scarlett Johansson' } },
  { slug: 'clint-barton', name: 'Clint Barton', label: 'Hero', properties: { name: 'Clint Barton', alias: 'Hawkeye', actor: 'Jeremy Renner' } },
  { slug: 'nick-fury', name: 'Nick Fury', label: 'Hero', properties: { name: 'Nick Fury', alias: 'Director Fury', actor: 'Samuel L. Jackson' } },
  { slug: 'phil-coulson', name: 'Phil Coulson', label: 'Hero', properties: { name: 'Phil Coulson', alias: 'Agent Coulson', actor: 'Clark Gregg' } },

  // Allies (7 - S.H.I.E.L.D. Blue)
  { slug: 'pepper-potts', name: 'Pepper Potts', label: 'Ally', properties: { name: 'Pepper Potts', role: 'Personal assistant', actor: 'Gwyneth Paltrow' } },
  { slug: 'howard-stark', name: 'Howard Stark', label: 'Ally', properties: { name: 'Howard Stark', role: 'Engineer / Industrialist', actor: 'Dominic Cooper' } },
  { slug: 'peggy-carter', name: 'Peggy Carter', label: 'Ally', properties: { name: 'Peggy Carter', role: 'MI6 Agent', actor: 'Hayley Atwell' } },
  { slug: 'bucky-barnes', name: 'Bucky Barnes', label: 'Ally', properties: { name: 'Bucky Barnes', role: 'Soldier', actor: 'Sebastian Stan' } },
  { slug: 'odin', name: 'Odin', label: 'Ally', properties: { name: 'Odin', role: 'King of Asgard', origin: 'Asgard', actor: 'Anthony Hopkins' } },
  { slug: 'jane-foster', name: 'Jane Foster', label: 'Ally', properties: { name: 'Jane Foster', role: 'Astrophysicist', actor: 'Natalie Portman' } },
  { slug: 'erik-selvig', name: 'Erik Selvig', label: 'Ally', properties: { name: 'Erik Selvig', role: 'Astrophysicist', actor: 'Stellan Skarsgard' } },

  // Villains (7 - S.H.I.E.L.D. Blue)
  { slug: 'obadiah-stane', name: 'Obadiah Stane', label: 'Villain', properties: { name: 'Obadiah Stane', role: 'Stark Industries Manager', actor: 'Jeff Bridges' } },
  { slug: 'ivan-vanko', name: 'Ivan Vanko', label: 'Villain', properties: { name: 'Ivan Vanko', role: 'Russian scientist' } },
  { slug: 'loki', name: 'Loki', label: 'Villain', properties: { name: 'Loki', origin: 'Asgard', actor: 'Tom Hiddleston' } },
  { slug: 'laufey', name: 'Laufey', label: 'Villain', properties: { name: 'Laufey', role: 'Frost Giant Leader', origin: 'Jotunheim' } },
  { slug: 'red-skull', name: 'Red Skull', label: 'Villain', properties: { name: 'Red Skull', real_name: 'Johann Schmidt', actor: 'Hugo Weaving' } },
  { slug: 'arnim-zola', name: 'Arnim Zola', label: 'Villain', properties: { name: 'Arnim Zola', role: 'Hydra Scientist', actor: 'Toby Jones' } },
  { slug: 'thanos', name: 'Thanos', label: 'Villain', properties: { name: 'Thanos', role: 'Supervillain', actor: 'Damion Poitier' } },

  // Directors (5 - Deadpool Red)
  { slug: 'jon-favreau', name: 'Jon Favreau', label: 'Director', properties: { name: 'Jon Favreau' } },
  { slug: 'louis-leterrier', name: 'Louis Leterrier', label: 'Director', properties: { name: 'Louis Leterrier' } },
  { slug: 'kenneth-branagh', name: 'Kenneth Branagh', label: 'Director', properties: { name: 'Kenneth Branagh' } },
  { slug: 'joe-johnston', name: 'Joe Johnston', label: 'Director', properties: { name: 'Joe Johnston' } },
  { slug: 'joss-whedon', name: 'Joss Whedon', label: 'Director', properties: { name: 'Joss Whedon' } },

  // Organizations (7 - S.H.I.E.L.D. Blue)
  { slug: 'avengers', name: 'Avengers', label: 'Organization', properties: { name: 'Avengers', type: 'Superhero Team' } },
  { slug: 's-h-i-e-l-d', name: 'S.H.I.E.L.D.', label: 'Organization', properties: { name: 'S.H.I.E.L.D.', type: 'Intelligence Agency' } },
  { slug: 'stark-industries', name: 'Stark Industries', label: 'Organization', properties: { name: 'Stark Industries', type: 'Defense Contractor' } },
  { slug: 'ten-rings', name: 'Ten Rings', label: 'Organization', properties: { name: 'Ten Rings', type: 'Terrorist Group' } },
  { slug: 'hydra', name: 'Hydra', label: 'Organization', properties: { name: 'Hydra', type: 'Nazi Science Division' } },
  { slug: 'howling-commandos', name: 'Howling Commandos', label: 'Organization', properties: { name: 'Howling Commandos', type: 'Military Unit' } },
  { slug: 'chitauri', name: 'Chitauri', label: 'Organization', properties: { name: 'Chitauri', type: 'Extraterrestrial Army' } },

  // Artifacts (5 - S.H.I.E.L.D. Blue)
  { slug: 'arc-reactor', name: 'Arc Reactor', label: 'Artifact', properties: { name: 'Arc Reactor', type: 'Power Generator' } },
  { slug: 'mjolnir', name: 'Mjolnir', label: 'Artifact', properties: { name: 'Mjolnir', type: 'Hammer' } },
  { slug: 'tesseract', name: 'Tesseract', label: 'Artifact', properties: { name: 'Tesseract', type: 'Cosmic Artifact' } },
  { slug: 'vibranium-shield', name: 'Vibranium Shield', label: 'Artifact', properties: { name: 'Vibranium Shield', type: 'Shield' } },
  { slug: 'loki-s-scepter', name: "Loki's Scepter", label: 'Artifact', properties: { name: "Loki's Scepter", type: 'Weapon' } },
];

export const NODE_BY_SLUG = new Map<string, StaticNodeEntry>(
  ALL_NODES.map((n) => [n.slug, n])
);

export function toGraphNode(entry: StaticNodeEntry): GraphNode {
  return {
    id: entry.slug,
    slug: entry.slug,
    name: entry.name,
    label: entry.label,
    labels: [entry.label],
    properties: entry.properties,
    isDeadpool: isDeadpoolLabel(entry.label),
    image: `/images/nodes/${entry.slug}.jpg`,
  };
}

const CUSTOM_SUMMARIES: Record<
  string,
  {
    statusBadge: string;
    clearance: string;
    division: string;
    summary: string;
    tacticalNotes: string[];
    deadpoolWarning?: string;
  }
> = {
  'tony-stark': {
    statusBadge: 'ACTIVE // CONSULTANT',
    clearance: 'LEVEL 8 // AVENGERS INITIATIVE',
    division: 'AVENGERS / STARK INDUSTRIES',
    summary:
      'Genius industrialist, engineer, and creator of the miniaturized Arc Reactor and Iron Man powered armor. Initially evaluated as volatile for the Avengers Initiative, Stark proved decisive during the Battle of New York by redirecting a nuclear warhead through the Chitauri portal.',
    tacticalNotes: [
      'Designed and built the Mark I-VII powered exoskeletons powered by Arc Reactor technology.',
      'Neutralized Obadiah Stane at Stark Industries and Ivan Vanko at the Stark Expo.',
      'Maintains private AI infrastructure (J.A.R.V.I.S.) with unauthorized intrusion capabilities.',
    ],
  },
  'bruce-banner': {
    statusBadge: 'ACTIVE // MONITORED',
    clearance: 'LEVEL 9 // GAMMA PROTOCOL',
    division: 'AVENGERS / BIO-NUCLEAR RESEARCH',
    summary:
      'Renowned nuclear physicist and gamma radiation specialist who transforms into the Hulk under acute stress or elevated heart rate. Recruited by Natasha Romanoff to track the Tesseract gamma signature aboard the S.H.I.E.L.D. Helicarrier.',
    tacticalNotes: [
      'Unmatched physical strength and durability during Hulk manifestation; neutralized a Chitauri Leviathan with a single strike.',
      'Displays high voluntary control during the Battle of New York engagement.',
      'Containment contingencies remain active under Director Fury authorization.',
    ],
  },
  'thor-hero': {
    statusBadge: 'ACTIVE // OFF-WORLD',
    clearance: 'LEVEL 8 // EXTRATERRESTRIAL',
    division: 'AVENGERS / ASGARDIAN CROWN',
    summary:
      'Asgardian warrior, son of Odin, and wielder of the enchanted hammer Mjolnir. Exiled to New Mexico after confronting the Frost Giants of Jotunheim, Thor regained his worthiness and later returned to Earth to apprehend Loki and recover the Tesseract.',
    tacticalNotes: [
      'Wields Mjolnir; capable of flight, weather manipulation, and lightning projection.',
      'Direct familial ties to Asgardian royalty (son of Odin, adoptive brother of Loki).',
      'Escorted Loki and the Tesseract back to Asgard following the New York incursion.',
    ],
  },
  'steve-rogers': {
    statusBadge: 'ACTIVE // FIELD LEADER',
    clearance: 'LEVEL 8 // AVENGERS INITIATIVE',
    division: 'AVENGERS / EX-SSR HOWLING COMMANDOS',
    summary:
      'World War II Super Soldier enhanced by Dr. Abraham Erskine under Project Rebirth. Led the Howling Commandos against Hydra and Red Skull before crashing into the Arctic ice. Recovered after nearly 70 years and appointed tactical field leader of the Avengers.',
    tacticalNotes: [
      'Wields the custom Vibranium Shield engineered by Howard Stark.',
      'Peak human strength, reflexes, endurance, and unmatched battlefield leadership.',
      'Directly confronted Red Skull during the 1945 Valkyrie Tesseract intercept.',
    ],
  },
  'natasha-romanoff': {
    statusBadge: 'ACTIVE // STRIKE AGENT',
    clearance: 'LEVEL 7 // BLACK OPS',
    division: 'S.H.I.E.L.D. / AVENGERS',
    summary:
      'Master spy, interrogator, and close-quarters combatant operating under S.H.I.E.L.D. command. Embedded at Stark Industries to evaluate Tony Stark, later recruited Bruce Banner and closed the Tesseract portal atop Stark Tower during the Battle of New York.',
    tacticalNotes: [
      'Successfully interrogated Loki aboard the Helicarrier to uncover his plan involving Banner.',
      'Freed Agent Clint Barton from Loki scepter-induced mind control.',
      'Cleared for covert infiltration and Avengers rapid-response deployment.',
    ],
  },
  'clint-barton': {
    statusBadge: 'ACTIVE // MARKSMAN',
    clearance: 'LEVEL 7 // RECON & TACTICAL',
    division: 'S.H.I.E.L.D. / AVENGERS',
    summary:
      'Elite S.H.I.E.L.D. sniper and master archer deployed at the New Mexico Crater Site and Project P.E.G.A.S.U.S. Briefly compromised by Loki using the Chitauri Scepter before being freed by Natasha Romanoff and serving as rooftop overwatch in New York.',
    tacticalNotes: [
      'Provided lethal aerial target tracking and coordination during the Chitauri invasion.',
      'Assigned perimeter security during the initial Mjolnir containment incident in New Mexico.',
      'High tactical synergy with Agent Natasha Romanoff.',
    ],
  },
  'nick-fury': {
    statusBadge: 'ACTIVE // DIRECTOR',
    clearance: 'LEVEL 10 + ALPHA + OMEGA',
    division: 'S.H.I.E.L.D. COMMAND',
    summary:
      'Director of S.H.I.E.L.D. and architect of the Avengers Initiative. Oversaw Project P.E.G.A.S.U.S. Tesseract research and assembled Earth mightiest defenders to repel the Chitauri invasion despite World Security Council opposition.',
    tacticalNotes: [
      'Holders of Level 10 + Alpha + Omega credentials control full Helicarrier and archive systems.',
      'Personally approached Tony Stark in 2008 to initiate Avengers recruitment.',
      'ALERT: Director credentials currently bypassed by external Stark AI intrusion (J.A.R.V.I.S.).',
    ],
  },
  'phil-coulson': {
    statusBadge: 'KIA // CLASSIFIED',
    clearance: 'LEVEL 8 // SENIOR AGENT',
    division: 'S.H.I.E.L.D. FIELD OPERATIONS',
    summary:
      'Senior S.H.I.E.L.D. field agent and liaison to Tony Stark, the New Mexico Mjolnir investigation, and the Avengers Initiative. Mortally wounded by Loki aboard the Helicarrier while attempting to halt his escape with a Destroyer-derived prototype weapon.',
    tacticalNotes: [
      'Managed initial debriefing of Tony Stark following the Gulmira and Obadiah Stane incidents.',
      'Led perimeter containment around Mjolnir in Puente Antiguo, New Mexico.',
      'His sacrifice catalyzed the Avengers into a unified combat force.',
    ],
  },
  'loki': {
    statusBadge: 'DETAINED // ASGARD',
    clearance: 'LEVEL 9 // HOSTILE CLASS-A',
    division: 'ASGARDIAN FUGITIVE / CHITAURI ALLIANCE',
    summary:
      'Adoptive son of Odin and biological son of Frost Giant king Laufey. Master of illusion and manipulation who killed Laufey, allied with the extraterrestrial Chitauri army, stole the Tesseract from Project P.E.G.A.S.U.S., and led the invasion of New York.',
    tacticalNotes: [
      'Wielded the Chitauri Scepter capable of energy projection and direct neural subjugation.',
      'Responsible for the death of Senior Agent Phil Coulson aboard the Helicarrier.',
      'Apprehended by the Avengers at Stark Tower and transferred to Asgardian custody by Thor.',
    ],
  },
  'red-skull': {
    statusBadge: 'MIA // PRESUMED LOST',
    clearance: 'LEVEL 9 // HISTORICAL THREAT',
    division: 'HYDRA COMMAND',
    summary:
      'Johann Schmidt, founder and commander of Hydra, the Nazi science division. Subjected himself to an early unstable version of the Super Soldier serum and seized the Tesseract from Tønsberg to power advanced energy weapons.',
    tacticalNotes: [
      'Disappeared in 1945 after handling the bare Tesseract aboard the Valkyrie bomber.',
      'Commanded chief Hydra scientist Arnim Zola in weaponizing cosmic energy.',
      'Primary wartime adversary of Captain America and the Howling Commandos.',
    ],
  },
  'thanos': {
    statusBadge: 'UNIDENTIFIED // COSMIC',
    clearance: 'LEVEL 10 // OMEGA THREAT',
    division: 'UNKNOWN EXTRATERRESTRIAL',
    summary:
      'Extraterrestrial warlord operating behind the Chitauri invasion of Earth. Supplied Loki with the Chitauri army and Scepter in pursuit of the Tesseract. Observed in deep space following the Battle of New York.',
    tacticalNotes: [
      'Command hierarchy sits above the Chitauri force deployed over Manhattan.',
      'Extreme threat classification; zero confirmed Earth-side countermeasures.',
    ],
  },
  'tesseract': {
    statusBadge: 'OFF-WORLD // ASGARD',
    clearance: 'LEVEL 10 // COSMIC ARTIFACT',
    division: 'PROJECT P.E.G.A.S.U.S. ARCHIVE',
    summary:
      'Crystalline cosmic containment vessel of immense energy output. Seized by Red Skull during WWII, recovered from the ocean floor by Howard Stark, studied by S.H.I.E.L.D. under Project P.E.G.A.S.U.S., and stolen by Loki to open a wormhole over New York.',
    tacticalNotes: [
      'Emits low-level gamma radiation signatures trackable by Dr. Bruce Banner.',
      'Capable of sustaining stable Einstein-Rosen space bridges across galaxies.',
      'Returned to Asgard by Thor for secure vault containment.',
    ],
  },
  'mjolnir': {
    statusBadge: 'ACTIVE // OFF-WORLD',
    clearance: 'LEVEL 8 // ASGARDIAN ARTIFACT',
    division: '0-8-4 EXTRATERRESTRIAL',
    summary:
      'Enchanted Asgardian warhammer forged of unknown dense metal and wielded exclusively by Thor. First cataloged by S.H.I.E.L.D. after landing in a crater in Puente Antiguo, New Mexico, where no terrestrial force could lift it.',
    tacticalNotes: [
      'Exhibits selective gravitational/worthiness enchantment; immovable by heavy machinery or personnel.',
      'Channels immense atmospheric lightning discharges.',
    ],
  },
  'arc-reactor': {
    statusBadge: 'ACTIVE // PROPRIETARY',
    clearance: 'LEVEL 7 // STARK TECH',
    division: 'STARK INDUSTRIES',
    summary:
      'Compact clean-energy fusion power generator pioneered by Howard Stark and miniaturized by Tony Stark. Serves as both life-support electromagnet and high-output power core for the Iron Man armor platform.',
    tacticalNotes: [
      'New element synthesis developed by Tony Stark eliminated palladium toxicity.',
      'Powers Stark Tower independently of the New York electrical grid.',
    ],
  },
  'vibranium-shield': {
    statusBadge: 'ACTIVE // FIELD ISSUED',
    clearance: 'LEVEL 8 // SSR PROTOTYPE',
    division: 'AVENGERS / CAPTAIN AMERICA',
    summary:
      'Circular defensive shield forged by Howard Stark from rare Wakandan vibranium. Absorbs kinetic impact and energy discharges without structural deformation, including direct blows from Mjolnir.',
    tacticalNotes: [
      'Recovered intact with Steve Rogers from the Arctic crash site.',
      'Aerodynamic profile enables ricochet combat deployment.',
    ],
  },
  'loki-s-scepter': {
    statusBadge: 'SECURED // S.H.I.E.L.D.',
    clearance: 'LEVEL 9 // CHITAURI TECH',
    division: 'SPECIAL CONTAINMENT',
    summary:
      'Extraterrestrial staff wielded by Loki during the 2012 New York incursion. Fires concentrated energy blasts, overrides human cognition on contact, and proved capable of penetrating the Tesseract energy barrier to close the Manhattan portal.',
    tacticalNotes: [
      'Energy signature exhibits resonance with the Tesseract.',
      'Confiscated by S.H.I.E.L.D. strike teams following the Battle of New York.',
    ],
  },
};

export function getDossierProfile(entry: StaticNodeEntry): DossierProfile {
  const custom = CUSTOM_SUMMARIES[entry.slug];
  const isDeadpool = isDeadpoolLabel(entry.label);
  const idx = Math.max(1, ALL_NODES.findIndex((n) => n.slug === entry.slug) + 1);
  const prefix = isDeadpool ? 'DP-4THW' : 'SHD-P1';
  const fileCode = `${prefix}-${String(idx).padStart(3, '0')}-${entry.label.slice(0, 3).toUpperCase()}`;

  if (custom) {
    return {
      slug: entry.slug,
      fileCode,
      classification: isDeadpool ? 'CORRUPTED // META-REALITY' : `S.H.I.E.L.D. // ${entry.label.toUpperCase()}`,
      statusBadge: custom.statusBadge,
      clearance: custom.clearance,
      division: custom.division,
      summary: custom.summary,
      tacticalNotes: custom.tacticalNotes,
      deadpoolWarning: custom.deadpoolWarning,
    };
  }

  if (entry.label === 'Film') {
    const year = entry.properties.release_year ?? 'Phase 1';
    const dist = entry.properties.distributor ?? 'Unknown Studio';
    return {
      slug: entry.slug,
      fileCode,
      classification: 'CORRUPTED // REAL-WORLD FILM RECORD',
      statusBadge: `RELEASED ${year}`,
      clearance: '4TH WALL BREACH // W. WILSON',
      division: 'EARTH-1218 BOX OFFICE ARCHIVE',
      summary: `Wait a second—why is a literal motion picture sitting inside Nick Fury's top-secret spy database?! "${entry.name}" (${year}), distributed by ${dist}, is a Phase One Marvel Cinematic Universe theatrical release that leaked straight through a busted TemPad.`,
      tacticalNotes: [
        `US theatrical release date logged as ${entry.properties.us_release_date ?? 'N/A'}.`,
        `Distributed by ${dist} in the real world (Earth-1218).`,
        'All cast appearances and featured artifacts below are linked directly from the Neo4j Phase 1 Knowledge Graph.',
      ],
      deadpoolWarning:
        'Note from Wade: "You are welcome, nerd. Fury hates it when I drop IMDb trivia into his Helicarrier server."',
    };
  }

  if (entry.label === 'Director') {
    return {
      slug: entry.slug,
      fileCode,
      classification: 'CORRUPTED // REAL-WORLD DIRECTOR',
      statusBadge: 'EARTH-1218 // CREATOR',
      clearance: '4TH WALL BREACH // W. WILSON',
      division: 'MOTION PICTURE PRODUCTION',
      summary: `Real-world filmmaker ${entry.name}—completely invisible to S.H.I.E.L.D. satellites because they literally sit behind the camera calling "Action!" Injected into this intelligence graph via an unauthorized TemPad data packet.`,
      tacticalNotes: [
        'Connected to MCU Phase 1 theatrical releases via DIRECTED relationships in Neo4j.',
        'Not an in-universe combatant, though arguably controls everyone else on this screen.',
      ],
      deadpoolWarning:
        'Note from Wade: "Shoutout to the directors. Please put me in Avengers 5. Wait—what year is this terminal set in?"',
    };
  }

  // Default S.H.I.E.L.D. Blue dossier for remaining Allies, Villains, Organizations
  const roleStr = entry.properties.role ? String(entry.properties.role) : entry.properties.type ? String(entry.properties.type) : entry.label;
  const originStr = entry.properties.origin ? ` Originating from ${entry.properties.origin}.` : '';
  const statusMap: Record<EntityLabel, string> = {
    Hero: 'ACTIVE // ASSET',
    Ally: 'ACTIVE // ALLIED',
    Villain: 'HOSTILE // FLAGGED',
    Organization: 'MONITORED // ENTITY',
    Artifact: 'CATALOGED // 0-8-4',
    Film: 'CORRUPTED',
    Director: 'CORRUPTED',
    AIEntity: 'CATALOGED // ARCHIVE',
    Series: 'CATALOGED // ARCHIVE',
    Weapon: 'CATALOGED // ARCHIVE',
    InfinityStone: 'CATALOGED // ARCHIVE',
    Relic: 'CATALOGED // ARCHIVE',
    Location: 'CATALOGED // ARCHIVE',
    Universe: 'CATALOGED // ARCHIVE',
    Phase: 'CATALOGED // ARCHIVE',
  };

  return {
    slug: entry.slug,
    fileCode,
    classification: `S.H.I.E.L.D. // ${entry.label.toUpperCase()}`,
    statusBadge: statusMap[entry.label],
    clearance: entry.label === 'Villain' ? 'LEVEL 8 // THREAT MATRIX' : 'LEVEL 7 // ARCHIVE',
    division: roleStr.toUpperCase(),
    summary: `S.H.I.E.L.D. Phase 1 intelligence record for ${entry.name} (${roleStr}).${originStr} Cross-referenced across active Avengers Initiative operations, incident reports, and Neo4j relationship telemetry.`,
    tacticalNotes: [
      `Primary classification: ${entry.label} (${roleStr}).`,
      'All linked personnel, organizations, artifacts, and incidents are pulled live from the S.H.I.E.L.D. Neo4j graph.',
    ],
  };
}

export function resolveSlugToNode(slug: string): StaticNodeEntry | undefined {
  const exact = NODE_BY_SLUG.get(slug);
  if (exact) return exact;
  // Handle plain "thor" fallback -> thor-hero
  if (slug === 'thor') return NODE_BY_SLUG.get('thor-hero');
  // Fallback: match by normalized name
  for (const n of ALL_NODES) {
    if (makeNodeSlug(n.label, n.name) === slug) return n;
  }
  return undefined;
}

export const LATEST_NEWS: NewsItem[] = [
  {
    id: 'battle-of-new-york',
    code: 'INC-2012-NY01',
    title: 'Aftermath: Chitauri Incursion Over Midtown Manhattan Repelled',
    date: '2012-05-05',
    category: 'PRIORITY ALPHA',
    clearance: 'LEVEL 9',
    excerpt:
      'Six-asset Avengers strike team closed the Tesseract wormhole above Stark Tower after repelling an extraterrestrial Chitauri army led by Loki.',
    body: [
      'At 14:18 EST, an Einstein-Rosen portal powered by the stolen Tesseract opened above Stark Tower, deploying a large-scale Chitauri invasion force into Midtown Manhattan.',
      'Despite a World Security Council nuclear strike directive, Tony Stark intercepted the warhead and redirected it through the portal, disabling the Chitauri command vessel while Natasha Romanoff neutralized the portal device using Loki’s Scepter.',
      'Loki has been remanded to Asgardian custody alongside the Tesseract under Thor’s escort. Damage assessment and alien technology containment teams remain deployed across Manhattan.',
    ],
    image: '/images/news/battle-of-new-york.jpg',
    relatedSlugs: ['avengers', 'tony-stark', 'loki', 'chitauri', 'tesseract', 'loki-s-scepter'],
    sampleQuery: 'Who are the members of the Avengers, and who did they fight?',
  },
  {
    id: 'pegasus-breach',
    code: 'INC-2012-PG04',
    title: 'Project P.E.G.A.S.U.S. Facility Compromised; Tesseract Stolen',
    date: '2012-05-02',
    category: 'SECURITY BREACH',
    clearance: 'LEVEL 10',
    excerpt:
      'Hostile Asgardian entity Loki materialized inside the Mojave Desert research chamber, subverting Agent Clint Barton and Dr. Erik Selvig.',
    body: [
      'Unscheduled gamma-energy spikes preceded a spontaneous portal ignition inside the Joint Dark Energy Mission facility.',
      'The intruder, identified as Loki, neutralized security teams with an unidentified energy scepter and coerced Dr. Erik Selvig and Agent Clint Barton before escaping with the Tesseract.',
      'Facility structural collapse followed immediately. Director Fury has reactivated the Avengers Initiative effective immediately.',
    ],
    image: '/images/news/pegasus-breach.jpg',
    relatedSlugs: ['tesseract', 'loki', 'clint-barton', 'erik-selvig', 'nick-fury'],
    sampleQuery: 'Who stole the Tesseract, and which films featured it?',
  },
  {
    id: 'new-mexico-anomaly',
    code: 'INC-2011-NM08',
    title: '0-8-4 Anomaly Logged in Puente Antiguo, New Mexico',
    date: '2011-05-09',
    category: 'EXTRATERRESTRIAL',
    clearance: 'LEVEL 8',
    excerpt:
      'Agent Phil Coulson established containment around an immovable Asgardian hammer; astrophysicist Jane Foster documented atmospheric bridge events.',
    body: [
      'Following intense localized atmospheric ionization in New Mexico, S.H.I.E.L.D. teams secured an extraterrestrial hammer designated Mjolnir at the center of an impact crater.',
      'An Asgardian warrior identified as Thor breached the perimeter before later demonstrating full control over the artifact and repelling an armored construct dubbed the Destroyer.',
      'Dr. Jane Foster and Dr. Erik Selvig have been flagged as key civilian subject-matter assets for extraterrestrial astrophysics.',
    ],
    image: '/images/news/new-mexico-anomaly.jpg',
    relatedSlugs: ['thor-hero', 'mjolnir', 'phil-coulson', 'jane-foster', 'odin'],
    sampleQuery: 'Who plays Thor, and what does Thor wield?',
  },
  {
    id: 'arctic-recovery',
    code: 'INC-2011-AR19',
    title: 'Arctic Recovery Confirms Survival of WWII Asset Steve Rogers',
    date: '2011-07-24',
    category: 'CLASSIFIED RECOVERY',
    clearance: 'LEVEL 9',
    excerpt:
      'Search teams located the Hydra Valkyrie wreckage in Greenland ice; Captain America and his Vibranium Shield recovered intact.',
    body: [
      'Nearly seven decades after his 1945 engagement against Red Skull and Hydra, Steve Rogers has been recovered alive from Arctic permafrost alongside his Howard Stark-engineered Vibranium Shield.',
      'Medical evaluation confirms the Project Rebirth Super Soldier serum preserved cellular viability throughout cryogenic suspension.',
      'Director Fury has personally briefed Rogers in New York regarding modern global security threats and S.H.I.E.L.D. operations.',
    ],
    image: '/images/news/arctic-recovery.jpg',
    relatedSlugs: ['steve-rogers', 'vibranium-shield', 'red-skull', 'hydra', 'howard-stark', 'peggy-carter'],
    sampleQuery: 'How is Howard Stark connected to the Avengers?',
  },
  {
    id: 'stark-expo-incident',
    code: 'INC-2010-SE11',
    title: 'Stark Expo Drone Malfunction Linked to Ivan Vanko',
    date: '2010-05-10',
    category: 'TECH INTEL',
    clearance: 'LEVEL 7',
    excerpt:
      'Autonomous Hammer Industries drones hijacked during the Flushing Meadows expo; Tony Stark and Agent Romanoff neutralized the intrusion.',
    body: [
      'Russian physicist Ivan Vanko remotely seized control of military prototype drones unveiled at the Stark Expo, leveraging stolen Arc Reactor architecture.',
      'Agent Natasha Romanoff infiltrated Hammer Industries to sever the command uplink while Tony Stark neutralized Vanko’s heavily armored suit on-site.',
      'Post-incident review confirmed Stark’s newly synthesized Arc Reactor core stabilized his armor platform.',
    ],
    image: '/images/news/stark-expo-incident.jpg',
    relatedSlugs: ['tony-stark', 'ivan-vanko', 'natasha-romanoff', 'arc-reactor', 'stark-industries'],
    sampleQuery: 'Were Tony Stark and Natasha Romanoff teammates?',
  },
];

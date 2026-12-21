export type EntityLabel = "Hero" | "Ally" | "Villain" | "AIEntity" | "Film" | "Series" | "Director" | "Organization" | "Weapon" | "InfinityStone" | "Relic" | "Location" | "Universe" | "Phase";

export const DOMAIN_LABELS: EntityLabel[] = ["Hero", "Ally", "Villain", "AIEntity", "Film", "Series", "Director", "Organization", "Weapon", "InfinityStone", "Relic", "Location", "Universe", "Phase"];

export const DEADPOOL_LABELS: EntityLabel[] = ['Film', 'Director'];

export function isDeadpoolLabel(label: string): boolean {
  return label === 'Film' || label === 'Director';
}

export function makeNodeSlug(label: string, name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const normalizedLabel = label.toLowerCase();
  // Disambiguate Thor (Hero) vs Thor (Film)
  if (base === 'thor') {
    return normalizedLabel === 'film' ? 'thor-film' : 'thor-hero';
  }
  // Keep Loki (Villain) at "loki" for existing dossier/news links and suffix the Series.
  if (base === 'loki' && normalizedLabel === 'series') {
    return 'loki-series';
  }
  // Guardians of the Galaxy exists as both a Film and an Organization.
  if (base === 'guardians-of-the-galaxy') {
    if (normalizedLabel === 'film') return 'guardians-of-the-galaxy-film';
    if (normalizedLabel === 'organization') return 'guardians-of-the-galaxy-org';
  }
  if (base === 'loki') {
    return label === 'Series' ? 'loki-series' : 'loki';
  }
  if (label === 'Organization' && ['guardians-of-the-galaxy', 'thunderbolts'].includes(base)) {
    return `${base}-organization`;
  }
  return base;
}

export interface GraphNode {
  id: string;
  slug: string;
  name: string;
  label: EntityLabel;
  labels: string[];
  properties: Record<string, string | number | boolean | null>;
  isDeadpool: boolean;
  image: string;
}

export interface GraphEdge {
  id: string;
  source: string; // node slug
  target: string; // node slug
  type: string;
  inferred: boolean;
  // Relationship provenance from r.source. Kept separate from the endpoint `source` slug.
  provenance?: 'wikidata';
  properties: Record<string, string | number | boolean | string[] | null>;
}

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  source?: 'neo4j' | 'fallback';
  warning?: string;
}

export type ToolCallStatus =
  | 'running'
  | 'success'
  | 'syntax_error'
  | 'empty_retry'
  | 'rejected'
  | 'error';

export interface ToolCallStep {
  id: string;
  attempt: number;
  label: string;
  cypher: string;
  status: ToolCallStatus;
  error?: string;
  rowCount?: number;
  rows?: Record<string, unknown>[];
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  statusText?: string;
  toolCalls?: ToolCallStep[];
  graph?: GraphData;
  error?: string;
  isStreaming?: boolean;
}

export interface DossierRelation {
  direction: 'outgoing' | 'incoming' | 'undirected';
  type: string;
  inferred: boolean;
  properties: Record<string, unknown>;
  target: {
    slug: string;
    name: string;
    label: EntityLabel;
    isDeadpool: boolean;
    image: string;
  };
}

export interface DossierProfile {
  slug: string;
  fileCode: string;
  classification: string;
  statusBadge: string;
  clearance: string;
  division: string;
  summary: string;
  tacticalNotes: string[];
  deadpoolWarning?: string;
}

export interface DossierPayload {
  node: GraphNode;
  profile: DossierProfile;
  relations: DossierRelation[];
  source: 'neo4j' | 'fallback';
}

export interface NewsItem {
  id: string;
  code: string;
  title: string;
  date: string;
  category: string;
  clearance: string;
  excerpt: string;
  body: string[];
  image: string;
  relatedSlugs: string[];
  sampleQuery: string;
}

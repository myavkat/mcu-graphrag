import neo4j, { type Driver, type Record as Neo4jRecord } from 'neo4j-driver';
import dotenv from 'dotenv';
import path from 'node:path';
import {
  DOMAIN_LABELS,
  isDeadpoolLabel,
  makeNodeSlug,
  type EntityLabel,
  type GraphData,
  type GraphEdge,
  type GraphNode,
  type DossierRelation,
} from './types';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

let cachedDriver: Driver | null = null;

function getEnv(key: string): string {
  return process.env[key] || '';
}

export function getNeo4jDriver(): Driver {
  if (cachedDriver) return cachedDriver;
  const uri = getEnv('NEO4J_URI');
  const user = getEnv('NEO4J_USERNAME');
  const pass = getEnv('NEO4J_PASSWORD');
  if (!uri || !user || !pass) {
    throw new Error('Missing NEO4J_URI, NEO4J_USERNAME, or NEO4J_PASSWORD in .env');
  }
  cachedDriver = neo4j.driver(uri, neo4j.auth.basic(user, pass), {
    connectionTimeout: 10000,
    maxTransactionRetryTime: 10000,
  });
  return cachedDriver;
}

export function getNeo4jDatabase(): string {
  return getEnv('NEO4J_DATABASE') || 'neo4j';
}

export function toNative(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (neo4j.isInt(value)) {
    return value.inSafeRange() ? value.toNumber() : value.toString();
  }
  if (Array.isArray(value)) {
    return value.map(toNative);
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    // Neo4j Node
    if ('labels' in obj && 'properties' in obj && 'elementId' in obj) {
      return {
        labels: obj.labels,
        properties: toNative(obj.properties),
      };
    }
    // Neo4j Relationship
    if ('type' in obj && 'properties' in obj && 'startNodeElementId' in obj) {
      return {
        type: obj.type,
        properties: toNative(obj.properties),
      };
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = toNative(v);
    }
    return out;
  }
  return value;
}

function recordToPlain(record: Neo4jRecord): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of record.keys) {
    out[String(key)] = toNative(record.get(key));
  }
  return out;
}

export interface CatalogEntry {
  name: string;
  labels: string[];
  alias: string | null;
}

const CATALOG_TTL_MS = 5 * 60 * 1000;
let catalogCache: { entries: CatalogEntry[]; fetchedAt: number } | null = null;

/**
 * Code-unit comparison. `localeCompare` depends on the host locale, which would
 * make the serialized catalog differ between machines and restarts.
 */
function compareCatalogText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Produces a canonical, byte-stable catalog entry: fixed key order, sorted
 * labels. The catalog is embedded verbatim in the LLM system prompt, so any
 * ordering drift would invalidate the provider's KV prefix cache.
 */
function canonicalizeCatalogEntry(entry: CatalogEntry): CatalogEntry {
  return {
    name: entry.name,
    labels: [...entry.labels].sort(compareCatalogText),
    alias: entry.alias,
  };
}

function compareCatalogEntries(a: CatalogEntry, b: CatalogEntry): number {
  const byName = compareCatalogText(a.name, b.name);
  if (byName !== 0) return byName;
  const byLabels = compareCatalogText(a.labels.join(','), b.labels.join(','));
  if (byLabels !== 0) return byLabels;
  return compareCatalogText(a.alias ?? '', b.alias ?? '');
}

export async function getEntityCatalog(): Promise<CatalogEntry[]> {
  const now = Date.now();
  if (catalogCache && now - catalogCache.fetchedAt < CATALOG_TTL_MS) {
    return catalogCache.entries;
  }

  const driver = getNeo4jDriver();
  const session = driver.session({
    database: getNeo4jDatabase(),
    defaultAccessMode: neo4j.session.READ,
  });
  try {
    const res = await session.run(
      `MATCH (n)
       WHERE n.name IS NOT NULL AND any(label IN labels(n) WHERE label IN
         ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
       RETURN n.name AS name, labels(n) AS labels, coalesce(n.alias, n.real_name) AS alias
       ORDER BY name`,
      {},
      { timeout: 15000 }
    );
    const entries = res.records
      .map((r) => ({
        name: String(r.get('name')),
        labels: (r.get('labels') as string[]) || [],
        alias: r.get('alias') ? String(r.get('alias')) : null,
      }))
      .map(canonicalizeCatalogEntry)
      .sort(compareCatalogEntries);
    catalogCache = { entries, fetchedAt: now };
    return entries;
  } finally {
    await session.close();
  }
}

export interface CypherExecResult {
  ok: boolean;
  status: 'success' | 'syntax_error' | 'rejected' | 'error';
  rows?: Record<string, unknown>[];
  error?: string;
  durationMs: number;
}

const MAX_RETURNED_ROWS = 100;
const MAX_PATH_UPPER_BOUND = 5;
const QUERY_TIMEOUT_MS = 10000;

const FORBIDDEN_CLAUSE_PATTERN =
  /(?<!\.)\b(?:CALL|LOAD\s+CSV|USE|CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|FOREACH|SHOW|TERMINATE|GRANT|REVOKE|DENY|ALTER|APOC)\b|(?<!\.)\bDB(?:MS)?\./i;

const RELATIONSHIP_STAR_PATTERN = /-\s*\[[^\]]*\*[^\]]*\]/g;

/**
 * Removes `//` line comments and block comments while leaving string and
 * backtick literals untouched, so comment tricks cannot bypass validation.
 */
export function stripCypherComments(cypher: string): string {
  let out = '';
  let quote: string | null = null;
  let i = 0;

  while (i < cypher.length) {
    const ch = cypher[i];
    const next = cypher[i + 1];

    if (quote) {
      out += ch;
      if (ch === '\\') {
        if (next !== undefined) {
          out += next;
          i += 2;
          continue;
        }
        i += 1;
        continue;
      }
      if (ch === quote) {
        if (quote === "'" && next === "'") {
          out += next;
          i += 2;
          continue;
        }
        quote = null;
      }
      i += 1;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === '/' && next === '/') {
      i += 2;
      while (i < cypher.length && cypher[i] !== '\n') i += 1;
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (
        i < cypher.length &&
        !(cypher[i] === '*' && cypher[i + 1] === '/')
      ) {
        i += 1;
      }
      i += 2;
      out += ' ';
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

/** Replaces string and identifier literals with spaces before keyword checks. */
function maskStringLiterals(cypher: string): string {
  let out = '';
  let quote: string | null = null;

  for (let i = 0; i < cypher.length; i += 1) {
    const ch = cypher[i];
    if (quote) {
      if (ch === '\\') {
        out += '  ';
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      out += ' ';
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ' ';
      continue;
    }
    out += ch;
  }

  return out;
}

function hasUnboundedPath(masked: string): boolean {
  for (const match of masked.matchAll(RELATIONSHIP_STAR_PATTERN)) {
    const chunk = match[0];
    const starIndex = chunk.indexOf('*');
    if (starIndex === -1) continue;

    const beforeStar = chunk.slice(1, starIndex).trim();
    if (beforeStar.includes('{') || beforeStar.includes('(')) continue;

    const token = chunk.slice(starIndex + 1);
    const range = /^(\d*)(?:\.\.(\d*))?/.exec(token);
    if (!range) return true;

    const upper = range[2] !== undefined ? range[2] : range[1];
    if (!upper) return true;
    if (Number(upper) > MAX_PATH_UPPER_BOUND) return true;
  }
  return false;
}

/** Returns a client-safe rejection reason, or null when the query is allowed. */
export function validateReadOnlyCypher(cypher: string): string | null {
  const stripped = stripCypherComments(cypher).trim();
  if (!stripped) {
    return 'Query rejected: empty query.';
  }

  const masked = maskStringLiterals(stripped);
  if (!/^MATCH\b/i.test(masked.trim())) {
    return 'Query rejected: expected a single read-only MATCH query.';
  }
  if (masked.includes(';')) {
    return 'Query rejected: multiple statements are not allowed.';
  }
  if (FORBIDDEN_CLAUSE_PATTERN.test(masked)) {
    return 'Query rejected: write clauses, procedures, and external data loading are not allowed.';
  }
  if (hasUnboundedPath(masked)) {
    return `Query rejected: variable-length paths must have an upper bound of at most ${MAX_PATH_UPPER_BOUND}.`;
  }
  return null;
}

function sanitizeSyntaxHint(message: string): string {
  const firstLine = message.split('\n')[0].trim();
  const withoutUris = firstLine.replace(
    /\b(?:neo4j\+s|neo4j|bolt\+s|bolt|https?):\/\/\S+/gi,
    '[redacted]'
  );
  return withoutUris.slice(0, 200);
}

export async function executeReadOnlyCypher(cypher: string): Promise<CypherExecResult> {
  const started = Date.now();
  const cleaned = stripCypherComments(cypher).trim();
  const rejection = validateReadOnlyCypher(cleaned);

  if (rejection) {
    return {
      ok: false,
      status: 'rejected',
      error: rejection,
      durationMs: Date.now() - started,
    };
  }

  const driver = getNeo4jDriver();
  const session = driver.session({
    database: getNeo4jDatabase(),
    defaultAccessMode: neo4j.session.READ,
  });

  try {
    let queryType = '';
    const records = await session.executeRead(
      async (tx) => {
        const explainResult = await tx.run(`EXPLAIN ${cleaned}`);
        queryType = explainResult.summary.queryType;
        if (queryType !== 'r') return null;

        const result = await tx.run(cleaned);
        return result.records;
      },
      { timeout: QUERY_TIMEOUT_MS }
    );

    if (records === null) {
      return {
        ok: false,
        status: 'rejected',
        error: 'Query rejected: Neo4j classified the query as a write operation.',
        durationMs: Date.now() - started,
      };
    }

    return {
      ok: true,
      status: 'success',
      rows: records.slice(0, MAX_RETURNED_ROWS).map(recordToPlain),
      durationMs: Date.now() - started,
    };
  } catch (err: unknown) {
    console.error('[neo4j] read query execution failed:', err);
    const e = err as { code?: string; message?: string };
    const message = e?.message || String(err);
    const isSyntax =
      Boolean(e?.code?.includes('SyntaxError')) ||
      /SyntaxError|Invalid input|Variable.*not defined/i.test(message);

    if (isSyntax) {
      return {
        ok: false,
        status: 'syntax_error',
        error: `Cypher syntax error: ${sanitizeSyntaxHint(message)}`,
        durationMs: Date.now() - started,
      };
    }

    return {
      ok: false,
      status: 'error',
      error: 'Neo4j query execution failed. The live graph is temporarily unavailable.',
      durationMs: Date.now() - started,
    };
  } finally {
    await session.close();
  }
}

function pickPrimaryLabel(labels: string[]): EntityLabel {
  for (const l of DOMAIN_LABELS) {
    if (labels.includes(l)) return l;
  }
  return 'Hero';
}

function normalizeNode(rawLabels: string[], rawProps: Record<string, unknown>): GraphNode {
  const label = pickPrimaryLabel(rawLabels);
  const name = String(rawProps.name ?? 'Unknown');
  const slug = makeNodeSlug(label, name);
  const props: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(rawProps)) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' || v === null) {
      props[k] = v;
    }
  }
  return {
    id: slug,
    slug,
    name,
    label,
    labels: rawLabels,
    properties: props,
    isDeadpool: isDeadpoolLabel(label),
    image: `/images/nodes/${slug}.jpg`,
  };
}

export function extractMentionedEntities(
  question: string,
  cypher: string,
  rows: Record<string, unknown>[],
  catalog: CatalogEntry[]
): string[] {
  const haystack = `${question}\n${cypher}\n${JSON.stringify(rows)}`.toLowerCase();
  const matched = new Set<string>();

  for (const entry of catalog) {
    const nameLower = entry.name.toLowerCase();
    const aliasLower = entry.alias?.toLowerCase();
    // Avoid false positives on short words; check word boundary for short names
    const nameRegex = new RegExp(`\\b${nameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (nameRegex.test(haystack)) {
      matched.add(entry.name);
      continue;
    }
    if (aliasLower && aliasLower.length >= 3) {
      const aliasRegex = new RegExp(
        `\\b${aliasLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
        'i'
      );
      if (aliasRegex.test(haystack)) {
        matched.add(entry.name);
      }
    }
  }

  return Array.from(matched);
}

export async function fetchSubgraphByNames(entityNames: string[]): Promise<GraphData> {
  if (entityNames.length === 0) {
    return { nodes: [], edges: [] };
  }

  const driver = getNeo4jDriver();
  const session = driver.session({
    database: getNeo4jDatabase(),
    defaultAccessMode: neo4j.session.READ,
  });

  try {
    // First fetch the matched nodes
    const nodesRes = await session.run(
      `MATCH (n)
       WHERE n.name IN $names AND any(l IN labels(n) WHERE l IN
         ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
       RETURN labels(n) AS labels, properties(n) AS props`,
      { names: entityNames },
      { timeout: 15000 }
    );

    const nodeMap = new Map<string, GraphNode>();
    for (const r of nodesRes.records) {
      const node = normalizeNode(
        r.get('labels') as string[],
        toNative(r.get('props')) as Record<string, unknown>
      );
      nodeMap.set(node.slug, node);
    }

    const edgeMap = new Map<string, GraphEdge>();

    if (nodeMap.size <= 1) {
      // Expand 1-hop neighborhood so a single-entity query still produces a rich graph
      const expandRes = await session.run(
        `MATCH (a)-[r]-(b)
         WHERE a.name IN $names
           AND type(r) <> 'INSTANCE_OF'
           AND any(l IN labels(a) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
           AND any(l IN labels(b) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
         RETURN labels(startNode(r)) AS sLabels, properties(startNode(r)) AS sProps,
                labels(endNode(r)) AS eLabels, properties(endNode(r)) AS eProps,
                type(r) AS rType, properties(r) AS rProps
         LIMIT 24`,
        { names: entityNames },
        { timeout: 15000 }
      );

      for (const r of expandRes.records) {
        const sNode = normalizeNode(
          r.get('sLabels') as string[],
          toNative(r.get('sProps')) as Record<string, unknown>
        );
        const eNode = normalizeNode(
          r.get('eLabels') as string[],
          toNative(r.get('eProps')) as Record<string, unknown>
        );
        nodeMap.set(sNode.slug, sNode);
        nodeMap.set(eNode.slug, eNode);
        const rType = String(r.get('rType'));
        const rProps = (toNative(r.get('rProps')) as Record<string, unknown>) || {};
        const inferred = Boolean(rProps.inferred);
        const edgeId = `${sNode.slug}-${rType}-${eNode.slug}`;
        edgeMap.set(edgeId, {
          id: edgeId,
          source: sNode.slug,
          target: eNode.slug,
          type: rType,
          inferred,
          properties: rProps as GraphEdge['properties'],
        });
      }
    } else {
      // Fetch all edges connecting any pair of matched nodes
      const edgesRes = await session.run(
        `MATCH (a)-[r]->(b)
         WHERE a.name IN $names AND b.name IN $names
           AND type(r) <> 'INSTANCE_OF'
           AND any(l IN labels(a) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
           AND any(l IN labels(b) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
         RETURN labels(a) AS sLabels, properties(a) AS sProps,
                labels(b) AS eLabels, properties(b) AS eProps,
                type(r) AS rType, properties(r) AS rProps`,
        { names: entityNames },
        { timeout: 15000 }
      );

      for (const r of edgesRes.records) {
        const sNode = normalizeNode(
          r.get('sLabels') as string[],
          toNative(r.get('sProps')) as Record<string, unknown>
        );
        const eNode = normalizeNode(
          r.get('eLabels') as string[],
          toNative(r.get('eProps')) as Record<string, unknown>
        );
        nodeMap.set(sNode.slug, sNode);
        nodeMap.set(eNode.slug, eNode);
        const rType = String(r.get('rType'));
        const rProps = (toNative(r.get('rProps')) as Record<string, unknown>) || {};
        const inferred = Boolean(rProps.inferred);
        const edgeId = `${sNode.slug}-${rType}-${eNode.slug}`;
        edgeMap.set(edgeId, {
          id: edgeId,
          source: sNode.slug,
          target: eNode.slug,
          type: rType,
          inferred,
          properties: rProps as GraphEdge['properties'],
        });
      }
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values()),
    };
  } finally {
    await session.close();
  }
}

export async function fetchNodeDossierFromNeo4j(
  name: string,
  expectedLabel?: EntityLabel
): Promise<{ node: GraphNode; relations: DossierRelation[] } | null> {
  const driver = getNeo4jDriver();
  const session = driver.session({
    database: getNeo4jDatabase(),
    defaultAccessMode: neo4j.session.READ,
  });

  try {
    const labelFilter = expectedLabel
      ? `AND $expectedLabel IN labels(n)`
      : `AND any(l IN labels(n) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])`;

    const nodeRes = await session.run(
      `MATCH (n {name: $name})
       WHERE true ${labelFilter}
       RETURN labels(n) AS labels, properties(n) AS props
       LIMIT 1`,
      { name, expectedLabel: expectedLabel ?? null },
      { timeout: 15000 }
    );

    if (nodeRes.records.length === 0) return null;

    const first = nodeRes.records[0];
    const node = normalizeNode(
      first.get('labels') as string[],
      toNative(first.get('props')) as Record<string, unknown>
    );

    const relRes = await session.run(
      `MATCH (n {name: $name})-[r]-(other)
       WHERE $primaryLabel IN labels(n)
         AND type(r) <> 'INSTANCE_OF'
         AND any(l IN labels(other) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
       RETURN
         CASE WHEN startNode(r) = n THEN 'outgoing' ELSE 'incoming' END AS dir,
         type(r) AS rType,
         properties(r) AS rProps,
         labels(other) AS oLabels,
         properties(other) AS oProps`,
      { name, primaryLabel: node.label },
      { timeout: 15000 }
    );

    const seen = new Set<string>();
    const relations: DossierRelation[] = [];

    for (const r of relRes.records) {
      const other = normalizeNode(
        r.get('oLabels') as string[],
        toNative(r.get('oProps')) as Record<string, unknown>
      );
      const rType = String(r.get('rType'));
      const rProps = (toNative(r.get('rProps')) as Record<string, unknown>) || {};
      const inferred = Boolean(rProps.inferred);
      const rawDir = String(r.get('dir')) as 'outgoing' | 'incoming';
      const direction = inferred || rType === 'BROTHER_OF' ? 'undirected' : rawDir;
      const dedupeKey = `${direction}-${rType}-${other.slug}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      relations.push({
        direction,
        type: rType,
        inferred,
        properties: rProps,
        target: {
          slug: other.slug,
          name: other.name,
          label: other.label,
          isDeadpool: other.isDeadpool,
          image: other.image,
        },
      });
    }

    return { node, relations };
  } finally {
    await session.close();
  }
}

export async function fetchFullGraphFromNeo4j(): Promise<GraphData> {
  const driver = getNeo4jDriver();
  const session = driver.session({
    database: getNeo4jDatabase(),
    defaultAccessMode: neo4j.session.READ,
  });

  try {
    const nodesRes = await session.run(
      `MATCH (n)
       WHERE n.name IS NOT NULL AND any(l IN labels(n) WHERE l IN
         ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
       RETURN labels(n) AS labels, properties(n) AS props`,
      {},
      { timeout: 15000 }
    );
    const nodeMap = new Map<string, GraphNode>();
    for (const r of nodesRes.records) {
      const node = normalizeNode(
        r.get('labels') as string[],
        toNative(r.get('props')) as Record<string, unknown>
      );
      nodeMap.set(node.slug, node);
    }

    const edgesRes = await session.run(
      `MATCH (a)-[r]->(b)
       WHERE type(r) <> 'INSTANCE_OF'
         AND any(l IN labels(a) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
         AND any(l IN labels(b) WHERE l IN ['Hero', 'Ally', 'Villain', 'Film', 'Director', 'Organization', 'Artifact'])
       RETURN labels(a) AS sLabels, properties(a) AS sProps,
              labels(b) AS eLabels, properties(b) AS eProps,
              type(r) AS rType, properties(r) AS rProps`,
      {},
      { timeout: 15000 }
    );

    const edges: GraphEdge[] = [];
    for (const r of edgesRes.records) {
      const sNode = normalizeNode(
        r.get('sLabels') as string[],
        toNative(r.get('sProps')) as Record<string, unknown>
      );
      const eNode = normalizeNode(
        r.get('eLabels') as string[],
        toNative(r.get('eProps')) as Record<string, unknown>
      );
      const rType = String(r.get('rType'));
      const rProps = (toNative(r.get('rProps')) as Record<string, unknown>) || {};
      edges.push({
        id: `${sNode.slug}-${rType}-${eNode.slug}`,
        source: sNode.slug,
        target: eNode.slug,
        type: rType,
        inferred: Boolean(rProps.inferred),
        properties: rProps as GraphEdge['properties'],
      });
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges,
    };
  } finally {
    await session.close();
  }
}

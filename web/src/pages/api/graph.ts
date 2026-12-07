import type { APIRoute } from 'astro';
import { fetchFullGraphFromNeo4j } from '../../lib/neo4j';
import { ALL_NODES, toGraphNode } from '../../lib/dossiers';
import { checkApiRateLimit, getClientIp } from '../../lib/rateLimit';
import type { GraphData } from '../../lib/types';

const CACHE_TTL_MS = 60_000;
const FALLBACK_WARNING =
  'Live graph temporarily unavailable; showing cached dossier snapshot.';

let graphCache: { data: GraphData; fetchedAt: number } | null = null;

function jsonResponse(
  payload: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

function graphResponse(graph: GraphData): Response {
  return jsonResponse(
    { ...graph, source: 'neo4j' },
    200,
    { 'Cache-Control': 'public, max-age=60' }
  );
}

export const GET: APIRoute = async ({ request, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = checkApiRateLimit(ip);
  if (!limit.allowed) {
    return jsonResponse(
      {
        error: 'Too many requests. Please slow down.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: limit.retryAfterSeconds,
      },
      429,
      {
        'Retry-After': String(limit.retryAfterSeconds),
        'Cache-Control': 'no-store',
      }
    );
  }

  const now = Date.now();
  if (graphCache && now - graphCache.fetchedAt < CACHE_TTL_MS) {
    return graphResponse(graphCache.data);
  }

  try {
    const graph = await fetchFullGraphFromNeo4j();
    graphCache = { data: graph, fetchedAt: now };
    return graphResponse(graph);
  } catch (err: unknown) {
    console.error('[api/graph] Neo4j fetch failed:', err);
    return jsonResponse(
      {
        nodes: ALL_NODES.map(toGraphNode),
        edges: [],
        source: 'fallback',
        warning: FALLBACK_WARNING,
      },
      200,
      { 'Cache-Control': 'no-store' }
    );
  }
};

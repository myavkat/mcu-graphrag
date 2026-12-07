import type { APIRoute } from 'astro';
import {
  getDossierProfile,
  resolveSlugToNode,
  toGraphNode,
} from '../../../lib/dossiers';
import { fetchNodeDossierFromNeo4j } from '../../../lib/neo4j';
import { checkApiRateLimit, getClientIp } from '../../../lib/rateLimit';
import type { DossierPayload } from '../../../lib/types';

export const GET: APIRoute = async ({ params, request, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const limit = checkApiRateLimit(ip);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Too many requests. Please slow down.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: limit.retryAfterSeconds,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Retry-After': String(limit.retryAfterSeconds),
        },
      }
    );
  }

  const slug = (params.slug || '').trim().toLowerCase();
  const staticEntry = resolveSlugToNode(slug);

  if (!staticEntry) {
    return new Response(JSON.stringify({ error: `Unknown dossier slug: ${slug}` }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const profile = getDossierProfile(staticEntry);

  try {
    const live = await fetchNodeDossierFromNeo4j(staticEntry.name, staticEntry.label);
    if (live) {
      const payload: DossierPayload = {
        node: live.node,
        profile,
        relations: live.relations,
        source: 'neo4j',
      };
      return new Response(JSON.stringify(payload), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch {
    // Graceful fallback to static snapshot if Neo4j is unreachable
  }

  const fallbackPayload: DossierPayload = {
    node: toGraphNode(staticEntry),
    profile,
    relations: [],
    source: 'fallback',
  };

  return new Response(JSON.stringify(fallbackPayload), {
    headers: { 'Content-Type': 'application/json' },
  });
};

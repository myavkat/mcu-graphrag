import type { APIRoute } from 'astro';
import {
  getDossierProfile,
  resolveSlugToNode,
  toGraphNode,
} from '../../../lib/dossiers';
import { fetchNodeDossierFromNeo4j, getEntityCatalog } from '../../../lib/neo4j';
import { DOMAIN_LABELS, makeNodeSlug } from '../../../lib/types';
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

  try {
    const catalog = await getEntityCatalog();
    const entry = catalog.find((item) => {
      const label = DOMAIN_LABELS.find((l) => item.labels.includes(l));
      return label && makeNodeSlug(label, item.name) === slug;
    });
    const label = entry && DOMAIN_LABELS.find((l) => entry.labels.includes(l));
    const live = entry && label
      ? await fetchNodeDossierFromNeo4j(entry.name, label)
      : null;
    if (live) {
      const payload: DossierPayload = {
        node: live.node,
        profile: getDossierProfile(live.node),
        relations: live.relations,
        source: 'neo4j',
      };
      return new Response(JSON.stringify(payload), {
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch {
    // Graceful fallback to static snapshot if Neo4j is unreachable
    if (!staticEntry) {
      return new Response(JSON.stringify({ error: 'Live dossier temporarily unavailable. Please retry.' }), {
        status: 503, headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  if (!staticEntry) {
    return new Response(JSON.stringify({ error: 'Dossier not found.' }), {
      status: 404, headers: { 'Content-Type': 'application/json' },
    });
  }

  const fallbackPayload: DossierPayload = {
    node: toGraphNode(staticEntry),
    profile: getDossierProfile(staticEntry),
    relations: [],
    source: 'fallback',
  };

  return new Response(JSON.stringify(fallbackPayload), {
    headers: { 'Content-Type': 'application/json' },
  });
};

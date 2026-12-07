import type { APIRoute } from 'astro';
import {
  executeReadOnlyCypher,
  extractMentionedEntities,
  fetchSubgraphByNames,
  getEntityCatalog,
} from '../../lib/neo4j';
import {
  generateCypher,
  generateNaturalAnswer,
  OpenRouterError,
} from '../../lib/openrouter';
import {
  checkChatRateLimit,
  getClientIp,
  type RateLimitResult,
} from '../../lib/rateLimit';

const MAX_ATTEMPTS = 3;
const MAX_BODY_BYTES = 4096;
const MAX_QUESTION_CHARS = 500;
const GENERIC_ERROR =
  'The knowledge assistant is temporarily unavailable. Please retry shortly.';

function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.allowed) {
    headers['Retry-After'] = String(result.retryAfterSeconds);
  }
  return headers;
}

function jsonResponse(
  status: number,
  payload: unknown,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

async function readBodyWithinLimit(
  request: Request,
  maxBytes: number
): Promise<string | null> {
  const body = request.body;
  if (!body) return '';

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function sanitizeQuestion(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 1 || cleaned.length > MAX_QUESTION_CHARS) return null;
  return cleaned;
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  const slot = checkChatRateLimit(ip);

  if (!slot.allowed) {
    return jsonResponse(
      429,
      {
        error: 'Too many requests. Please wait before sending another question.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: slot.retryAfterSeconds,
      },
      rateLimitHeaders(slot)
    );
  }

  let question = '';
  let handedOff = false;

  try {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        return jsonResponse(
          413,
          { error: 'Request body exceeds the 4096 byte limit.', code: 'PAYLOAD_TOO_LARGE' },
          rateLimitHeaders(slot)
        );
      }
    }

    const rawBody = await readBodyWithinLimit(request, MAX_BODY_BYTES);
    if (rawBody === null) {
      return jsonResponse(
        413,
        { error: 'Request body exceeds the 4096 byte limit.', code: 'PAYLOAD_TOO_LARGE' },
        rateLimitHeaders(slot)
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return jsonResponse(
        400,
        { error: 'Invalid JSON body.', code: 'INVALID_JSON' },
        rateLimitHeaders(slot)
      );
    }

    const rawQuestion =
      parsed && typeof parsed === 'object' && 'question' in parsed
        ? (parsed as { question?: unknown }).question
        : undefined;

    if (typeof rawQuestion !== 'string') {
      return jsonResponse(
        400,
        { error: 'Question is required.', code: 'INVALID_QUESTION' },
        rateLimitHeaders(slot)
      );
    }

    const sanitized = sanitizeQuestion(rawQuestion);
    if (!sanitized) {
      return jsonResponse(
        400,
        {
          error: `Question must be 1-${MAX_QUESTION_CHARS} characters after stripping control characters.`,
          code: 'INVALID_QUESTION',
        },
        rateLimitHeaders(slot)
      );
    }

    question = sanitized;
    handedOff = true;
  } catch (err: unknown) {
    console.error('[api/chat] failed to prepare request:', err);
    return jsonResponse(
      500,
      { error: GENERIC_ERROR, code: 'INTERNAL_ERROR' },
      rateLimitHeaders(slot)
    );
  } finally {
    if (!handedOff) slot.release();
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;

      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Controller already closed by the runtime.
        }
      };

      const send = (event: string, data: unknown) => {
        if (closed) return;
        const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      try {
        if (request.signal.aborted) return;

        send('status', {
          phase: 'catalog',
          message: 'Loading S.H.I.E.L.D. entity catalog from Neo4j...',
        });

        const catalog = await getEntityCatalog();
        if (request.signal.aborted) return;

        const sessionId = crypto.randomUUID();
        let cypher = '';
        let feedback = '';
        let finalRows: Record<string, unknown>[] = [];
        let succeeded = false;

        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          if (request.signal.aborted) return;

          send('status', {
            phase: 'generating_cypher',
            message:
              attempt === 1
                ? 'Synthesizing Cypher query via Text2Cypher...'
                : `Revising Cypher query (Attempt ${attempt}/${MAX_ATTEMPTS})...`,
          });

          cypher = await generateCypher(question, catalog, feedback, sessionId);
          if (request.signal.aborted) return;

          const toolId = `neo4j-attempt-${attempt}`;
          const label =
            attempt === 1
              ? 'Neo4j Cypher Query'
              : `Neo4j Cypher Retry #${attempt - 1}`;

          send('tool_start', {
            id: toolId,
            attempt,
            label,
            cypher,
          });

          send('status', {
            phase: 'running_neo4j',
            message: `Executing read-only Cypher against Neo4j (Attempt ${attempt})...`,
          });

          const execResult = await executeReadOnlyCypher(cypher);
          if (request.signal.aborted) return;

          if (!execResult.ok) {
            send('tool_update', {
              id: toolId,
              status: execResult.status,
              error: execResult.error,
              durationMs: execResult.durationMs,
            });

            if (attempt < MAX_ATTEMPTS && execResult.status !== 'rejected') {
              feedback = `\nFix this rejected query: ${cypher}\nNeo4j error: ${execResult.error}`;
              continue;
            }
            // If rejected or exhausted retries, stop retrying
            if (execResult.status === 'rejected') {
              feedback = `\nThis query was rejected as non-read-only or invalid: ${cypher}\nReason: ${execResult.error}\nGenerate a single read-only MATCH query.`;
              if (attempt < MAX_ATTEMPTS) continue;
            }
            break;
          }

          const rows = execResult.rows || [];
          if (rows.length === 0 && attempt < MAX_ATTEMPTS) {
            send('tool_update', {
              id: toolId,
              status: 'empty_retry',
              error:
                'Neo4j returned 0 rows. Retrying with revised entity labels/relationships.',
              rowCount: 0,
              rows: [],
              durationMs: execResult.durationMs,
            });
            feedback = `\nThis query returned no rows: ${cypher}\nCheck entity labels and names, relationship types and direction against the schema. Preserve the original question.`;
            continue;
          }

          finalRows = rows;
          succeeded = true;
          send('tool_update', {
            id: toolId,
            status: 'success',
            rowCount: rows.length,
            rows: rows.slice(0, 50),
            durationMs: execResult.durationMs,
          });
          break;
        }

        if (request.signal.aborted) return;

        // Extract subgraph for the right-pane interactive HUD graph
        const mentionedNames = extractMentionedEntities(
          question,
          cypher,
          finalRows,
          catalog
        );

        if (mentionedNames.length > 0) {
          send('status', {
            phase: 'extracting_graph',
            message: `Mapping ${mentionedNames.length} matched graph entities...`,
          });
          try {
            const subgraph = await fetchSubgraphByNames(mentionedNames);
            if (subgraph.nodes.length > 0) {
              send('graph', subgraph);
            }
          } catch (err: unknown) {
            console.error('[api/chat] subgraph extraction failed:', err);
          }
        }

        if (request.signal.aborted) return;

        if (!succeeded) {
          send('answer', {
            text: 'Unable to retrieve valid evidence from the S.H.I.E.L.D. Neo4j graph after maximum retry attempts. Expand the Neo4j tool calls above to inspect the generated Cypher.',
          });
          return;
        }

        send('status', {
          phase: 'generating_answer',
          message: 'Composing S.H.I.E.L.D. intelligence response...',
        });

        const answer = await generateNaturalAnswer(question, finalRows, sessionId);
        send('answer', { text: answer });
      } catch (err: unknown) {
        console.error('[api/chat] request failed:', err);
        if (err instanceof OpenRouterError) {
          send('error', {
            message:
              err.code === 'RATE_LIMIT_429'
                ? 'The language model provider is rate limiting requests. Please retry in a few seconds.'
                : GENERIC_ERROR,
            code: err.code,
          });
        } else {
          send('error', { message: GENERIC_ERROR, code: 'INTERNAL_ERROR' });
        }
      } finally {
        slot.release();
        send('done', {});
        close();
      }
    },
    cancel() {
      slot.release();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      ...rateLimitHeaders(slot),
    },
  });
};

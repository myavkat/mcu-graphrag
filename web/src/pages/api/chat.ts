import type { APIRoute } from 'astro';
import {
  executeReadOnlyCypher,
  extractMentionedEntities,
  fetchSubgraphByNames,
  getEntityCatalog,
} from '../../lib/neo4j';
import {
  ASSISTANT_FALLBACK_SESSION_ID,
  ONEOFF_SESSION_ID,
  OpenRouterError,
  appendAnswerRequest,
  appendCypherAttempt,
  appendCypherRetry,
  buildUnifiedSystemPrompt,
  callOpenRouter,
  cleanCypherResponse,
  emptyUsage,
  mergeUsage,
  type ChatMessage,
  type HistoryMessage,
} from '../../lib/openrouter';
import {
  checkChatRateLimit,
  getClientIp,
  type RateLimitResult,
} from '../../lib/rateLimit';

const MAX_ATTEMPTS = 3;
/** 32 KB: 20 history messages x 1500 chars plus the question and JSON framing. */
const MAX_BODY_BYTES = 32768;
const MAX_QUESTION_CHARS = 500;
const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_CHARS = 1500;
const SESSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const GENERIC_ERROR =
  'The knowledge assistant is temporarily unavailable. Please retry shortly.';

type ChatMode = 'assistant' | 'oneoff';

interface PreparedChat {
  question: string;
  mode: ChatMode;
  sessionId: string;
  history: HistoryMessage[];
}

interface ValidationFailure {
  ok: false;
  error: string;
  code: string;
}

interface ValidationSuccess<T> {
  ok: true;
  value: T;
}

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

/**
 * Strips control characters but keeps newlines and tabs so multi-line prior
 * answers stay readable in the LLM history. Deterministic: the same stored
 * turn always sanitizes to the same text, which keeps cache prefixes stable.
 */
function sanitizeHistoryContent(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_HISTORY_CHARS);
}

function validateHistory(
  raw: unknown
): ValidationSuccess<HistoryMessage[]> | ValidationFailure {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'History must be an array.', code: 'INVALID_HISTORY' };
  }
  if (raw.length > MAX_HISTORY_MESSAGES) {
    return {
      ok: false,
      error: `History is limited to ${MAX_HISTORY_MESSAGES} messages.`,
      code: 'INVALID_HISTORY',
    };
  }

  const history: HistoryMessage[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const item: unknown = raw[index];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return {
        ok: false,
        error: 'Each history item must be an object with role and content.',
        code: 'INVALID_HISTORY',
      };
    }
    const record = item as Record<string, unknown>;
    const role = record.role;
    if (role !== 'user' && role !== 'assistant') {
      return {
        ok: false,
        error: 'Each history item role must be user or assistant.',
        code: 'INVALID_HISTORY',
      };
    }
    const expectedRole = index % 2 === 0 ? 'user' : 'assistant';
    if (role !== expectedRole) {
      return {
        ok: false,
        error: 'History must alternate user and assistant messages, starting with user.',
        code: 'INVALID_HISTORY',
      };
    }
    if (typeof record.content !== 'string') {
      return {
        ok: false,
        error: 'Each history message content must be a string.',
        code: 'INVALID_HISTORY',
      };
    }
    const content = sanitizeHistoryContent(record.content);
    if (!content) {
      return {
        ok: false,
        error: 'History messages must not be empty after sanitization.',
        code: 'INVALID_HISTORY',
      };
    }
    history.push({ role, content });
  }

  if (history.length > 0 && history[history.length - 1].role !== 'assistant') {
    return {
      ok: false,
      error: 'History must contain complete user and assistant turns.',
      code: 'INVALID_HISTORY',
    };
  }

  return { ok: true, value: history };
}

function prepareChat(body: unknown): ValidationSuccess<PreparedChat> | ValidationFailure {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Invalid JSON body.', code: 'INVALID_JSON' };
  }
  const record = body as Record<string, unknown>;

  const question = sanitizeQuestion(record.question);
  if (!question) {
    return {
      ok: false,
      error: `Question must be 1-${MAX_QUESTION_CHARS} characters after stripping control characters.`,
      code: 'INVALID_QUESTION',
    };
  }

  let mode: ChatMode = 'assistant';
  if (record.mode !== undefined) {
    if (record.mode !== 'assistant' && record.mode !== 'oneoff') {
      return {
        ok: false,
        error: "Mode must be either 'assistant' or 'oneoff'.",
        code: 'INVALID_MODE',
      };
    }
    mode = record.mode;
  }

  let sessionId = '';
  if (record.sessionId !== undefined && record.sessionId !== null && record.sessionId !== '') {
    if (
      typeof record.sessionId !== 'string' ||
      !SESSION_ID_PATTERN.test(record.sessionId)
    ) {
      return {
        ok: false,
        error: 'Session id must be a 1-64 character UUID or slug.',
        code: 'INVALID_SESSION_ID',
      };
    }
    sessionId = record.sessionId;
  }

  let history: HistoryMessage[] = [];
  if (mode === 'assistant') {
    const validatedHistory = validateHistory(record.history);
    if (!validatedHistory.ok) return validatedHistory;
    history = validatedHistory.value;
  }

  return { ok: true, value: { question, mode, sessionId, history } };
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

  let prepared: PreparedChat | null = null;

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
          {
            error: 'Request body exceeds the 32768 byte (32 KB) limit.',
            code: 'PAYLOAD_TOO_LARGE',
          },
          rateLimitHeaders(slot)
        );
      }
    }

    const rawBody = await readBodyWithinLimit(request, MAX_BODY_BYTES);
    if (rawBody === null) {
      return jsonResponse(
        413,
        {
          error: 'Request body exceeds the 32768 byte (32 KB) limit.',
          code: 'PAYLOAD_TOO_LARGE',
        },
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

    const validation = prepareChat(parsed);
    if (!validation.ok) {
      return jsonResponse(
        400,
        { error: validation.error, code: validation.code },
        rateLimitHeaders(slot)
      );
    }

    prepared = validation.value;
  } catch (err: unknown) {
    console.error('[api/chat] failed to prepare request:', err);
    return jsonResponse(
      500,
      { error: GENERIC_ERROR, code: 'INTERNAL_ERROR' },
      rateLimitHeaders(slot)
    );
  } finally {
    // The stream owns the slot once a request is accepted.
    if (!prepared) slot.release();
  }

  if (!prepared) {
    return jsonResponse(
      500,
      { error: GENERIC_ERROR, code: 'INTERNAL_ERROR' },
      rateLimitHeaders(slot)
    );
  }

  const { question, mode, history } = prepared;
  const sessionHeader =
    mode === 'oneoff'
      ? ONEOFF_SESSION_ID
      : prepared.sessionId || ASSISTANT_FALLBACK_SESSION_ID;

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

      // Aggregated across every LLM call in this turn.
      let usage = emptyUsage();

      try {
        if (request.signal.aborted) return;

        send('status', {
          phase: 'catalog',
          message: 'Loading S.H.I.E.L.D. entity catalog from Neo4j...',
        });

        const catalog = await getEntityCatalog();
        if (request.signal.aborted) return;

        // ONE static system prompt for Cypher, retries and answer synthesis.
        // It is a pure function of the canonical catalog, so repeated requests
        // hit the provider's KV prefix cache.
        const systemPrompt = buildUnifiedSystemPrompt(catalog);
        let conversation: ChatMessage[] = [
          { role: 'system', content: systemPrompt },
          ...(mode === 'assistant' ? history : []).map(
            (message): ChatMessage => ({
              role: message.role,
              content: message.content,
            })
          ),
        ];
        conversation = appendCypherAttempt(conversation, question);

        let cypher = '';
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

          // Appends to the SAME chain; never replaces earlier messages.
          const generation = await callOpenRouter(conversation, sessionHeader);
          if (request.signal.aborted) return;

          usage = mergeUsage(usage, generation.usage);
          send('usage', usage);

          cypher = cleanCypherResponse(generation.text);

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

            if (attempt >= MAX_ATTEMPTS) break;

            const errorText = execResult.error || 'Unknown Neo4j error';
            const feedback =
              execResult.status === 'rejected'
                ? `The previous statement was rejected as non-read-only or invalid: ${errorText}. Return one read-only MATCH query without procedures, writes, LOAD or CALL.`
                : `Neo4j returned an error: ${errorText}. Check the Cypher syntax, labels, relationship types and property names against the schema and the entity catalog. Preserve the original question.`;
            conversation = appendCypherRetry(conversation, cypher, feedback);
            continue;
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
            conversation = appendCypherRetry(
              conversation,
              cypher,
              'The previous statement returned 0 rows. Check label names, name spellings, aliases, relationship types and direction against the schema and the entity catalog. Preserve the original question.'
            );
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

        // Continue the SAME chain so answer synthesis reuses the entire
        // Cypher prompt and conversation prefix from the KV cache.
        conversation = appendAnswerRequest(conversation, cypher, finalRows);
        const answer = await callOpenRouter(conversation, sessionHeader);
        usage = mergeUsage(usage, answer.usage);
        send('usage', usage);
        send('answer', { text: answer.text });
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
        send('usage', usage);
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

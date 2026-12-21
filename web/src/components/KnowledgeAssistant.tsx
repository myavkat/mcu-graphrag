import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Send,
  Network,
  Sparkles,
  AlertCircle,
  Cpu,
  RotateCcw,
  Zap,
  MessagesSquare,
  Crosshair,
  Radio,
  History,
} from 'lucide-react';
import type { ChatMessage, GraphData, ToolCallStep } from '../lib/types';
import { soundEngine } from '../lib/sound';
import { ToolCallCard } from './ToolCallCard';

export interface KnowledgeAssistantHandle {
  submitQuestion: (question: string) => void;
}

interface KnowledgeAssistantProps {
  /**
   * Reports streaming state to the host shell so TopBar can animate Jarvis for
   * every query, whichever surface started it.
   */
  onBusyChange?: (busy: boolean) => void;
  onFocusGraph: (graph: GraphData) => void;
}

type ChatMode = 'assistant' | 'oneoff';

interface UsageTelemetry {
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
  cacheHitRate: number;
  llmCalls: number;
}

interface ThreadMessage extends ChatMessage {
  usage?: UsageTelemetry;
}

interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface StoredThreadMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  error?: string;
  toolCalls?: ToolCallStep[];
  usage?: UsageTelemetry;
}

interface StoredThreadPayload {
  version: 1;
  sessionId: string;
  updatedAt: string;
  messages: StoredThreadMessage[];
  history: HistoryTurn[];
}

interface LoadedThread {
  sessionId: string;
  messages: ThreadMessage[];
}

const THREAD_STORAGE_KEY = 'shield-assistant-thread-v1';
const MODE_STORAGE_KEY = 'shield-chat-mode-v1';
const THREAD_VERSION = 1;
const MAX_STORED_MESSAGES = 200;
const MAX_STORED_CYPHER_CHARS = 4000;
const MAX_HISTORY_MESSAGES = 20;
const MAX_REQUEST_BYTES = 32000;
const SESSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

const TOOL_STATUSES: readonly ToolCallStep['status'][] = [
  'running',
  'success',
  'syntax_error',
  'empty_retry',
  'rejected',
  'error',
];

const STARTER_PROMPTS = [
  { tag: 'ENTITY INFORMATION', question: 'How long is Avengers: Endgame?',
    accent: 'border-sky-400/35 text-sky-200 hover:border-sky-300' },
  { tag: 'RELATIONSHIP', question: 'Were Tony Stark and Thor teammates?',
    accent: 'border-amber-400/35 text-amber-200 hover:border-amber-300' },
  { tag: 'PATH-FINDING', question: 'How is the Eye of Agamotto connected to Jon Favreau?',
    accent: 'border-emerald-400/35 text-emerald-200 hover:border-emerald-300' },
  { tag: 'LISTING', question: 'Which movies and TV shows feature Ultron?',
    accent: 'border-cyan-400/35 text-cyan-200 hover:border-cyan-300' },
  { tag: 'COMPARISON', question: 'Who has more teammates, Tony Stark or Steve Rogers?',
    accent: 'border-violet-400/35 text-violet-200 hover:border-violet-300' },
];

const TOKEN_FORMAT = new Intl.NumberFormat('en-US');

function formatTokens(value: number): string {
  return TOKEN_FORMAT.format(Math.max(0, Math.round(value)));
}

function nowTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `thread-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isValidSessionId(value: unknown): value is string {
  return typeof value === 'string' && SESSION_ID_PATTERN.test(value);
}

function isChatMode(value: unknown): value is ChatMode {
  return value === 'assistant' || value === 'oneoff';
}

function readFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function sanitizeUsage(value: unknown): UsageTelemetry | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const promptTokens = readFiniteNumber(raw.promptTokens);
  if (promptTokens === null || promptTokens <= 0) return null;
  const cachedRaw = readFiniteNumber(raw.cachedTokens) ?? 0;
  const cachedTokens = Math.min(Math.max(cachedRaw, 0), promptTokens);
  const completionTokens = Math.max(readFiniteNumber(raw.completionTokens) ?? 0, 0);
  const llmCalls = Math.max(readFiniteNumber(raw.llmCalls) ?? 0, 0);
  const rateRaw = readFiniteNumber(raw.cacheHitRate);
  const cacheHitRate =
    rateRaw !== null && rateRaw >= 0
      ? Math.min(rateRaw, 1)
      : cachedTokens / promptTokens;
  return { promptTokens, cachedTokens, completionTokens, cacheHitRate, llmCalls };
}

function sanitizeStoredTool(value: unknown): ToolCallStep | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== 'string' || typeof raw.cypher !== 'string') return null;
  const rawStatus =
    typeof raw.status === 'string' &&
    (TOOL_STATUSES as readonly string[]).includes(raw.status)
      ? (raw.status as ToolCallStep['status'])
      : 'error';
  // A tool that was still running when the page closed never finished.
  if (rawStatus === 'running') return null;
  const tool: ToolCallStep = {
    id: raw.id,
    attempt:
      typeof raw.attempt === 'number' && Number.isFinite(raw.attempt)
        ? raw.attempt
        : 1,
    label:
      typeof raw.label === 'string' && raw.label
        ? raw.label
        : 'Neo4j Cypher Query',
    cypher: raw.cypher,
    status: rawStatus,
  };
  if (typeof raw.error === 'string' && raw.error) tool.error = raw.error;
  if (typeof raw.rowCount === 'number') tool.rowCount = raw.rowCount;
  if (typeof raw.durationMs === 'number') tool.durationMs = raw.durationMs;
  return tool;
}

function sanitizeStoredMessage(value: unknown): ThreadMessage | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.id !== 'string' ||
    (raw.role !== 'user' && raw.role !== 'assistant') ||
    typeof raw.content !== 'string' ||
    typeof raw.timestamp !== 'string'
  ) {
    return null;
  }
  const message: ThreadMessage = {
    id: raw.id,
    role: raw.role,
    content: raw.content,
    timestamp: raw.timestamp,
  };
  if (typeof raw.error === 'string' && raw.error) message.error = raw.error;
  if (Array.isArray(raw.toolCalls)) {
    const tools = raw.toolCalls
      .map(sanitizeStoredTool)
      .filter((tool): tool is ToolCallStep => tool !== null);
    if (tools.length > 0) message.toolCalls = tools;
  }
  const usage = sanitizeUsage(raw.usage);
  if (usage) message.usage = usage;
  return message;
}

function isHistoryTurn(value: unknown): value is HistoryTurn {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const raw = value as Record<string, unknown>;
  return (
    (raw.role === 'user' || raw.role === 'assistant') &&
    typeof raw.content === 'string' &&
    raw.content.trim().length > 0
  );
}

function isAlternatingPairList(history: HistoryTurn[]): boolean {
  if (history.length === 0 || history.length % 2 !== 0) return false;
  return history.every(
    (turn, index) => turn.role === (index % 2 === 0 ? 'user' : 'assistant')
  );
}

/**
 * Builds the clean LLM history pairs from completed turns. Errored or still
 * streaming answers are excluded, so the serialized history stays stable.
 */
function deriveHistory(messages: ThreadMessage[]): HistoryTurn[] {
  const turns: HistoryTurn[] = [];
  let index = 0;
  while (index + 1 < messages.length) {
    const user = messages[index];
    const assistant = messages[index + 1];
    if (
      user.role === 'user' &&
      assistant.role === 'assistant' &&
      assistant.content.trim().length > 0 &&
      !assistant.error
    ) {
      turns.push(
        { role: 'user', content: user.content },
        { role: 'assistant', content: assistant.content }
      );
      index += 2;
    } else {
      index += 1;
    }
  }
  return turns.slice(-MAX_HISTORY_MESSAGES);
}

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

/**
 * Drops the oldest turns until the serialized request fits the 32 KB API
 * limit. The newest pairs are kept, so recent follow-up context survives.
 */
function fitHistory(
  history: HistoryTurn[],
  question: string,
  sessionId: string
): HistoryTurn[] {
  let candidate = history;
  while (candidate.length > 0) {
    const body = JSON.stringify({
      question,
      mode: 'assistant',
      sessionId,
      history: candidate,
    });
    if (utf8ByteLength(body) <= MAX_REQUEST_BYTES) return candidate;
    candidate = candidate.slice(2);
  }
  return [];
}

function toStoredMessage(message: ThreadMessage): StoredThreadMessage {
  const stored: StoredThreadMessage = {
    id: message.id,
    role: message.role,
    content: message.content,
    timestamp: message.timestamp,
  };
  if (message.error) stored.error = message.error;
  if (message.usage) stored.usage = message.usage;
  if (message.toolCalls && message.toolCalls.length > 0) {
    stored.toolCalls = message.toolCalls.map((tool) => {
      const lean: ToolCallStep = {
        id: tool.id,
        attempt: tool.attempt,
        label: tool.label,
        cypher: tool.cypher.slice(0, MAX_STORED_CYPHER_CHARS),
        status: tool.status,
      };
      if (tool.error) lean.error = tool.error.slice(0, 1200);
      if (typeof tool.rowCount === 'number') lean.rowCount = tool.rowCount;
      if (typeof tool.durationMs === 'number') lean.durationMs = tool.durationMs;
      return lean;
    });
  }
  return stored;
}

function loadStoredThread(): LoadedThread {
  const fresh: LoadedThread = { sessionId: createSessionId(), messages: [] };
  if (typeof window === 'undefined') return fresh;

  try {
    const raw = window.localStorage.getItem(THREAD_STORAGE_KEY);
    if (!raw) return fresh;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fresh;
    const payload = parsed as Partial<StoredThreadPayload>;
    if (payload.version !== THREAD_VERSION) return fresh;

    const sessionId = isValidSessionId(payload.sessionId)
      ? payload.sessionId
      : fresh.sessionId;

    const rawMessages: unknown[] = Array.isArray(payload.messages)
      ? payload.messages
      : [];
    const messages = rawMessages
      .map(sanitizeStoredMessage)
      .filter((message): message is ThreadMessage => message !== null);

    if (messages.length === 0 && Array.isArray(payload.history)) {
      const history = (payload.history as unknown[])
        .filter(isHistoryTurn)
        .slice(-MAX_HISTORY_MESSAGES);
      if (isAlternatingPairList(history)) {
        return {
          sessionId,
          messages: history.map((turn, index) => ({
            id: `restored-${index}`,
            role: turn.role,
            content: turn.content,
            timestamp: '--:--:--',
          })),
        };
      }
    }

    return { sessionId, messages };
  } catch {
    return fresh;
  }
}

function saveStoredThread(sessionId: string, messages: ThreadMessage[]): void {
  if (typeof window === 'undefined' || !sessionId) return;

  const persistable = messages.filter((message) =>
    message.role === 'user'
      ? message.content.trim().length > 0
      : !message.isStreaming &&
        (message.content.trim().length > 0 || Boolean(message.error))
  );

  const payload: StoredThreadPayload = {
    version: THREAD_VERSION,
    sessionId,
    updatedAt: new Date().toISOString(),
    messages: persistable.slice(-MAX_STORED_MESSAGES).map(toStoredMessage),
    history: deriveHistory(messages),
  };

  try {
    window.localStorage.setItem(THREAD_STORAGE_KEY, JSON.stringify(payload));
  } catch (err: unknown) {
    console.warn('[KnowledgeAssistant] failed to persist assistant thread:', err);
    try {
      const withoutTools: StoredThreadPayload = {
        ...payload,
        messages: payload.messages.map((message) => {
          const lean = { ...message };
          delete lean.toolCalls;
          return lean;
        }),
      };
      window.localStorage.setItem(THREAD_STORAGE_KEY, JSON.stringify(withoutTools));
    } catch {
      // Storage is full or unavailable; the thread still works in memory.
    }
  }
}

function formatHttpError(
  status: number,
  rawBody: string,
  retryAfterHeader: string | null
): string {
  let message = '';
  let retryAfter = Number(retryAfterHeader);
  try {
    const data = JSON.parse(rawBody) as {
      error?: unknown;
      retryAfterSeconds?: unknown;
    };
    if (typeof data.error === 'string') message = data.error;
    if (typeof data.retryAfterSeconds === 'number') retryAfter = data.retryAfterSeconds;
  } catch {
    // Non-JSON error body; fall back to a status-based message.
  }

  const waitSeconds =
    Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 0;

  if (status === 429) {
    return waitSeconds > 0
      ? `Rate limit reached. Wait ${waitSeconds}s before the next transmission.`
      : 'Rate limit reached. Wait a moment before the next transmission.';
  }
  if (status === 413) {
    return 'Request exceeds the 32 KB limit. Start a new thread to reset context.';
  }
  if (status === 400) {
    return message
      ? `Request rejected: ${message}`
      : 'Request rejected. Start a new thread and retry.';
  }
  if (status === 403) {
    return 'This request was blocked by the origin policy. Reload the page and retry.';
  }
  return message ? `HTTP ${status}: ${message}` : `Request failed (HTTP ${status}).`;
}

async function consumeSse(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: string, payload: Record<string, unknown>) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const frames = buffer.split('\n\n');
    buffer = frames.pop() || '';

    for (const frame of frames) {
      let eventName = 'message';
      const dataLines: string[] = [];

      for (const line of frame.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) continue;

      let payload: unknown;
      try {
        payload = JSON.parse(dataLines.join('\n'));
      } catch {
        continue;
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        continue;
      }
      onEvent(eventName, payload as Record<string, unknown>);
    }
  }
}

const UsagePill: React.FC<{ usage?: UsageTelemetry }> = ({ usage }) => {
  if (!usage || usage.promptTokens <= 0) return null;

  const percent = Math.round(
    Math.min(Math.max(usage.cacheHitRate, 0), 1) * 100
  );
  const tone =
    percent >= 70
      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
      : percent >= 40
        ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-300'
        : 'border-sky-400/35 bg-sky-500/10 text-sky-300/90';
  const calls = `${usage.llmCalls} LLM call${usage.llmCalls === 1 ? '' : 's'}`;

  return (
    <span
      className={`flex shrink-0 items-center gap-1 border px-1.5 py-0.5 font-mono-tech text-[9px] tracking-[0.12em] uppercase ${tone}`}
      title={`KV prefix cache: ${formatTokens(usage.cachedTokens)} cached / ${formatTokens(
        usage.promptTokens
      )} prompt tokens | ${formatTokens(usage.completionTokens)} completion tokens | ${calls}`}
    >
      <Zap className="h-2.5 w-2.5" />
      KV CACHE {percent}%
    </span>
  );
};

export const KnowledgeAssistant = forwardRef<
  KnowledgeAssistantHandle,
  KnowledgeAssistantProps
>(({ onBusyChange, onFocusGraph }, ref) => {
  const [thread, setThreadState] = useState<ThreadMessage[]>([]);
  const threadRef = useRef<ThreadMessage[]>([]);
  const [oneOffMessages, setOneOffMessages] = useState<ThreadMessage[]>([]);
  const [mode, setMode] = useState<ChatMode>('assistant');
  const [sessionId, setSessionId] = useState('');
  const [storageReady, setStorageReady] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);
  const [input, setInput] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const busy = localBusy;

  // Publish streaming state so the host shell animates Jarvis for every query,
  // including the ones started from the news panel or a dossier.
  useEffect(() => {
    onBusyChange?.(localBusy);
  }, [localBusy, onBusyChange]);

  const updateThread = useCallback(
    (updater: (previous: ThreadMessage[]) => ThreadMessage[]) => {
      const next = updater(threadRef.current);
      threadRef.current = next;
      setThreadState(next);
    },
    []
  );

  // Hydrate persisted thread + mode after hydration so SSR markup is stable.
  useEffect(() => {
    const loaded = loadStoredThread();
    threadRef.current = loaded.messages;
    setThreadState(loaded.messages);
    setSessionId(loaded.sessionId);

    let storedMode: ChatMode = 'assistant';
    try {
      const rawMode = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (isChatMode(rawMode)) storedMode = rawMode;
    } catch {
      // Storage unavailable; keep the default mode.
    }
    setMode(storedMode);
    setStorageReady(true);
  }, []);

  // Persist the assistant thread (debounced to avoid streaming write storms).
  useEffect(() => {
    if (!storageReady || !sessionId) return;
    const timer = window.setTimeout(() => {
      saveStoredThread(sessionId, threadRef.current);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [thread, sessionId, storageReady]);

  const visibleMessages = mode === 'assistant' ? thread : oneOffMessages;
  const contextTurns = Math.floor(deriveHistory(thread).length / 2);

  useEffect(() => {
    stickToBottomRef.current = true;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages, mode]);

  // Keep the newest message pinned when the pane itself changes size, for
  // example when the mobile graph stacks above the chat or the split opens.
  useEffect(() => {
    const el = messagesRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (stickToBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleModeChange = (next: ChatMode) => {
    if (next === mode || busy) return;
    soundEngine.play('ui_toggle');
    setMode(next);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // Storage unavailable; the mode still switches for this session.
    }
  };

  const handleNewThread = () => {
    if (busy) return;
    soundEngine.play('ui_click');
    const nextSession = createSessionId();
    setSessionId(nextSession);
    threadRef.current = [];
    setThreadState([]);
    saveStoredThread(nextSession, []);
  };

  const runQuery = async (rawQuestion: string, queryMode: ChatMode = mode) => {
    const question = rawQuestion.trim();
    if (!question || busy) return;

    const turnMode = queryMode;
    const history =
      turnMode === 'assistant' ? deriveHistory(threadRef.current) : [];
    const activeSession = sessionId || createSessionId();
    if (turnMode === 'assistant' && !sessionId) {
      setSessionId(activeSession);
    }

    const stamp = Date.now();
    const userMessage: ThreadMessage = {
      id: `ka-user-${stamp}`,
      role: 'user',
      content: question,
      timestamp: nowTime(),
    };
    const assistantId = `ka-assistant-${stamp + 1}`;
    const placeholder: ThreadMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: nowTime(),
      statusText: 'Connecting to S.H.I.E.L.D. Knowledge Graph...',
      toolCalls: [],
      isStreaming: true,
    };

    if (turnMode === 'assistant') {
      updateThread((previous) => [...previous, userMessage, placeholder]);
    } else {
      setOneOffMessages((previous) => [...previous, userMessage, placeholder]);
    }

    setLocalBusy(true);
    soundEngine.play('chat_send');

    const patchAssistant = (updater: (message: ThreadMessage) => ThreadMessage) => {
      if (turnMode === 'assistant') {
        updateThread((previous) =>
          previous.map((message) =>
            message.id === assistantId ? updater(message) : message
          )
        );
      } else {
        setOneOffMessages((previous) =>
          previous.map((message) =>
            message.id === assistantId ? updater(message) : message
          )
        );
      }
    };

    try {
      const payload: Record<string, unknown> = {
        question,
        mode: turnMode,
      };
      if (turnMode === 'assistant') {
        payload.sessionId = activeSession;
        payload.history = fitHistory(history, question, activeSession);
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok || !response.body) {
        const rawError = await response.text().catch(() => '');
        const message = formatHttpError(
          response.status,
          rawError,
          response.headers.get('retry-after')
        );
        patchAssistant((current) => ({
          ...current,
          isStreaming: false,
          statusText: undefined,
          error: message,
        }));
        soundEngine.play('tool_error');
        return;
      }

      await consumeSse(response.body, (eventName, event) => {
        if (eventName === 'status') {
          if (typeof event.message === 'string' && event.message) {
            const statusText = event.message;
            patchAssistant((current) => ({ ...current, statusText }));
          }
          return;
        }

        if (eventName === 'usage') {
          const usage = sanitizeUsage(event);
          if (usage) {
            patchAssistant((current) => ({ ...current, usage }));
          }
          return;
        }

        if (eventName === 'tool_start') {
          if (typeof event.id !== 'string' || !event.id) return;
          const tool: ToolCallStep = {
            id: event.id,
            attempt:
              typeof event.attempt === 'number' && Number.isFinite(event.attempt)
                ? event.attempt
                : 1,
            label:
              typeof event.label === 'string' && event.label
                ? event.label
                : 'Neo4j Cypher Query',
            cypher: typeof event.cypher === 'string' ? event.cypher : '',
            status: 'running',
          };
          patchAssistant((current) => {
            const existing = current.toolCalls || [];
            return {
              ...current,
              toolCalls: existing.some((entry) => entry.id === tool.id)
                ? existing.map((entry) => (entry.id === tool.id ? tool : entry))
                : [...existing, tool],
            };
          });
          soundEngine.play('tool_start');
          return;
        }

        if (eventName === 'tool_update') {
          if (typeof event.id !== 'string' || !event.id) return;
          const toolId = event.id;
          const rawStatus = typeof event.status === 'string' ? event.status : '';
          const nextStatus = (TOOL_STATUSES as readonly string[]).includes(rawStatus)
            ? (rawStatus as ToolCallStep['status'])
            : null;

          patchAssistant((current) => ({
            ...current,
            toolCalls: (current.toolCalls || []).map((tool) =>
              tool.id === toolId
                ? {
                    ...tool,
                    status: nextStatus ?? tool.status,
                    error:
                      typeof event.error === 'string' && event.error
                        ? event.error
                        : undefined,
                    rowCount:
                      typeof event.rowCount === 'number'
                        ? event.rowCount
                        : tool.rowCount,
                    rows: Array.isArray(event.rows)
                      ? (event.rows as Record<string, unknown>[])
                      : tool.rows,
                    durationMs:
                      typeof event.durationMs === 'number'
                        ? event.durationMs
                        : tool.durationMs,
                  }
                : tool
            ),
          }));

          if (nextStatus === 'success') {
            soundEngine.play('tool_success');
          } else if (
            nextStatus === 'syntax_error' ||
            nextStatus === 'rejected' ||
            nextStatus === 'error'
          ) {
            soundEngine.play('tool_error');
          }
          return;
        }

        if (eventName === 'graph') {
          const graph = event as unknown as GraphData;
          if (
            !Array.isArray(graph.nodes) ||
            graph.nodes.length === 0 ||
            !Array.isArray(graph.edges)
          ) {
            return;
          }
          patchAssistant((current) => ({ ...current, graph }));
          onFocusGraph(graph);
          return;
        }

        if (eventName === 'answer') {
          const text = typeof event.text === 'string' ? event.text : '';
          patchAssistant((current) => ({
            ...current,
            content: text,
            statusText: undefined,
          }));
          soundEngine.play('answer_ready');
          return;
        }

        if (eventName === 'error') {
          patchAssistant((current) => ({
            ...current,
            error:
              typeof event.message === 'string' && event.message
                ? event.message
                : 'Unknown error',
            statusText: undefined,
          }));
          soundEngine.play('tool_error');
          return;
        }

        if (eventName === 'done') {
          patchAssistant((current) => ({
            ...current,
            isStreaming: false,
            statusText: undefined,
          }));
        }
      });
    } catch (err: unknown) {
      const message =
        (err as Error)?.message || 'Connection lost while streaming response.';
      patchAssistant((current) =>
        current.error
          ? { ...current, isStreaming: false, statusText: undefined }
          : {
              ...current,
              isStreaming: false,
              statusText: undefined,
              error: message,
            }
      );
      soundEngine.play('tool_error');
    } finally {
      patchAssistant((current) => ({
        ...current,
        isStreaming: false,
        statusText: undefined,
      }));
      setLocalBusy(false);
    }
  };

  // Keep the latest pipeline closure reachable from the imperative handle, so
  // external callers always use the current mode, session and graph callback.
  const runQueryRef = useRef(runQuery);
  runQueryRef.current = runQuery;

  useImperativeHandle(
    ref,
    () => ({
      submitQuestion: (question: string) => {
        void runQueryRef.current(question);
      },
    }),
    []
  );

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    void runQuery(trimmed);
  };

  const modeAccent =
    mode === 'assistant'
      ? 'bg-sky-500/20 text-sky-100 shadow-[inset_0_0_10px_rgba(56,189,248,0.18)]'
      : 'bg-amber-500/20 text-amber-100 shadow-[inset_0_0_10px_rgba(245,158,11,0.18)]';

  return (
    <section className="flex h-full flex-col bg-slate-950/75 backdrop-blur-md md:border-r md:border-sky-400/20">
      {/* Panel Header */}
      <div className="flex items-center justify-between gap-3 border-b border-sky-400/20 bg-sky-950/25 px-3 py-2.5 sm:px-4 sm:py-3 md:h-14 md:py-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center border border-sky-400/50 bg-sky-500/15 text-sky-300 hud-chamfer-sm">
            <Cpu className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xs md:text-sm font-bold tracking-[0.18em] text-sky-100 uppercase">
              KNOWLEDGE ASSISTANT
            </h2>
            <p className="hidden lg:block font-mono-tech text-[10px] tracking-[0.14em] text-sky-400/70 uppercase">
              S.H.I.E.L.D. TEXT2CYPHER // NEO4J GRAPHRAG
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 font-mono-tech text-[10px] tracking-wider text-emerald-300/90">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              busy ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
            }`}
          />
          {busy ? 'QUERYING' : 'ONLINE'}
        </div>
      </div>

      {/* Mode / memory toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-sky-400/15 bg-slate-950/80 px-2 py-1 sm:px-3">
        <div
          role="group"
          aria-label="Conversation mode"
          className="flex items-center gap-0.5 border border-sky-400/20 bg-slate-900/60 p-0.5 hud-chamfer-sm"
        >
          <button
            type="button"
            aria-pressed={mode === 'assistant'}
            disabled={busy}
            onClick={() => handleModeChange('assistant')}
            className={`flex min-h-8 items-center justify-center gap-1 px-2 py-1.5 font-mono-tech text-[9px] tracking-[0.14em] uppercase transition disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
              mode === 'assistant'
                ? modeAccent
                : 'text-sky-400/60 hover:text-sky-200'
            }`}
            title="Persistent multi-turn assistant thread"
          >
            <MessagesSquare className="h-3 w-3" />
            ASSISTANT
          </button>
          <button
            type="button"
            aria-pressed={mode === 'oneoff'}
            disabled={busy}
            onClick={() => handleModeChange('oneoff')}
            className={`flex min-h-8 items-center justify-center gap-1 px-2 py-1.5 font-mono-tech text-[9px] tracking-[0.14em] uppercase transition disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
              mode === 'oneoff'
                ? modeAccent
                : 'text-sky-400/60 hover:text-sky-200'
            }`}
            title="Stateless single-shot query tool"
          >
            <Crosshair className="h-3 w-3" />
            ONE-OFF
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {mode === 'assistant' ? (
            <>
              <span
                className="flex shrink-0 items-center gap-1 font-mono-tech text-[9px] tracking-[0.14em] text-sky-400/65"
                title="Completed turns sent as conversation context with each request."
              >
                <History className="h-3 w-3" />
                {contextTurns > 0
                  ? `CTX: ${contextTurns} ${contextTurns === 1 ? 'TURN' : 'TURNS'}`
                  : 'CTX: NEW'}
              </span>
              <button
                type="button"
                onClick={handleNewThread}
                disabled={busy || thread.length === 0}
                aria-label="Start a new assistant thread"
                title="NEW THREAD // clear saved context and rotate session"
                className="flex h-8 w-8 shrink-0 items-center justify-center border border-sky-400/30 bg-slate-900/70 text-sky-300/80 transition hover:border-amber-400/60 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </>
          ) : (
            <span className="flex shrink-0 items-center gap-1 font-mono-tech text-[9px] tracking-[0.14em] text-amber-300/70">
              <Radio className="h-3 w-3" />
              STATELESS
            </span>
          )}
        </div>
      </div>

      {/* Chat Messages Area */}
      <div
        ref={messagesRef}
        onScroll={(event) => {
          const el = event.currentTarget;
          stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
        className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-3 sm:px-4 hud-scroll"
      >
        {visibleMessages.length === 0 ? (
          <div className="flex h-full flex-col justify-end py-1">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-mono-tech text-[10px] tracking-[0.2em] text-sky-400/75 uppercase">
                {mode === 'assistant' ? (
                  <Sparkles className="h-3 w-3" />
                ) : (
                  <Crosshair className="h-3 w-3" />
                )}
                <span>
                  {mode === 'assistant'
                    ? 'PERSISTENT THREAD READY'
                    : 'ONE-OFF QUERY WORKSPACE'}
                </span>
              </div>
              <p className="font-mono-tech text-[10px] leading-relaxed text-sky-400/55">
                {mode === 'assistant'
                  ? 'Follow-ups reuse this thread. Messages and the thread session are stored in this browser.'
                  : 'Every transmission is independent. The saved Assistant thread stays untouched.'}
              </p>
              <div className="grid grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.question}
                    type="button"
                    disabled={busy}
                    onClick={() => void runQuery(item.question)}
                    className={`group flex items-center justify-between gap-2 border bg-slate-900/70 px-3 py-2.5 text-left transition hover:bg-sky-950/50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer hud-chamfer-sm ${item.accent}`}
                  >
                    <span className="text-sm font-medium">{item.question}</span>
                    <span className="shrink-0 font-mono-tech text-[9px] tracking-[0.16em] opacity-75 group-hover:opacity-100">
                      [{item.tag}]
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] border border-amber-400/45 bg-amber-950/25 px-3.5 py-2.5 hud-chamfer-sm">
                    <div className="mb-1 flex items-center justify-end gap-2 font-mono-tech text-[10px] tracking-[0.15em] text-amber-300/80 uppercase">
                      <span>J.A.R.V.I.S.</span>
                      <span className="text-amber-500/60">{msg.timestamp}</span>
                    </div>
                    <p className="text-sm font-medium text-amber-50">{msg.content}</p>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="w-full border border-sky-400/25 bg-slate-900/75 px-3.5 py-3 hud-chamfer-sm">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono-tech text-[10px] tracking-[0.15em] text-sky-400/80 uppercase">
                    <span className="shrink-0">S.H.I.E.L.D. ASSISTANT</span>
                    <div className="ml-auto flex min-w-0 shrink-0 items-center gap-2">
                      <UsagePill usage={msg.usage} />
                      <span className="shrink-0 text-sky-500/60">{msg.timestamp}</span>
                    </div>
                  </div>

                  {/* Collapsible Neo4j Tool Calls */}
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="mb-2.5">
                      {msg.toolCalls.map((tool) => (
                        <ToolCallCard key={tool.id} tool={tool} />
                      ))}
                    </div>
                  )}

                  {/* Live streaming status indicator */}
                  {msg.isStreaming && msg.statusText && (
                    <div className="mb-2 flex items-center gap-2 font-mono-tech text-[11px] text-sky-300/85">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-sky-400 animate-ping" />
                      <span>{msg.statusText}</span>
                    </div>
                  )}

                  {/* Error banner */}
                  {msg.error && (
                    <div className="mb-2 flex items-start gap-2 border border-red-500/50 bg-red-950/40 p-2.5 text-xs text-red-200">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                      <span className="font-mono-tech leading-relaxed">{msg.error}</span>
                    </div>
                  )}

                  {/* Natural language response */}
                  {msg.content && (
                    <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-sky-50">
                      {msg.content}
                    </p>
                  )}

                  {/* Quick button to focus this message's graph on the right pane */}
                  {msg.graph && msg.graph.nodes.length > 0 && (
                    <div className="mt-3 flex items-center justify-between border-t border-sky-400/15 pt-2.5">
                      <span className="font-mono-tech text-[10px] tracking-wider text-sky-400/75 uppercase">
                        {msg.graph.nodes.length} NODES · {msg.graph.edges.length} LINKS MAPPED
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.play('ui_click');
                          onFocusGraph(msg.graph!);
                        }}
                        className="flex items-center gap-1.5 border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-mono-tech text-[10px] tracking-[0.15em] text-sky-200 uppercase transition hover:border-sky-300 hover:bg-sky-500/25 cursor-pointer"
                      >
                        <Network className="h-3 w-3" />
                        FOCUS GRAPH
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-sky-400/20 bg-slate-950/90 p-2.5 sm:p-3"
      >
        <div className="flex items-center gap-2 border border-sky-400/35 bg-slate-900/90 px-2.5 py-1.5 focus-within:border-amber-400/70 focus-within:shadow-[0_0_16px_rgba(245,158,11,0.18)] transition sm:px-3 sm:py-2 hud-chamfer-sm">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            placeholder={
              mode === 'assistant'
                ? 'Ask the Knowledge Graph...'
                : 'One-off query...'
            }
            className="w-full bg-transparent text-sm text-sky-50 placeholder-sky-400/45 outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-amber-400/60 bg-amber-500/20 text-amber-300 transition hover:bg-amber-500/35 disabled:opacity-35 cursor-pointer"
            title="Transmit Query"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
});

KnowledgeAssistant.displayName = 'KnowledgeAssistant';

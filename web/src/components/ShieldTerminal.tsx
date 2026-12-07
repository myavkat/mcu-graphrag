import React, { useCallback, useState } from 'react';
import type { ChatMessage, GraphData, ToolCallStep } from '../lib/types';
import { BreachIntro } from './BreachIntro';
import { TopBar } from './TopBar';
import { KnowledgeAssistant } from './KnowledgeAssistant';
import { LatestNews } from './LatestNews';
import { GraphCanvas } from './GraphCanvas';
import { DossierModal } from './DossierModal';

function nowTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function formatChatHttpError(
  status: number,
  rawBody: string,
  retryAfterHeader: string | null
): string {
  let errorMessage = '';
  let retryAfter = Number(retryAfterHeader);

  try {
    const data = JSON.parse(rawBody) as {
      error?: unknown;
      retryAfterSeconds?: unknown;
    };
    if (typeof data.error === 'string') errorMessage = data.error;
    if (typeof data.retryAfterSeconds === 'number') retryAfter = data.retryAfterSeconds;
  } catch {
    // Non-JSON error body; fall back to a status-based message.
  }

  const waitSeconds =
    Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 0;

  if (status === 429) {
    return waitSeconds > 0
      ? `Rate limit reached. Please wait ${waitSeconds}s before sending another question.`
      : 'Rate limit reached. Please wait a moment before sending another question.';
  }
  if (status === 413) {
    return 'Question is too large. Shorten it and try again (limit: 4 KB).';
  }
  if (status === 403) {
    return 'This request was blocked by the origin policy. Reload the page and try again.';
  }
  if (status === 415) {
    return 'Unsupported request format. Reload the page and try again.';
  }
  return errorMessage ? `HTTP ${status}: ${errorMessage}` : `Request failed (HTTP ${status}).`;
}

export const ShieldTerminal: React.FC = () => {
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  const [rightView, setRightView] = useState<'news' | 'graph'>('news');
  const [activeGraph, setActiveGraph] = useState<GraphData | null>(null);
  const [activeDossierSlug, setActiveDossierSlug] = useState<string | null>(null);

  const handleReplayIntro = () => {
    setIntroKey((k) => k + 1);
    setShowIntro(true);
  };

  const handleLoadFullGraph = useCallback(async () => {
    try {
      const res = await fetch('/api/graph');
      if (!res.ok) return;
      const data = (await res.json()) as GraphData;
      if (data.nodes && data.nodes.length > 0) {
        setActiveGraph(data);
        setRightView('graph');
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  const handleSendQuestion = useCallback(async (question: string) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: nowTime(),
    };
    const assistantId = `assistant-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: nowTime(),
      statusText: 'Connecting to S.H.I.E.L.D. Knowledge Graph...',
      toolCalls: [],
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
    setIsBusy(true);

    const updateAssistant = (updater: (m: ChatMessage) => ChatMessage) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? updater(m) : m))
      );
    };

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });

      if (!response.ok || !response.body) {
        const errText = await response.text().catch(() => '');
        updateAssistant((m) => ({
          ...m,
          isStreaming: false,
          statusText: undefined,
          error: formatChatHttpError(
            response.status,
            errText,
            response.headers.get('retry-after')
          ),
        }));
        setIsBusy(false);
        return;
      }

      const reader = response.body.getReader();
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
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(dataLines.join('\n'));
          } catch {
            continue;
          }

          if (eventName === 'status') {
            updateAssistant((m) => ({
              ...m,
              statusText: String(payload.message || ''),
            }));
          } else if (eventName === 'tool_start') {
            const newTool: ToolCallStep = {
              id: String(payload.id),
              attempt: Number(payload.attempt || 1),
              label: String(payload.label || 'Neo4j Cypher Query'),
              cypher: String(payload.cypher || ''),
              status: 'running',
            };
            updateAssistant((m) => ({
              ...m,
              toolCalls: [...(m.toolCalls || []), newTool],
            }));
          } else if (eventName === 'tool_update') {
            const toolId = String(payload.id);
            updateAssistant((m) => ({
              ...m,
              toolCalls: (m.toolCalls || []).map((t) =>
                t.id === toolId
                  ? {
                      ...t,
                      status: (payload.status as ToolCallStep['status']) || t.status,
                      error: payload.error ? String(payload.error) : undefined,
                      rowCount:
                        typeof payload.rowCount === 'number'
                          ? payload.rowCount
                          : t.rowCount,
                      rows: Array.isArray(payload.rows)
                        ? (payload.rows as Record<string, unknown>[])
                        : t.rows,
                      durationMs:
                        typeof payload.durationMs === 'number'
                          ? payload.durationMs
                          : t.durationMs,
                    }
                  : t
              ),
            }));
          } else if (eventName === 'graph') {
            const g = payload as unknown as GraphData;
            if (g.nodes && g.nodes.length > 0) {
              setActiveGraph(g);
              setRightView('graph');
              updateAssistant((m) => ({ ...m, graph: g }));
            }
          } else if (eventName === 'answer') {
            updateAssistant((m) => ({
              ...m,
              content: String(payload.text || ''),
              statusText: undefined,
            }));
          } else if (eventName === 'error') {
            updateAssistant((m) => ({
              ...m,
              error: String(payload.message || 'Unknown error'),
              statusText: undefined,
            }));
          } else if (eventName === 'done') {
            updateAssistant((m) => ({
              ...m,
              isStreaming: false,
              statusText: undefined,
            }));
          }
        }
      }
    } catch (err: unknown) {
      updateAssistant((m) => ({
        ...m,
        isStreaming: false,
        statusText: undefined,
        error: (err as Error)?.message || 'Connection lost while streaming response.',
      }));
    } finally {
      updateAssistant((m) => ({ ...m, isStreaming: false, statusText: undefined }));
      setIsBusy(false);
    }
  }, []);

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden">
      {/* Subtle CRT scanlines overlay */}
      <div className="pointer-events-none fixed inset-0 z-40 hud-scanlines" />

      {/* Initial J.A.R.V.I.S. Breach Animation */}
      {showIntro && (
        <BreachIntro key={introKey} onComplete={() => setShowIntro(false)} />
      )}

      {/* Main S.H.I.E.L.D. Database Interface */}
      <TopBar
        isJarvisActive={isBusy}
        rightView={rightView}
        hasGraph={Boolean(activeGraph && activeGraph.nodes.length > 0)}
        onToggleRightView={setRightView}
        onLoadFullGraph={handleLoadFullGraph}
        onReplayIntro={handleReplayIntro}
      />

      {/* Desktop: Split Screen (Left Chat 5 cols | Right News or Graph 7 cols)
          Mobile (< lg): NO News section — Graph stacks ON TOP of Chat when active; fits 100dvh with zero page scroll */}
      <main className="relative z-10 flex flex-1 min-h-0 flex-col overflow-hidden lg:grid lg:grid-cols-12">
        {/* Mobile-only top-stacked Graph View (appears on top of chat when a query returns a graph) */}
        {rightView === 'graph' && activeGraph && (
          <div className="h-[44%] shrink-0 border-b border-sky-400/30 overflow-hidden lg:hidden">
            <GraphCanvas
              graph={activeGraph}
              onSelectNode={(slug) => setActiveDossierSlug(slug)}
              onBackToNews={() => setRightView('news')}
              onLoadFullGraph={handleLoadFullGraph}
              isMobileCompact
            />
          </div>
        )}

        {/* Left Pane on desktop / Full or Bottom Pane on mobile: Knowledge Assistant */}
        <div className="flex-1 min-h-0 overflow-hidden lg:col-span-5 lg:h-full">
          <KnowledgeAssistant
            messages={messages}
            isBusy={isBusy}
            onSendQuestion={handleSendQuestion}
            onFocusGraph={(g) => {
              setActiveGraph(g);
              setRightView('graph');
            }}
          />
        </div>

        {/* Desktop-only Right Pane: Latest News <-> Full Graph View */}
        <div className="hidden lg:block lg:col-span-7 min-h-0 h-full overflow-hidden">
          {rightView === 'graph' && activeGraph ? (
            <GraphCanvas
              graph={activeGraph}
              onSelectNode={(slug) => setActiveDossierSlug(slug)}
              onBackToNews={() => setRightView('news')}
              onLoadFullGraph={handleLoadFullGraph}
            />
          ) : (
            <LatestNews
              onOpenDossier={(slug) => setActiveDossierSlug(slug)}
              onRunQuery={handleSendQuestion}
              onLoadFullGraph={handleLoadFullGraph}
            />
          )}
        </div>
      </main>

      <footer className="relative z-10 shrink-0 border-t border-sky-500/20 bg-slate-950/90 px-3 py-1 text-center font-mono text-[10px] leading-tight text-sky-200/55">
        Unofficial, non-commercial fan-made academic project. Not affiliated with, endorsed by, or connected to Marvel Studios, Marvel Entertainment, or The Walt Disney Company. All trademarks and characters belong to their respective owners.
      </footer>

      {/* Full-Screen S.H.I.E.L.D. Blue / Deadpool Red Node Dossier Overlay */}
      {activeDossierSlug && (
        <DossierModal
          slug={activeDossierSlug}
          onClose={() => setActiveDossierSlug(null)}
          onNavigateSlug={(slug) => setActiveDossierSlug(slug)}
          onAskAboutEntity={handleSendQuestion}
        />
      )}
    </div>
  );
};

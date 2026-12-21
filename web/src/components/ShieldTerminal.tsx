import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { GraphData } from '../lib/types';
import { BreachIntro } from './BreachIntro';
import { TopBar } from './TopBar';
import {
  KnowledgeAssistant,
  type KnowledgeAssistantHandle,
} from './KnowledgeAssistant';
import { LatestNews } from './LatestNews';
import { GraphCanvas } from './GraphCanvas';
import { DossierModal } from './DossierModal';
import { soundEngine } from '../lib/sound';

export const ShieldTerminal: React.FC = () => {
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);

  // Mirrors KnowledgeAssistant's streaming state; TopBar animates Jarvis from it.
  const [isBusy, setIsBusy] = useState(false);

  const [rightView, setRightView] = useState<'news' | 'graph'>('news');
  const [activeGraph, setActiveGraph] = useState<GraphData | null>(null);
  const [fullGraphNodeCount, setFullGraphNodeCount] = useState<number | null>(null);
  const fullGraphRequest = useRef<Promise<GraphData> | null>(null);
  const [activeDossierSlug, setActiveDossierSlug] = useState<string | null>(null);

  // Every query surface (in-panel chat, starter prompts, news CTA, dossier CTA)
  // funnels through the assistant's single telemetry-aware SSE pipeline.
  const assistantRef = useRef<KnowledgeAssistantHandle | null>(null);

  // In-app Expanded Graph Focus Mode. This is CSS/grid based, never requestFullscreen():
  // the chat pane stays mounted (just hidden) so SSE streams, chat state and scroll
  // position survive a focus toggle untouched.
  const [isGraphExpanded, setIsGraphExpanded] = useState(false);

  const handleToggleGraphExpanded = useCallback(() => {
    if (isGraphExpanded) {
      setIsGraphExpanded(false);
      soundEngine.play('graph_collapse');
      return;
    }
    // Expanding is a strict Graph-view action, even if the user arrived from News.
    setRightView('graph');
    setIsGraphExpanded(true);
    soundEngine.play('graph_expand');
  }, [isGraphExpanded]);

  const handleToggleRightView = useCallback(
    (view: 'news' | 'graph') => {
      if (view === 'news' && isGraphExpanded) {
        setIsGraphExpanded(false);
        soundEngine.play('graph_collapse');
      }
      soundEngine.play('ui_click');
      setRightView(view);
    },
    [isGraphExpanded]
  );

  const handleBackToNews = useCallback(() => {
    if (isGraphExpanded) {
      setIsGraphExpanded(false);
      soundEngine.play('graph_collapse');
    }
    setRightView('news');
  }, [isGraphExpanded]);

  // Escape exits focus mode, but DossierModal owns Escape while it is open:
  // the first Escape closes the dossier, a later one collapses the graph.
  useEffect(() => {
    if (!isGraphExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (activeDossierSlug) return;
      setIsGraphExpanded(false);
      soundEngine.play('graph_collapse');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isGraphExpanded, activeDossierSlug]);

  const handleReplayIntro = () => {
    setIntroKey((k) => k + 1);
    setShowIntro(true);
  };

  const loadFullGraph = useCallback(() => {
    if (!fullGraphRequest.current) {
      fullGraphRequest.current = fetch('/api/graph').then(async (res) => {
        if (!res.ok) throw new Error('Graph unavailable');
        return await res.json() as GraphData;
      }).catch((error) => {
        fullGraphRequest.current = null;
        throw error;
      });
    }
    return fullGraphRequest.current;
  }, []);

  useEffect(() => {
    let active = true;
    loadFullGraph().then((data) => {
      if (active) setFullGraphNodeCount(data.nodes.length);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [loadFullGraph]);

  const handleLoadFullGraph = useCallback(async () => {
    try {
      const data = await loadFullGraph();
      if (data.nodes && data.nodes.length > 0) {
        setFullGraphNodeCount(data.nodes.length);
        setActiveGraph(data);
        setRightView('graph');
      }
    } catch {
      // Ignore network hiccup
    }
  }, [loadFullGraph]);

  const submitQuestion = useCallback((question: string) => {
    assistantRef.current?.submitQuestion(question);
  }, []);

  // Dossier "query assistant" asks always surface the chat: leave focus mode
  // first so the streaming answer is visible instead of hidden behind the graph.
  const handleAskAboutEntity = useCallback(
    (question: string) => {
      if (isGraphExpanded) {
        setIsGraphExpanded(false);
        soundEngine.play('graph_collapse');
      }
      setActiveDossierSlug(null);
      assistantRef.current?.submitQuestion(question);
    },
    [isGraphExpanded]
  );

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
        onToggleRightView={handleToggleRightView}
        onLoadFullGraph={handleLoadFullGraph}
        onReplayIntro={handleReplayIntro}
      />

      {/* Desktop: Split Screen (Left Chat 5 cols | Right News or Graph 7 cols)
          Mobile (< lg): NO News section — Graph stacks ON TOP of Chat when active; fits 100dvh with zero page scroll
          Focus Mode: chat is hidden (never unmounted) and the graph takes all 12 cols / full mobile height */}
      <main className="relative z-10 flex flex-1 min-h-0 flex-col overflow-hidden md:grid md:grid-cols-12">
        {/* Left Pane on desktop / Full or Bottom Pane on mobile: Knowledge Assistant.
            `hidden` (not conditional rendering) preserves chat messages, in-flight SSE
            streams and the transcript scroll position across a focus toggle. */}
        <div
          id="assistant-pane"
          aria-hidden={isGraphExpanded}
          className={
            isGraphExpanded
              ? 'hidden'
              : 'order-2 flex-1 min-h-0 overflow-hidden md:order-1 md:col-span-6 md:h-full lg:col-span-5'
          }
        >
          <KnowledgeAssistant
            ref={assistantRef}
            onBusyChange={setIsBusy}
            onFocusGraph={(g) => {
              setActiveGraph(g);
              setRightView('graph');
            }}
          />
        </div>

        {/* Desktop-only Right Pane: Latest News <-> Full Graph View */}
        <div
          className={`order-1 min-h-0 overflow-hidden md:order-2 md:block md:h-full ${
            rightView === 'graph' && activeGraph
              ? isGraphExpanded ? 'h-full flex-1 md:col-span-12' : 'h-[44%] shrink-0 md:col-span-6 lg:col-span-7'
              : 'hidden md:col-span-6 lg:col-span-7'
          }`}
        >
          {rightView === 'graph' && activeGraph ? (
            <GraphCanvas
              graph={activeGraph}
              fullGraphNodeCount={fullGraphNodeCount}
              onSelectNode={(slug) => setActiveDossierSlug(slug)}
              onBackToNews={handleBackToNews}
              onLoadFullGraph={handleLoadFullGraph}
              isGraphExpanded={isGraphExpanded}
              onToggleExpand={handleToggleGraphExpanded}
            />
          ) : (
            <LatestNews
              fullGraphNodeCount={fullGraphNodeCount}
              onOpenDossier={(slug) => setActiveDossierSlug(slug)}
              onRunQuery={submitQuestion}
              onLoadFullGraph={handleLoadFullGraph}
            />
          )}
        </div>
      </main>

      <footer className="relative z-10 shrink-0 border-t border-sky-500/20 bg-slate-950/90 px-3 py-1.5 text-center font-mono text-[10px] leading-tight text-sky-200/55 sm:py-1">
        <span className="sm:hidden">
          Unofficial, non-commercial academic project. Not affiliated with Marvel or Disney. All trademarks belong to their owners.
        </span>
        <span className="hidden sm:inline">
          Unofficial, non-commercial fan-made academic project. Not affiliated with, endorsed by, or connected to Marvel Studios, Marvel Entertainment, or The Walt Disney Company. All trademarks and characters belong to their respective owners.
        </span>
      </footer>

      {/* Full-Screen S.H.I.E.L.D. Blue / Deadpool Red Node Dossier Overlay */}
      {activeDossierSlug && (
        <DossierModal
          slug={activeDossierSlug}
          onClose={() => setActiveDossierSlug(null)}
          onNavigateSlug={(slug) => setActiveDossierSlug(slug)}
          onAskAboutEntity={handleAskAboutEntity}
        />
      )}
    </div>
  );
};

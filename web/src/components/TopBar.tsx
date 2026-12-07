import React from 'react';
import { RotateCcw, Network, Newspaper } from 'lucide-react';

interface TopBarProps {
  isJarvisActive: boolean;
  rightView: 'news' | 'graph';
  hasGraph: boolean;
  onToggleRightView: (view: 'news' | 'graph') => void;
  onLoadFullGraph: () => void;
  onReplayIntro: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  isJarvisActive,
  rightView,
  hasGraph,
  onToggleRightView,
  onLoadFullGraph,
  onReplayIntro,
}) => {
  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center justify-between border-b border-sky-400/25 bg-slate-950/90 px-4 md:px-6 backdrop-blur-md">
      {/* Left: S.H.I.E.L.D. Tactical Database identity */}
      <div className="flex min-w-0 items-center gap-2.5 md:gap-3">
        <div className="relative flex h-9 w-9 md:h-10 md:w-10 shrink-0 items-center justify-center rounded-full border border-sky-400/50 bg-sky-950/40 p-1 shadow-[0_0_16px_rgba(56,189,248,0.25)]">
          <img
            src="/assets/shieldlogo.png"
            alt="S.H.I.E.L.D."
            className="h-full w-full rounded-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-display text-xs sm:text-sm md:text-base font-bold tracking-[0.16em] md:tracking-[0.2em] text-sky-100 uppercase">
              S.H.I.E.L.D. DATABASE
            </h1>
            <span className="hidden md:inline-block shrink-0 rounded-sm border border-sky-400/35 bg-sky-500/10 px-1.5 py-0.5 font-mono-tech text-[10px] tracking-[0.15em] text-sky-300">
              PHASE 1 // NEO4J GRAPHRAG
            </span>
          </div>
          <p className="hidden sm:block truncate font-mono-tech text-[10px] tracking-[0.18em] text-sky-400/70 uppercase">
            STRATEGIC HOMELAND INTERVENTION, ENFORCEMENT &amp; LOGISTICS DIVISION
          </p>
        </div>
      </div>

      {/* Center/Right Controls + J.A.R.V.I.S. Compromised ID Card */}
      <div className="flex items-center gap-2.5 md:gap-4">
        {/* View toggles (desktop: Intel Feed + Graph; mobile: Graph toggle only) */}
        <div className="hidden lg:flex items-center gap-1 border border-sky-400/25 bg-slate-900/70 p-0.5 hud-chamfer-sm">
          <button
            onClick={() => onToggleRightView('news')}
            className={`flex items-center gap-1.5 px-2.5 py-1 font-mono-tech text-[11px] tracking-wider uppercase transition cursor-pointer ${
              rightView === 'news'
                ? 'bg-sky-500/25 text-sky-200'
                : 'text-sky-400/70 hover:text-sky-200'
            }`}
          >
            <Newspaper className="h-3.5 w-3.5" />
            INTEL FEED
          </button>
          <button
            onClick={() => (hasGraph ? onToggleRightView('graph') : onLoadFullGraph())}
            className={`flex items-center gap-1.5 px-2.5 py-1 font-mono-tech text-[11px] tracking-wider uppercase transition cursor-pointer ${
              rightView === 'graph'
                ? 'bg-sky-500/25 text-sky-200'
                : 'text-sky-400/70 hover:text-sky-200'
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            {hasGraph ? 'GRAPH VIEW' : 'FULL GRAPH'}
          </button>
        </div>

        {/* Mobile compact Graph button */}
        <button
          onClick={() =>
            rightView === 'graph'
              ? onToggleRightView('news')
              : hasGraph
                ? onToggleRightView('graph')
                : onLoadFullGraph()
          }
          className={`flex lg:hidden items-center gap-1 border px-2 py-1.5 font-mono-tech text-[10px] tracking-wider uppercase transition cursor-pointer hud-chamfer-sm ${
            rightView === 'graph'
              ? 'border-sky-300 bg-sky-500/25 text-sky-100'
              : 'border-sky-400/30 bg-slate-900/70 text-sky-300'
          }`}
          title="Toggle Graph View"
        >
          <Network className="h-3.5 w-3.5" />
        </button>

        {/* Replay Intro button */}
        <button
          onClick={onReplayIntro}
          title="Replay Breach Intro"
          className="flex items-center gap-1.5 border border-sky-400/30 bg-slate-900/70 px-2.5 py-1.5 font-mono-tech text-[10px] tracking-[0.15em] text-sky-300 uppercase transition hover:border-amber-400/70 hover:text-amber-300 cursor-pointer hud-chamfer-sm"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">REPLAY</span>
        </button>

        {/* J.A.R.V.I.S. Compromised ID Card:
            JARVIS name & Full Access stacked on the LEFT, JARVIS photo/video on the RIGHT */}
        <div className="flex items-center gap-3 border border-amber-400/60 bg-amber-950/30 pl-3.5 pr-1.5 py-1 shadow-[0_0_22px_rgba(245,158,11,0.22)] hud-chamfer-sm">
          <div className="flex flex-col items-end leading-tight">
            <span className="font-display text-xs font-bold tracking-[0.18em] text-amber-300 uppercase">
              J.A.R.V.I.S.
            </span>
            <span className="flex items-center gap-1 font-mono-tech text-[10px] font-semibold tracking-[0.16em] text-amber-200/90 uppercase">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  isJarvisActive
                    ? 'bg-amber-400 animate-ping'
                    : 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                }`}
              />
              FULL ACCESS
            </span>
          </div>

          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-sm border border-amber-400/70 bg-black/70 shadow-[0_0_12px_rgba(245,158,11,0.35)]">
            <video
              src="/assets/jarvis_idle.webm"
              autoPlay
              loop
              muted
              playsInline
              className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ${
                isJarvisActive ? 'opacity-0' : 'opacity-100'
              }`}
            />
            <video
              src="/assets/jarvis_active.webm"
              autoPlay
              loop
              muted
              playsInline
              className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-300 ${
                isJarvisActive ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </div>
        </div>
      </div>
    </header>
  );
};

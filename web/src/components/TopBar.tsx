import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Network, Newspaper, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface TopBarProps {
  isJarvisActive: boolean;
  rightView: 'news' | 'graph';
  hasGraph: boolean;
  onToggleRightView: (view: 'news' | 'graph') => void;
  onLoadFullGraph: () => void;
  onReplayIntro: () => void;
}

const MiniEqualizer: React.FC<{ active: boolean }> = ({ active }) => (
  <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
    {[0, 1, 2, 3].map((bar) => (
      <span
        key={bar}
        className="shield-eq-bar w-[2px] rounded-full bg-gradient-to-t from-amber-500 to-sky-300"
        style={{
          animationDelay: `${bar * 0.13}s`,
          animationDuration: `${0.72 + bar * 0.09}s`,
          opacity: active ? 1 : 0.35,
          transform: active ? undefined : 'scaleY(0.25)',
          animationPlayState: active ? 'running' : 'paused',
        }}
      />
    ))}
  </span>
);

export const TopBar: React.FC<TopBarProps> = ({
  isJarvisActive,
  rightView,
  hasGraph,
  onToggleRightView,
  onLoadFullGraph,
  onReplayIntro,
}) => {
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [audioOpen, setAudioOpen] = useState(false);
  const audioRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    soundEngine.init();
    const sync = () => {
      setMuted(soundEngine.isMuted());
      setVolume(soundEngine.getVolume());
    };
    sync();
    return soundEngine.subscribe(sync);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    []
  );

  useEffect(() => {
    if (!audioOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!audioRef.current?.contains(event.target as Node)) setAudioOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAudioOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [audioOpen]);

  const openAudio = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setAudioOpen(true);
  };

  const scheduleAudioClose = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setAudioOpen(false), 220);
  };

  const handleAudioBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      scheduleAudioClose();
    }
  };

  const toggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
    setVolume(soundEngine.getVolume());
    setAudioOpen(true);
    if (!nextMuted) soundEngine.play('ui_toggle', { volume: 0.75 });
  };

  const playHover = () => soundEngine.play('ui_hover', { volume: 0.55 });
  const playClick = () => soundEngine.play('ui_click', { volume: 0.8 });

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-sky-400/25 bg-slate-950/90 px-3 sm:px-4 md:px-6 backdrop-blur-md">
      <style>{`
        @keyframes shield-eq {
          0%, 100% { transform: scaleY(0.22); }
          50% { transform: scaleY(1); }
        }
        .shield-eq-bar {
          height: 13px;
          transform-origin: bottom;
          animation-name: shield-eq;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .shield-volume {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 4px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
          background: linear-gradient(
            to right,
            #f59e0b 0%,
            #fbbf24 var(--fill, 70%),
            rgba(56, 189, 248, 0.2) var(--fill, 70%),
            rgba(56, 189, 248, 0.2) 100%
          );
        }
        .shield-volume::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 11px;
          height: 11px;
          border-radius: 9999px;
          background: #7dd3fc;
          border: 1px solid #f59e0b;
          box-shadow: 0 0 8px rgba(245, 158, 11, 0.7);
        }
        .shield-volume::-moz-range-thumb {
          width: 11px;
          height: 11px;
          border-radius: 9999px;
          background: #7dd3fc;
          border: 1px solid #f59e0b;
          box-shadow: 0 0 8px rgba(245, 158, 11, 0.7);
        }
        @media (prefers-reduced-motion: reduce) {
          .shield-eq-bar {
            animation: none;
            transform: scaleY(0.55);
          }
        }
      `}</style>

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
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate font-display text-xs sm:text-sm md:text-base font-bold tracking-[0.16em] md:tracking-[0.2em] text-sky-100 uppercase">
              S.H.I.E.L.D.<span className="hidden md:inline"> DATABASE</span>
            </h1>
            <span className="hidden lg:inline-block shrink-0 rounded-sm border border-sky-400/35 bg-sky-500/10 px-1.5 py-0.5 font-mono-tech text-[10px] tracking-[0.15em] text-sky-300">
              PHASES 1-6 // NEO4J GRAPHRAG
            </span>
          </div>
          <p className="hidden xl:block truncate font-mono-tech text-[10px] tracking-[0.18em] text-sky-400/70 uppercase">
            STRATEGIC HOMELAND INTERVENTION, ENFORCEMENT &amp; LOGISTICS DIVISION
          </p>
        </div>
      </div>

      {/* Center/Right Controls + J.A.R.V.I.S. Compromised ID Card */}
      <div className="flex shrink-0 items-center gap-2 lg:gap-3 xl:gap-4">
        {/* View toggles (desktop: Intel Feed + Graph; mobile: Graph toggle only) */}
        <div className="hidden lg:flex items-center gap-1 border border-sky-400/25 bg-slate-900/70 p-0.5 hud-chamfer-sm">
          <button
            onClick={() => {
              playClick();
              onToggleRightView('news');
            }}
            onMouseEnter={playHover}
            className={`flex h-8 items-center gap-1.5 px-2.5 font-mono-tech text-[11px] tracking-wider uppercase transition cursor-pointer ${
              rightView === 'news'
                ? 'bg-sky-500/25 text-sky-200'
                : 'text-sky-400/70 hover:text-sky-200'
            }`}
          >
            <Newspaper className="h-3.5 w-3.5" />
            INTEL FEED
          </button>
          <button
            onClick={() => {
              playClick();
              if (hasGraph) onToggleRightView('graph');
              else onLoadFullGraph();
            }}
            onMouseEnter={playHover}
            className={`flex h-8 items-center gap-1.5 px-2.5 font-mono-tech text-[11px] tracking-wider uppercase transition cursor-pointer ${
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
          onClick={() => {
            playClick();
            if (rightView === 'graph') onToggleRightView('news');
            else if (hasGraph) onToggleRightView('graph');
            else onLoadFullGraph();
          }}
          onMouseEnter={playHover}
          className={`flex h-9 w-9 shrink-0 lg:hidden items-center justify-center border font-mono-tech text-[10px] tracking-wider uppercase transition cursor-pointer hud-chamfer-sm ${
            rightView === 'graph'
              ? 'border-sky-300 bg-sky-500/25 text-sky-100'
              : 'border-sky-400/30 bg-slate-900/70 text-sky-300'
          }`}
          title="Toggle Graph View"
          aria-label="Toggle graph view"
          aria-pressed={rightView === 'graph'}
        >
          <Network className="h-3.5 w-3.5" />
        </button>

        {/* HUD audio control: mute + live equalizer + volume popover */}
        <div
          ref={audioRef}
          className="relative flex items-center"
          onMouseEnter={() => {
            openAudio();
            playHover();
          }}
          onMouseLeave={scheduleAudioClose}
          onFocus={openAudio}
          onBlur={handleAudioBlur}
        >
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute interface audio' : 'Mute interface audio'}
            aria-pressed={muted}
            aria-expanded={audioOpen}
            title={muted ? 'Audio muted — click to engage' : 'Audio online — click to mute'}
            className={`flex h-9 items-center gap-1.5 border px-2 sm:gap-2 sm:px-2.5 font-mono-tech text-[10px] tracking-[0.15em] uppercase transition cursor-pointer hud-chamfer-sm ${
              muted
                ? 'border-red-400/45 bg-red-950/30 text-red-300 hover:border-red-300'
                : 'border-amber-400/50 bg-amber-950/25 text-amber-200 hover:border-amber-300 hover:bg-amber-950/40'
            }`}
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            <MiniEqualizer active={!muted} />
            <span className="hidden xl:inline">{muted ? 'MUTED' : 'LIVE'}</span>
          </button>

          {audioOpen && (
            <div
              className="absolute right-0 top-full z-50 mt-2 w-56 border border-sky-400/40 bg-slate-950/95 p-3 shadow-[0_0_30px_rgba(56,189,248,0.22)] backdrop-blur-md hud-chamfer-sm"
              role="group"
              aria-label="Audio controls"
            >
              <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.16em] uppercase">
                <span className="text-sky-300">AUDIO LINK</span>
                <span
                  className={
                    muted ? 'text-red-300' : 'text-amber-300'
                  }
                >
                  {muted ? 'OFFLINE' : 'ENGAGED'}
                </span>
              </div>
              <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.14em] text-sky-400/80 uppercase">
                <span>GAIN</span>
                <span className="text-amber-200">{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(volume * 100)}
                onChange={(event) => {
                  const next = Number(event.target.value) / 100;
                  soundEngine.setVolume(next);
                  setVolume(next);
                }}
                onPointerDown={() => {
                  if (soundEngine.isMuted()) {
                    soundEngine.setMuted(false);
                    setMuted(false);
                  }
                }}
                aria-label="Interface volume"
                className="shield-volume"
                style={{ '--fill': `${Math.round(volume * 100)}%` } as React.CSSProperties}
              />
              <div className="mt-2 flex items-center justify-between">
                <div className="flex gap-[3px]" aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, tick) => (
                    <span
                      key={tick}
                      className={`h-1 w-[3px] ${
                        tick < Math.round(volume * 10)
                          ? 'bg-amber-400/85'
                          : 'bg-sky-400/20'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="font-mono-tech text-[9px] tracking-[0.14em] text-sky-400/80 uppercase transition hover:text-amber-300 cursor-pointer"
                >
                  {muted ? 'ENGAGE' : 'MUTE'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Replay Intro button */}
        <button
          onClick={() => {
            playClick();
            onReplayIntro();
          }}
          onMouseEnter={playHover}
          title="Replay Breach Intro"
          className="flex h-9 shrink-0 items-center justify-center gap-1.5 border border-sky-400/30 bg-slate-900/70 px-2.5 py-0 font-mono-tech text-[10px] tracking-[0.15em] text-sky-300 uppercase transition hover:border-amber-400/70 hover:text-amber-300 cursor-pointer hud-chamfer-sm"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">REPLAY</span>
        </button>

        {/* J.A.R.V.I.S. Compromised ID Card:
            JARVIS name & Full Access stacked on the LEFT, JARVIS photo/video on the RIGHT */}
        <div
          className="flex shrink-0 items-center gap-3 border border-amber-400/60 bg-amber-950/30 p-1 shadow-[0_0_22px_rgba(245,158,11,0.22)] md:pl-3.5 md:pr-1.5 md:py-1 hud-chamfer-sm"
          role="group"
          aria-label="J.A.R.V.I.S. Full Access compromised identity card"
        >
          <div className="hidden md:flex flex-col items-end leading-tight">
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

          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-sm border border-amber-400/70 bg-black/70 shadow-[0_0_12px_rgba(245,158,11,0.35)] md:h-10 md:w-10">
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

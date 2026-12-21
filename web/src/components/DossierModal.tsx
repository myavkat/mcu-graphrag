import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  ArrowLeft,
  AlertTriangle,
  Loader2,
  Link2,
  Sparkles,
  Terminal,
  Shield,
} from 'lucide-react';
import type { DossierPayload, DossierRelation } from '../lib/types';
import { EntityAvatar } from './EntityAvatar';
import { soundEngine } from '../lib/sound';

interface DossierModalProps {
  slug: string;
  onClose: () => void;
  onNavigateSlug: (slug: string) => void;
  onAskAboutEntity: (question: string) => void;
}

export const DossierModal: React.FC<DossierModalProps> = ({
  slug,
  onClose,
  onNavigateSlug,
  onAskAboutEntity,
}) => {
  const [data, setData] = useState<DossierPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const closingRef = useRef(false);

  const closeModal = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    soundEngine.play('modal_close', { volume: 0.8 });
    onClose();
  }, [onClose]);

  useEffect(() => {
    soundEngine.play('modal_open', { volume: 0.8 });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeModal]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError(null);

    fetch(`/api/dossier/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load dossier (${res.status})`);
        return (await res.json()) as DossierPayload;
      })
      .then((payload) => {
        if (!active) return;
        setData(payload);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError((err as Error)?.message || 'Failed to load dossier');
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [slug]);

  const handleJump = (targetSlug: string) => {
    soundEngine.play('ui_click', { volume: 0.75 });
    setHistory((prev) => [...prev, slug]);
    onNavigateSlug(targetSlug);
  };

  const handleBack = () => {
    if (history.length === 0) return;
    const prevSlug = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    onNavigateSlug(prevSlug);
  };

  const isDeadpool = data?.node.isDeadpool ?? false;

  const explicitRelations = (data?.relations || []).filter((r) => !r.inferred && r.properties.source !== 'wikidata');
  const wikidataRelations = (data?.relations || []).filter((r) => r.properties.source === 'wikidata');
  const inferredRelations = (data?.relations || []).filter((r) => r.inferred);

  const renderRelationChip = (rel: DossierRelation, idx: number) => {
    const isTempadLeak = !isDeadpool && rel.target.isDeadpool;
    return (
      <button
        key={`${rel.type}-${rel.target.slug}-${idx}`}
        type="button"
        onClick={() => handleJump(rel.target.slug)}
        onMouseEnter={() => soundEngine.play('ui_hover', { volume: 0.55 })}
        className={`group flex items-center justify-between gap-2.5 border p-2 text-left transition cursor-pointer hud-chamfer-sm ${
          isTempadLeak
            ? 'border-red-500/55 bg-red-950/30 hover:border-red-400 hover:bg-red-950/50'
            : isDeadpool
              ? 'border-red-500/35 bg-red-950/25 hover:border-red-400 hover:bg-red-900/35'
              : rel.inferred
                ? 'border-amber-400/35 bg-amber-950/20 hover:border-amber-300 hover:bg-amber-950/35'
                : 'border-sky-400/30 bg-slate-900/75 hover:border-sky-300 hover:bg-sky-950/50'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar
            name={rel.target.name}
            label={rel.target.label}
            image={rel.target.image}
            isDeadpool={rel.target.isDeadpool}
            size="sm"
            className="h-9 w-9 shrink-0 rounded-sm border border-current/30"
          />
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-bold tracking-wide text-slate-100">
              {rel.target.name}
            </div>
            <div className="flex items-center gap-1.5 font-mono-tech text-[9.5px] tracking-wider uppercase">
              <span
                className={
                  isTempadLeak
                    ? 'text-red-300'
                    : rel.inferred
                      ? 'text-amber-300'
                      : isDeadpool
                        ? 'text-red-300/85'
                        : 'text-sky-400/85'
                }
              >
                {rel.type}
              </span>
              <span className="opacity-50">·</span>
              <span className="opacity-70">{rel.target.label}</span>
            </div>
          </div>
        </div>

        {isTempadLeak && (
          <span className="shrink-0 border border-yellow-400/70 bg-yellow-400/15 px-1.5 py-0.5 font-mono-tech text-[8.5px] font-bold tracking-wider text-yellow-300 uppercase">
            TEMPAD LEAK
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 md:p-6 backdrop-blur-md"
      onClick={closeModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative flex h-[92dvh] max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden border-2 transition-colors duration-300 hud-chamfer ${
          isDeadpool
            ? 'border-red-500/80 bg-[#120406]/95 shadow-[0_0_80px_rgba(239,68,68,0.35)]'
            : 'border-sky-400/65 bg-[#05101e]/95 shadow-[0_0_80px_rgba(56,189,248,0.28)]'
        }`}
      >
        {/* DEADPOOL CORRUPTED DATA PACKET YELLOW HAZARD BAR */}
        {isDeadpool && (
          <div className="shrink-0 border-b-2 border-yellow-400 bg-yellow-400 text-zinc-950">
            <div className="deadpool-hazard-stripe h-1.5 w-full" />
            <div className="flex items-center justify-between gap-3 px-3 py-1.5 font-mono-tech text-[9px] leading-snug sm:text-[11px] md:text-xs font-extrabold tracking-[0.12em] sm:tracking-[0.14em] uppercase">
              <div className="flex min-w-0 items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span className="min-w-0">
                  // WARNING: CORRUPTED DATA PACKET [ORIGIN: UNKNOWN TEMPAD // USER: W. WILSON]
                </span>
              </div>
              <span className="hidden sm:inline bg-zinc-950 px-2 py-0.5 text-[10px] text-yellow-300">
                4TH-WALL ANOMALY
              </span>
            </div>
          </div>
        )}

        {/* TOP DOSSIER HEADER BAR */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-3 ${
            isDeadpool
              ? 'border-red-500/35 bg-red-950/50'
              : 'border-sky-400/25 bg-sky-950/35'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('ui_click', { volume: 0.75 });
                  handleBack();
                }}
                onMouseEnter={() => soundEngine.play('ui_hover', { volume: 0.55 })}
                className={`flex h-8 shrink-0 items-center gap-1 border px-2 font-mono-tech text-[10px] tracking-wider uppercase transition cursor-pointer sm:px-2.5 ${
                  isDeadpool
                    ? 'border-red-400/50 bg-red-950/60 text-red-200 hover:bg-red-900/60'
                    : 'border-sky-400/40 bg-slate-900 text-sky-200 hover:border-sky-300'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                BACK
              </button>
            )}

            <img
              src={isDeadpool ? '/assets/deadpool_icon.png' : '/assets/shieldlogo.png'}
              alt={isDeadpool ? 'Deadpool' : 'S.H.I.E.L.D.'}
              className="h-7 w-7 shrink-0 rounded-full object-contain sm:h-8 sm:w-8"
            />

            <div className="min-w-0">
              <div
                className={`truncate font-display text-[11px] sm:text-xs md:text-sm font-bold tracking-[0.16em] sm:tracking-[0.22em] uppercase ${
                  isDeadpool ? 'text-red-300' : 'text-sky-200'
                }`}
              >
                {isDeadpool ? (
                  <>
                    CORRUPTED ARCHIVE
                    <span className="hidden sm:inline"> // META-REALITY FILE</span>
                  </>
                ) : (
                  <>
                    S.H.I.E.L.D. FILE
                    <span className="hidden sm:inline"> // PERSONNEL &amp; ASSET FILES</span>
                  </>
                )}
              </div>
              <div
                className={`truncate font-mono-tech text-[9px] sm:text-[10px] tracking-[0.12em] sm:tracking-[0.16em] uppercase ${
                  isDeadpool ? 'text-red-400/80' : 'text-sky-400/75'
                }`}
              >
                {data?.profile.fileCode || 'LOADING RECORD...'} ·{' '}
                {data?.profile.clearance || 'CLEARANCE VERIFIED'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            onMouseEnter={() => soundEngine.play('ui_hover', { volume: 0.55 })}
            aria-label="Close dossier"
            className={`flex h-9 w-9 shrink-0 items-center justify-center border transition cursor-pointer ${
              isDeadpool
                ? 'border-red-400/60 bg-red-950/70 text-red-200 hover:bg-red-500/30'
                : 'border-sky-400/50 bg-slate-900/90 text-sky-200 hover:border-amber-400 hover:text-amber-300'
            }`}
            title="Close Dossier (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* BODY CONTENT */}
        <div
          className={`relative flex-1 overflow-y-auto p-4 sm:p-5 md:p-7 ${
            isDeadpool ? 'deadpool-scroll' : 'hud-scroll'
          }`}
        >
          {/* Large subtle background watermark (matching shieldui_ref.png) */}
          <img
            src={isDeadpool ? '/assets/deadpool_icon.png' : '/assets/shieldlogo.png'}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[380px] w-[380px] object-contain ${
              isDeadpool ? 'opacity-[0.06]' : 'opacity-[0.065]'
            }`}
          />

          {loading ? (
            <div className="flex h-full items-center justify-center gap-3 font-mono-tech text-sm tracking-[0.2em] text-sky-300 uppercase">
              <Loader2 className="h-5 w-5 animate-spin" />
              DECRYPTING FILE FROM NEO4J MAINFRAME...
            </div>
          ) : error || !data ? (
            <div className="flex h-full items-center justify-center font-mono-tech text-sm text-red-300">
              {error || 'Dossier not found.'}
            </div>
          ) : (
            <>
            <div className="relative z-10 mb-5 space-y-4 md:hidden">
              {/* Mobile-first subject banner so the identity is visible before the portrait */}
              <div
                className={`border-l-4 px-4 py-3 ${
                  isDeadpool
                    ? 'border-red-500 bg-gradient-to-r from-red-600/30 via-red-950/40 to-transparent'
                    : 'border-sky-400 bg-gradient-to-r from-sky-500/25 via-sky-950/35 to-transparent'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="min-w-0 break-words font-display text-[22px] font-extrabold tracking-wider text-white uppercase">
                    {data.node.name}
                  </h2>
                  <span
                    className={`font-mono-tech text-[10px] tracking-[0.16em] uppercase ${
                      isDeadpool ? 'text-yellow-300' : 'text-sky-300'
                    }`}
                  >
                    {data.profile.classification}
                  </span>
                </div>
                {data.node.properties.alias && (
                  <div className="mt-1 font-display text-xs tracking-[0.2em] text-sky-300/90 uppercase">
                    CODENAME // {String(data.node.properties.alias)}
                  </div>
                )}
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-1 gap-6 md:grid-cols-12">
              {/* LEFT COLUMN: Framed Portrait + Core Telemetry */}
              <div className="md:col-span-4 space-y-4">
                <div
                  className={`relative overflow-hidden border-2 p-1.5 hud-chamfer ${
                    isDeadpool
                      ? 'border-red-500/65 bg-red-950/35'
                      : 'border-sky-400/50 bg-sky-950/30'
                  }`}
                >
                  <EntityAvatar
                    name={data.node.name}
                    label={data.node.label}
                    image={data.node.image}
                    isDeadpool={isDeadpool}
                    size="lg"
                    className="h-[230px] w-full sm:h-[280px] md:h-auto md:aspect-[4/4.5] hud-chamfer-sm"
                  />
                  <div
                    className={`mt-1.5 flex items-center justify-between px-2 py-1 font-mono-tech text-[10px] tracking-[0.16em] uppercase ${
                      isDeadpool
                        ? 'bg-red-950/80 text-red-200'
                        : 'bg-sky-950/80 text-sky-200'
                    }`}
                  >
                    <span>IMG_{data.profile.fileCode}</span>
                    <span>{data.node.label}</span>
                  </div>
                </div>

                {/* Status / Classification Card */}
                <div
                  className={`border p-3.5 space-y-2 font-mono-tech text-xs ${
                    isDeadpool
                      ? 'border-red-500/35 bg-red-950/25'
                      : 'border-sky-400/25 bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="opacity-65">STATUS</span>
                    <span
                      className={`border px-2 py-0.5 text-[10px] font-bold tracking-wider ${
                        isDeadpool
                          ? 'border-yellow-400/70 bg-yellow-400/15 text-yellow-300'
                          : data.node.label === 'Villain'
                            ? 'border-red-400/60 bg-red-500/20 text-red-300'
                            : 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {data.profile.statusBadge}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="opacity-65">DIVISION</span>
                    <span className="text-right text-[11px]">{data.profile.division}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="opacity-65">DATA SOURCE</span>
                    <span className="text-[11px] uppercase">
                      {data.source === 'neo4j' ? 'NEO4J LIVE' : 'LOCAL CACHE'}
                    </span>
                  </div>
                </div>

                {/* Ask Knowledge Assistant button */}
                <button
                  type="button"
                  onClick={() => {
                    const q = `Tell me everything connected to ${data.node.name} in the graph.`;
                    soundEngine.play('ui_click', { volume: 0.75 });
                    closeModal();
                    onAskAboutEntity(q);
                  }}
                  onMouseEnter={() => soundEngine.play('ui_hover', { volume: 0.55 })}
                  className={`flex w-full items-center justify-center gap-2 border px-4 py-2.5 font-mono-tech text-xs font-semibold tracking-[0.16em] uppercase transition cursor-pointer hud-chamfer-sm ${
                    isDeadpool
                      ? 'border-yellow-400/70 bg-yellow-400/15 text-yellow-200 hover:bg-yellow-400/25'
                      : 'border-amber-400/65 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  <Terminal className="h-4 w-4" />
                  QUERY ASSISTANT ON THIS FILE
                </button>
              </div>

              {/* RIGHT COLUMN: Name Banner, Properties, Bio, Deadpool Note, Relations */}
              <div className="md:col-span-8 space-y-5">
                {/* Big Subject Name Banner (inspired by captain_america_shield_page.png) */}
                <div
                  className={`hidden md:block border-l-4 px-5 py-3.5 ${
                    isDeadpool
                      ? 'border-red-500 bg-gradient-to-r from-red-600/30 via-red-950/40 to-transparent'
                      : 'border-sky-400 bg-gradient-to-r from-sky-500/25 via-sky-950/35 to-transparent'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="min-w-0 break-words font-display text-2xl md:text-4xl font-extrabold tracking-wider text-white uppercase">
                      {data.node.name}
                    </h2>
                    <span
                      className={`font-mono-tech text-xs tracking-[0.2em] uppercase ${
                        isDeadpool ? 'text-yellow-300' : 'text-sky-300'
                      }`}
                    >
                      {data.profile.classification}
                    </span>
                  </div>
                  {data.node.properties.alias && (
                    <div className="mt-1 font-display text-sm tracking-[0.25em] text-sky-300/90 uppercase">
                      CODENAME // {String(data.node.properties.alias)}
                    </div>
                  )}
                </div>

                {/* Live Neo4j Properties Grid */}
                <div
                  className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 border p-4 ${
                    isDeadpool
                      ? 'border-red-500/30 bg-red-950/20'
                      : 'border-sky-400/25 bg-slate-900/60'
                  }`}
                >
                  {Object.entries(data.node.properties)
                    .filter(([k, v]) => k !== 'name' && v !== null && v !== '')
                    .map(([key, val]) => {
                      const isActorLeak = !isDeadpool && key === 'actor';
                      return (
                        <div
                          key={key}
                          className={`flex flex-col justify-between border px-3 py-2 ${
                            isActorLeak
                              ? 'border-red-500/55 bg-red-950/35'
                              : isDeadpool
                                ? 'border-red-500/25 bg-black/35'
                                : 'border-sky-400/20 bg-slate-950/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-mono-tech text-[10px] tracking-[0.16em] uppercase ${
                                isActorLeak
                                  ? 'text-red-300'
                                  : isDeadpool
                                    ? 'text-red-400/80'
                                    : 'text-sky-400/75'
                              }`}
                            >
                              {key.replace(/_/g, ' ')}
                            </span>
                            {isActorLeak && (
                              <span className="border border-yellow-400/70 bg-yellow-400/15 px-1.5 py-0.5 font-mono-tech text-[8.5px] font-bold tracking-wider text-yellow-300 uppercase">
                                [TEMPAD LEAK]
                              </span>
                            )}
                          </div>
                          <span
                            className={`mt-1 text-sm font-semibold ${
                              isActorLeak ? 'text-red-100' : 'text-slate-100'
                            }`}
                          >
                            {String(val)}
                          </span>
                        </div>
                      );
                    })}
                </div>

                {/* Intelligence Summary */}
                <div className="space-y-3">
                  <div
                    className={`flex items-center gap-2 font-mono-tech text-[11px] tracking-[0.2em] uppercase ${
                      isDeadpool ? 'text-red-300' : 'text-sky-300'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>INTELLIGENCE ASSESSMENT</span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-slate-100/90">
                    {data.profile.summary}
                  </p>
                  <ul className="space-y-1.5 pl-1">
                    {data.profile.tacticalNotes.map((note, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-slate-200/80"
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 ${
                            isDeadpool ? 'bg-red-400' : 'bg-sky-400'
                          }`}
                        />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Deadpool 4th-Wall Sticky Note */}
                {data.profile.deadpoolWarning && (
                  <div className="border-l-4 border-yellow-400 bg-yellow-400/10 px-4 py-3 font-mono-tech text-xs leading-relaxed text-yellow-200">
                    {data.profile.deadpoolWarning}
                  </div>
                )}

                {/* Explicit Relationships */}
                {explicitRelations.length > 0 && (
                  <div className="space-y-2.5">
                    <div
                      className={`flex items-center gap-2 font-mono-tech text-[11px] tracking-[0.2em] uppercase ${
                        isDeadpool ? 'text-red-300' : 'text-sky-300'
                      }`}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>
                        EXPLICIT GRAPH CONNECTIONS ({explicitRelations.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {explicitRelations.map((rel, idx) =>
                        renderRelationChip(rel, idx)
                      )}
                    </div>
                  </div>
                )}

                {/* Inferred Relationships */}
                {wikidataRelations.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="font-mono-tech text-[11px] tracking-[0.2em] text-emerald-300 uppercase">
                      WIKIDATA RELATIONSHIPS ({wikidataRelations.length})
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {wikidataRelations.map((rel, idx) => renderRelationChip(rel, idx))}
                    </div>
                  </div>
                )}
                {inferredRelations.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 font-mono-tech text-[11px] tracking-[0.2em] text-amber-300 uppercase">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        INFERRED RELATIONSHIPS ({inferredRelations.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {inferredRelations.map((rel, idx) =>
                        renderRelationChip(rel, idx)
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

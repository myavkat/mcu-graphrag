import React, { useState } from 'react';
import {
  Calendar,
  Shield,
  X,
  ArrowUpRight,
  Terminal,
  Radio,
  Network,
} from 'lucide-react';
import { LATEST_NEWS, NODE_BY_SLUG } from '../lib/dossiers';
import type { NewsItem } from '../lib/types';

interface LatestNewsProps {
  onOpenDossier: (slug: string) => void;
  onRunQuery: (question: string) => void;
  onLoadFullGraph: () => void;
}

const NewsImage: React.FC<{ item: NewsItem; tall?: boolean }> = ({
  item,
  tall = false,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative w-full overflow-hidden border-b border-sky-400/20 bg-[#040c18] ${
        tall ? 'h-56 md:h-64' : 'h-44'
      }`}
    >
      {/* S.H.I.E.L.D. Tactical Filler Background (fills letterbox space cleanly) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          backgroundImage:
            'radial-gradient(circle at center, rgba(14,165,233,0.16), transparent 68%), linear-gradient(rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.06) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 22px 22px, 22px 22px',
        }}
      />
      <img
        src="/assets/shieldlogo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-6 top-1/2 h-24 w-24 -translate-y-1/2 opacity-[0.09]"
      />
      <img
        src="/assets/shieldlogo.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-1/2 h-24 w-24 -translate-y-1/2 opacity-[0.09]"
      />

      {/* Corner HUD Brackets */}
      <div className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-sky-400/40" />
      <div className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-sky-400/40" />
      <div className="pointer-events-none absolute left-2 bottom-2 h-3 w-3 border-l border-b border-sky-400/40" />
      <div className="pointer-events-none absolute right-2 bottom-2 h-3 w-3 border-r border-b border-sky-400/40" />

      {!failed ? (
        <div className="relative z-10 flex h-full w-full items-center justify-center p-2.5">
          <img
            src={item.image}
            alt={item.title}
            onError={() => setFailed(true)}
            className="max-h-full max-w-full rounded-xs border border-sky-400/30 bg-slate-950/80 object-contain shadow-[0_0_24px_rgba(3,9,18,0.85)] transition-transform duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center p-4">
          <img
            src="/assets/shieldlogo.png"
            alt="S.H.I.E.L.D."
            className="h-16 w-16 opacity-35"
          />
          <span className="mt-2 font-mono-tech text-[10px] tracking-[0.25em] text-sky-400/65 uppercase">
            INTEL VISUAL // {item.code}
          </span>
        </div>
      )}

      {/* HUD clearance badges */}
      <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 border border-sky-400/50 bg-slate-950/85 px-2 py-0.5 font-mono-tech text-[10px] tracking-[0.16em] text-sky-200 uppercase backdrop-blur-sm">
        <Radio className="h-3 w-3 text-amber-400" />
        {item.category}
      </div>
      <div className="absolute top-2.5 right-2.5 z-20 border border-amber-400/45 bg-amber-950/85 px-2 py-0.5 font-mono-tech text-[10px] tracking-[0.14em] text-amber-300 uppercase backdrop-blur-sm">
        {item.clearance}
      </div>
    </div>
  );
};

export const LatestNews: React.FC<LatestNewsProps> = ({
  onOpenDossier,
  onRunQuery,
  onLoadFullGraph,
}) => {
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);

  return (
    <section className="relative flex h-full flex-col bg-slate-950/55">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-sky-400/20 bg-sky-950/20 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <Shield className="h-4 w-4 text-sky-400" />
          <div>
            <h2 className="font-display text-xs md:text-sm font-bold tracking-[0.18em] text-sky-100 uppercase">
              LATEST S.H.I.E.L.D. INTEL DISPATCHES
            </h2>
            <p className="font-mono-tech text-[10px] tracking-[0.15em] text-sky-400/70 uppercase">
              PHASE 1 GLOBAL THREAT &amp; INCIDENT FEED
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLoadFullGraph}
          className="flex items-center gap-1.5 border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-mono-tech text-[10px] tracking-[0.16em] text-sky-200 uppercase transition hover:border-sky-300 hover:bg-sky-500/25 cursor-pointer hud-chamfer-sm"
        >
          <Network className="h-3.5 w-3.5" />
          EXPLORE 45-NODE GRAPH
        </button>
      </div>

      {/* Cards Grid */}
      <div className="flex-1 overflow-y-auto p-5 hud-scroll">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {LATEST_NEWS.map((item, idx) => (
            <article
              key={item.id}
              onClick={() => setSelectedNews(item)}
              className={`group flex flex-col overflow-hidden border border-sky-400/25 bg-slate-900/70 transition-all duration-300 hover:border-sky-300/75 hover:shadow-[0_0_28px_rgba(56,189,248,0.16)] cursor-pointer hud-chamfer ${
                idx === 0 ? 'xl:col-span-2' : ''
              }`}
            >
              <NewsImage item={item} tall={idx === 0} />

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.16em] text-sky-400/75 uppercase">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3 w-3" />
                      {item.date}
                    </span>
                    <span>{item.code}</span>
                  </div>

                  <h3 className="font-display text-base md:text-lg font-bold tracking-wide text-sky-50 group-hover:text-sky-200 transition-colors">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-sky-200/75">
                    {item.excerpt}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-sky-400/15 pt-2.5 font-mono-tech text-[10px] tracking-[0.16em] text-sky-300 uppercase">
                  <span>{item.relatedSlugs.length} LINKED FILES</span>
                  <span className="flex items-center gap-1 text-amber-300/90 group-hover:translate-x-0.5 transition-transform">
                    OPEN BRIEFING <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Intel Briefing Overlay Modal */}
      {selectedNews && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          onClick={() => setSelectedNews(null)}
        >
          <div
            className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden border-2 border-sky-400/55 bg-slate-950/95 shadow-[0_0_60px_rgba(56,189,248,0.28)] hud-chamfer"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-sky-400/25 bg-sky-950/40 px-5 py-3">
              <div className="flex items-center gap-2.5 font-mono-tech text-xs tracking-[0.2em] text-sky-200 uppercase">
                <Shield className="h-4 w-4 text-sky-400" />
                <span>S.H.I.E.L.D. INTEL BRIEFING // {selectedNews.code}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNews(null)}
                className="flex h-8 w-8 items-center justify-center border border-sky-400/40 bg-slate-900 text-sky-200 transition hover:border-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6 space-y-5 hud-scroll">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2 font-mono-tech text-[11px] tracking-[0.16em] uppercase">
                  <span className="border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-sky-200">
                    {selectedNews.category}
                  </span>
                  <span className="border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-amber-300">
                    {selectedNews.clearance}
                  </span>
                  <span className="text-sky-400/75">{selectedNews.date}</span>
                </div>
                <h3 className="font-display text-xl md:text-2xl font-bold text-sky-50">
                  {selectedNews.title}
                </h3>
              </div>

              <div className="space-y-3 text-[15px] leading-relaxed text-sky-100/85">
                {selectedNews.body.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              {/* Linked Node Dossiers */}
              <div className="border-t border-sky-400/20 pt-4">
                <div className="mb-2.5 font-mono-tech text-[10px] tracking-[0.2em] text-sky-400/80 uppercase">
                  LINKED S.H.I.E.L.D. DOSSIERS (CLICK TO INSPECT)
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedNews.relatedSlugs.map((slug) => {
                    const entry = NODE_BY_SLUG.get(slug);
                    if (!entry) return null;
                    return (
                      <button
                        key={slug}
                        type="button"
                        onClick={() => {
                          setSelectedNews(null);
                          onOpenDossier(slug);
                        }}
                        className="flex items-center gap-1.5 border border-sky-400/40 bg-sky-950/50 px-3 py-1.5 font-mono-tech text-xs text-sky-100 transition hover:border-sky-300 hover:bg-sky-500/25 cursor-pointer hud-chamfer-sm"
                      >
                        <span>{entry.name}</span>
                        <span className="text-[10px] text-sky-400/75">
                          [{entry.label}]
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Query Knowledge Assistant CTA */}
              <div className="flex items-center justify-end border-t border-sky-400/20 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const q = selectedNews.sampleQuery;
                    setSelectedNews(null);
                    onRunQuery(q);
                  }}
                  className="flex items-center gap-2 border border-amber-400/70 bg-amber-500/20 px-4 py-2 font-mono-tech text-xs font-semibold tracking-[0.16em] text-amber-200 uppercase transition hover:bg-amber-500/35 cursor-pointer hud-chamfer-sm"
                >
                  <Terminal className="h-4 w-4" />
                  QUERY KNOWLEDGE ASSISTANT
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

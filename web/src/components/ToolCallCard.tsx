import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Database,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import type { ToolCallStep } from '../lib/types';
import { soundEngine } from '../lib/sound';

interface ToolCallCardProps {
  tool: ToolCallStep;
}

export const ToolCallCard: React.FC<ToolCallCardProps> = ({ tool }) => {
  const [expanded, setExpanded] = useState(false);

  const statusMeta = {
    running: {
      icon: <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />,
      badge: 'RUNNING',
      border: 'border-sky-400/40',
      badgeClass: 'text-sky-300 bg-sky-500/15 border-sky-400/40',
    },
    success: {
      icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />,
      badge: `${tool.rowCount ?? 0} ROWS`,
      border: 'border-emerald-500/35',
      badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40',
    },
    empty_retry: {
      icon: <RefreshCw className="h-3.5 w-3.5 text-amber-400" />,
      badge: '0 ROWS // RETRY',
      border: 'border-amber-500/40',
      badgeClass: 'text-amber-300 bg-amber-500/15 border-amber-400/40',
    },
    syntax_error: {
      icon: <XCircle className="h-3.5 w-3.5 text-red-400" />,
      badge: 'SYNTAX ERROR',
      border: 'border-red-500/45',
      badgeClass: 'text-red-300 bg-red-500/15 border-red-400/45',
    },
    rejected: {
      icon: <AlertTriangle className="h-3.5 w-3.5 text-red-400" />,
      badge: 'REJECTED',
      border: 'border-red-500/45',
      badgeClass: 'text-red-300 bg-red-500/15 border-red-400/45',
    },
    error: {
      icon: <XCircle className="h-3.5 w-3.5 text-red-400" />,
      badge: 'NEO4J ERROR',
      border: 'border-red-500/45',
      badgeClass: 'text-red-300 bg-red-500/15 border-red-400/45',
    },
  }[tool.status];

  return (
    <div
      className={`my-1.5 border ${statusMeta.border} bg-slate-950/80 transition-colors`}
    >
      {/* Collapsed header line */}
      <button
        type="button"
        onClick={() => {
          soundEngine.play('ui_toggle');
          setExpanded((prev) => !prev);
        }}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left transition hover:bg-sky-500/10 cursor-pointer"
      >
        <div className="flex min-w-0 items-center gap-2">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-sky-400/70" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-sky-400/70" />
          )}
          <Database className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="min-w-0 break-words font-mono-tech text-[11px] font-medium leading-tight text-sky-100">
            {tool.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {typeof tool.durationMs === 'number' && (
            <span className="font-mono-tech text-[10px] text-sky-400/60">
              {tool.durationMs}ms
            </span>
          )}
          <span
            className={`flex items-center gap-1 border px-1.5 py-0.5 font-mono-tech text-[9px] tracking-wider uppercase ${statusMeta.badgeClass}`}
          >
            {statusMeta.icon}
            {statusMeta.badge}
          </span>
        </div>
      </button>

      {/* Expanded details: Generated Cypher + Error or Results */}
      {expanded && (
        <div className="border-t border-sky-400/15 bg-black/50 px-3 py-2.5 space-y-2.5">
          <div>
            <div className="mb-1 flex items-center justify-between font-mono-tech text-[10px] tracking-[0.15em] text-sky-400/70 uppercase">
              <span>GENERATED CYPHER (ATTEMPT #{tool.attempt})</span>
              <span className="text-sky-500/60">READ-ONLY</span>
            </div>
            <pre className="overflow-x-auto border border-sky-400/20 bg-slate-950/90 p-2.5 font-mono-tech text-[11px] leading-relaxed text-sky-200 hud-scroll">
              {tool.cypher}
            </pre>
          </div>

          {tool.error && (
            <div>
              <div className="mb-1 font-mono-tech text-[10px] tracking-[0.15em] text-red-400 uppercase">
                NEO4J SERVER RESPONSE
              </div>
              <div className="border border-red-500/35 bg-red-950/35 p-2.5 font-mono-tech text-[11px] leading-relaxed text-red-200">
                {tool.error}
              </div>
            </div>
          )}

          {tool.status === 'success' && (
            <div>
              <div className="mb-1 font-mono-tech text-[10px] tracking-[0.15em] text-emerald-400/80 uppercase">
                NEO4J RESULT ({tool.rowCount ?? 0} ROWS)
              </div>
              <pre className="max-h-48 overflow-auto border border-emerald-500/25 bg-slate-950/90 p-2.5 font-mono-tech text-[11px] leading-relaxed text-emerald-200/90 hud-scroll">
                {JSON.stringify(tool.rows ?? [], null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

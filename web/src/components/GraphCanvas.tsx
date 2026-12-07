import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Newspaper,
  Database,
  MousePointerClick,
  X,
} from 'lucide-react';
import type { EntityLabel, GraphData, GraphNode } from '../lib/types';
import { EntityAvatar } from './EntityAvatar';

interface GraphCanvasProps {
  graph: GraphData;
  onSelectNode: (slug: string) => void;
  onBackToNews: () => void;
  onLoadFullGraph: () => void;
  isMobileCompact?: boolean;
}

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
}

function computeInitialLayout(graph: GraphData, width: number, height: number): PositionedNode[] {
  const n = graph.nodes.length;
  if (n === 0) return [];

  const cx = width / 2;
  const cy = height / 2;

  // Compute node degree to place hub nodes closer to center
  const degree = new Map<string, number>();
  for (const node of graph.nodes) degree.set(node.slug, 0);
  for (const edge of graph.edges) {
    degree.set(edge.source, (degree.get(edge.source) || 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) || 0) + 1);
  }

  const sorted = [...graph.nodes].sort(
    (a, b) => (degree.get(b.slug) || 0) - (degree.get(a.slug) || 0)
  );

  // Initial radial placement with generous spacing by graph size
  const positions = new Map<string, { x: number; y: number; vx: number; vy: number }>();
  const isLarge = n > 18;
  const baseRadius = n <= 6 ? Math.min(width, height) * 0.28 : n <= 18 ? Math.min(width, height) * 0.42 : 420;

  sorted.forEach((node, idx) => {
    if (n === 1) {
      positions.set(node.slug, { x: cx, y: cy, vx: 0, vy: 0 });
      return;
    }
    if (!isLarge && n > 3 && idx === 0) {
      positions.set(node.slug, { x: cx, y: cy, vx: 0, vy: 0 });
      return;
    }
    if (isLarge) {
      // 3 concentric rings so all 45 nodes start well-separated
      const ringSpec =
        idx < 8
          ? { r: 210, i: idx, count: 8 }
          : idx < 24
            ? { r: 410, i: idx - 8, count: 16 }
            : { r: 620, i: idx - 24, count: Math.max(1, n - 24) };
      const angle = (ringSpec.i / ringSpec.count) * Math.PI * 2 - Math.PI / 2;
      positions.set(node.slug, {
        x: cx + Math.cos(angle) * ringSpec.r,
        y: cy + Math.sin(angle) * ringSpec.r,
        vx: 0,
        vy: 0,
      });
      return;
    }
    const ringIndex = n > 3 ? idx - 1 : idx;
    const ringCount = n > 3 ? n - 1 : n;
    const angle = (ringIndex / ringCount) * Math.PI * 2 - Math.PI / 2;
    positions.set(node.slug, {
      x: cx + Math.cos(angle) * baseRadius,
      y: cy + Math.sin(angle) * baseRadius,
      vx: 0,
      vy: 0,
    });
  });

  // Deterministic force relaxation + hard minimum-distance collision separation
  const repulsion = isLarge ? 26000 : 18000;
  const idealLen = isLarge ? 260 : 210;
  const springStrength = graph.edges.length > 50 ? 0.008 : 0.04;
  const minDist = isLarge ? 132 : 120;

  for (let iter = 0; iter < 85; iter++) {
    for (let i = 0; i < sorted.length; i++) {
      const a = positions.get(sorted[i].slug)!;
      for (let j = i + 1; j < sorted.length; j++) {
        const b = positions.get(sorted[j].slug)!;
        const dx = b.x - a.x || 0.5;
        const dy = b.y - a.y || 0.5;
        const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const force = repulsion / Math.max(3000, dist * dist);
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx -= fx;
        a.vy -= fy;
        b.vx += fx;
        b.vy += fy;

        // Hard collision push so node labels never overlap
        if (dist < minDist) {
          const push = (minDist - dist) * 0.45;
          const px = (dx / dist) * push;
          const py = (dy / dist) * push;
          a.x -= px;
          a.y -= py;
          b.x += px;
          b.y += py;
        }
      }
    }

    for (const edge of graph.edges) {
      const a = positions.get(edge.source);
      const b = positions.get(edge.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const diff = (dist - idealLen) * springStrength;
      const fx = (dx / dist) * diff;
      const fy = (dy / dist) * diff;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    for (const node of sorted) {
      const p = positions.get(node.slug)!;
      p.vx += (cx - p.x) * (isLarge ? 0.004 : 0.012);
      p.vy += (cy - p.y) * (isLarge ? 0.004 : 0.012);
      p.x += p.vx * 0.42;
      p.y += p.vy * 0.42;
      p.vx *= 0.62;
      p.vy *= 0.62;
    }
  }

  return graph.nodes.map((node) => {
    const p = positions.get(node.slug) || { x: cx, y: cy };
    return { ...node, x: p.x, y: p.y };
  });
}

function getNodeRingClass(label: EntityLabel, isDeadpool: boolean): string {
  if (isDeadpool) return 'border-red-500 shadow-[0_0_22px_rgba(239,68,68,0.65)]';
  switch (label) {
    case 'Hero':
      return 'border-sky-400 shadow-[0_0_22px_rgba(56,189,248,0.55)]';
    case 'Ally':
      return 'border-teal-400 shadow-[0_0_18px_rgba(45,212,191,0.45)]';
    case 'Villain':
      return 'border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.5)]';
    case 'Artifact':
      return 'border-amber-400 shadow-[0_0_22px_rgba(245,158,11,0.55)]';
    case 'Organization':
      return 'border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.45)]';
    default:
      return 'border-sky-400';
  }
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  graph,
  onSelectNode,
  onBackToNews,
  onLoadFullGraph,
  isMobileCompact = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [nodes, setNodes] = useState<PositionedNode[]>([]);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  // Pan & zoom state
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const draggingSlugRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);

  const fitNodesToContainer = (positioned: PositionedNode[]) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width || 820;
    const h = rect?.height || 620;
    if (positioned.length === 0) {
      setTransform({ x: 0, y: 0, scale: 1 });
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of positioned) {
      minX = Math.min(minX, n.x - 75);
      maxX = Math.max(maxX, n.x + 75);
      minY = Math.min(minY, n.y - 65);
      maxY = Math.max(maxY, n.y + 75);
    }
    const contentW = Math.max(160, maxX - minX);
    const contentH = Math.max(140, maxY - minY);
    const pad = 28;
    const scale = Math.min(
      1.05,
      Math.max(0.32, Math.min((w - pad * 2) / contentW, (h - pad * 2) / contentH))
    );
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setTransform({
      scale,
      x: w / 2 - midX * scale,
      y: h / 2 - midY * scale,
    });
  };

  // Recompute layout whenever graph changes, and re-fit on container resize (mobile/desktop)
  useEffect(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width || 820;
    const h = rect?.height || 620;
    const laidOut = computeInitialLayout(graph, w, h);
    setNodes(laidOut);
    fitNodesToContainer(laidOut);

    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      fitNodesToContainer(laidOut);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [graph]);

  const zoomAtCenter = (factor: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = (rect?.width || 820) / 2;
    const cy = (rect?.height || 620) / 2;
    setTransform((prev) => {
      const nextScale = Math.min(2.4, Math.max(0.3, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  // Non-passive wheel listener to prevent page scroll without React passive warning
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setTransform((prev) => {
        const nextScale = Math.min(2.4, Math.max(0.3, prev.scale * factor));
        const ratio = nextScale / prev.scale;
        return {
          scale: nextScale,
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
        };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const nodeMap = useMemo(() => {
    const m = new Map<string, PositionedNode>();
    for (const n of nodes) m.set(n.slug, n);
    return m;
  }, [nodes]);

  const connectedToHovered = useMemo(() => {
    if (!hoveredSlug) return null;
    const s = new Set<string>([hoveredSlug]);
    for (const e of graph.edges) {
      if (e.source === hoveredSlug) s.add(e.target);
      if (e.target === hoveredSlug) s.add(e.source);
    }
    return s;
  }, [hoveredSlug, graph.edges]);

  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-graph-node]')) return;
    isPanningRef.current = true;
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      tx: transform.x,
      ty: transform.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingSlugRef.current) {
      dragMovedRef.current = true;
      const dx = e.movementX / transform.scale;
      const dy = e.movementY / transform.scale;
      const slug = draggingSlugRef.current;
      setNodes((prev) =>
        prev.map((n) => (n.slug === slug ? { ...n, x: n.x + dx, y: n.y + dy } : n))
      );
      return;
    }

    if (isPanningRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setTransform((prev) => ({
        ...prev,
        x: panStartRef.current.tx + dx,
        y: panStartRef.current.ty + dy,
      }));
    }
  };

  const handlePointerUp = () => {
    isPanningRef.current = false;
    draggingSlugRef.current = null;
  };

  const resetView = () => {
    fitNodesToContainer(nodes);
  };

  return (
    <section className="relative flex h-full flex-col overflow-hidden bg-slate-950/60">
      {/* Top HUD Toolbar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/20 bg-slate-950/85 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="font-display text-xs md:text-sm font-bold tracking-[0.18em] text-sky-100 uppercase">
              TACTICAL ENTITY GRAPH
            </h2>
            <p className="font-mono-tech text-[10px] tracking-[0.14em] text-sky-400/75 uppercase">
              {graph.nodes.length} NODES · {graph.edges.length} RELATIONSHIPS
            </p>
          </div>

          {/* Explicit vs Inferred legend */}
          <div className="hidden lg:flex items-center gap-3 border-l border-sky-400/20 pl-3 font-mono-tech text-[10px] uppercase">
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="inline-block h-0.5 w-5 bg-sky-400 shadow-[0_0_6px_#38bdf8]" />
              EXPLICIT
            </span>
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="inline-block h-0.5 w-5 border-b-2 border-dashed border-amber-400" />
              INFERRED
            </span>
            <span className="flex items-center gap-1.5 text-red-400">
              <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
              TEMPAD LEAK
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {graph.nodes.length < 40 && (
            <button
              type="button"
              onClick={onLoadFullGraph}
              className="flex items-center gap-1.5 border border-sky-400/35 bg-sky-500/10 px-2.5 py-1 font-mono-tech text-[10px] tracking-wider text-sky-200 uppercase transition hover:border-sky-300 hover:bg-sky-500/20 cursor-pointer"
            >
              <Database className="h-3 w-3" />
              ALL 45 NODES
            </button>
          )}
          <button
            type="button"
            onClick={onBackToNews}
            className="flex items-center gap-1.5 border border-sky-400/35 bg-slate-900 px-2.5 py-1 font-mono-tech text-[10px] tracking-wider text-sky-200 uppercase transition hover:border-amber-400 hover:text-amber-300 cursor-pointer"
          >
            {isMobileCompact ? (
              <>
                <X className="h-3 w-3" />
                HIDE GRAPH
              </>
            ) : (
              <>
                <Newspaper className="h-3 w-3" />
                LATEST NEWS
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Pan/Zoom Canvas */}
      <div
        ref={containerRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative flex-1 overflow-hidden cursor-grab active:cursor-grabbing select-none"
      >
        {/* Subtle S.H.I.E.L.D. radar rings in background */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15">
          <div className="h-[360px] w-[360px] rounded-full border border-sky-400/40" />
          <div className="absolute h-[580px] w-[580px] rounded-full border border-dashed border-sky-400/30" />
        </div>

        {/* Transformed World Layer */}
        <div
          className="absolute inset-0 origin-top-left"
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          }}
        >
          {/* SVG Edges */}
          <svg className="pointer-events-none absolute inset-0 overflow-visible" width="1" height="1">
            <defs>
              <marker
                id="arrow-explicit"
                viewBox="0 0 10 10"
                refX="32"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#38bdf8" />
              </marker>
            </defs>

            {graph.edges.map((edge) => {
              const s = nodeMap.get(edge.source);
              const t = nodeMap.get(edge.target);
              if (!s || !t) return null;

              const isHighlighted =
                !hoveredSlug ||
                edge.source === hoveredSlug ||
                edge.target === hoveredSlug;

              const mx = (s.x + t.x) / 2;
              const my = (s.y + t.y) / 2;

              return (
                <g key={edge.id} opacity={isHighlighted ? 0.95 : 0.16}>
                  <line
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke={edge.inferred ? '#f59e0b' : '#38bdf8'}
                    strokeWidth={hoveredSlug && isHighlighted ? 2.4 : 1.6}
                    strokeDasharray={edge.inferred ? '7 5' : 'none'}
                    className={edge.inferred ? 'animate-edge-flow' : ''}
                    markerEnd={edge.inferred ? undefined : 'url(#arrow-explicit)'}
                  />

                  {/* Edge Label Pill (always show on subgraphs; on dense 45-node graph show on hover) */}
                  {(graph.edges.length <= 30 || (hoveredSlug && isHighlighted)) && (
                    <g transform={`translate(${mx}, ${my})`}>
                      <rect
                        x={-(edge.type.length * 3.4 + 8)}
                        y={-9}
                        width={edge.type.length * 6.8 + 16}
                        height={18}
                        rx={3}
                        fill={edge.inferred ? 'rgba(69, 26, 3, 0.92)' : 'rgba(3, 16, 32, 0.92)'}
                        stroke={edge.inferred ? 'rgba(245, 158, 11, 0.65)' : 'rgba(56, 189, 248, 0.45)'}
                        strokeWidth={0.9}
                      />
                      <text
                        textAnchor="middle"
                        dy="3.5"
                        fill={edge.inferred ? '#fcd34d' : '#bae6fd'}
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        {edge.type}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* HTML HUD Nodes (portrait circle strictly centered at (node.x, node.y) so edges align dead-center) */}
          {nodes.map((node) => {
            const dimmed = connectedToHovered && !connectedToHovered.has(node.slug);
            return (
              <div
                key={node.slug}
                data-graph-node
                style={{
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                }}
                onMouseEnter={() => setHoveredSlug(node.slug)}
                onMouseLeave={() => setHoveredSlug(null)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  draggingSlugRef.current = node.slug;
                  dragMovedRef.current = false;
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!dragMovedRef.current) {
                    onSelectNode(node.slug);
                  }
                }}
                className={`group absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-opacity duration-200 ${
                  dimmed ? 'opacity-25' : 'opacity-100'
                }`}
              >
                {/* Portrait Ring centered at exact (node.x, node.y) */}
                <div
                  className={`relative h-14 w-14 rounded-full border-2 p-0.5 bg-slate-950 transition-transform duration-200 group-hover:scale-110 ${getNodeRingClass(
                    node.label,
                    node.isDeadpool
                  )}`}
                >
                  <EntityAvatar
                    name={node.name}
                    label={node.label}
                    image={node.image}
                    isDeadpool={node.isDeadpool}
                    size="sm"
                    className="h-full w-full rounded-full"
                  />
                  {node.isDeadpool && (
                    <img
                      src="/assets/deadpool_icon.png"
                      alt="Deadpool"
                      className="absolute -right-1 -top-1 h-5 w-5 rounded-full border border-red-400 bg-black p-0.5"
                    />
                  )}
                </div>

                {/* Name + Type Tag positioned cleanly BELOW the circle without shifting the circle's center */}
                <div
                  className={`pointer-events-none absolute top-full left-1/2 mt-1.5 -translate-x-1/2 flex flex-col items-center border px-2 py-0.5 backdrop-blur-md transition-colors ${
                    node.isDeadpool
                      ? 'border-red-500/60 bg-red-950/85 text-red-100'
                      : 'border-sky-400/40 bg-slate-950/85 text-sky-50 group-hover:border-sky-300'
                  }`}
                >
                  <span className="whitespace-nowrap font-display text-[11px] font-bold tracking-wide">
                    {node.name}
                  </span>
                  <span
                    className={`font-mono-tech text-[8.5px] tracking-[0.15em] uppercase ${
                      node.isDeadpool ? 'text-yellow-300' : 'text-sky-400/80'
                    }`}
                  >
                    {node.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom-left click hint (hidden on narrow mobile to avoid zoom-bar overlap) */}
        <div className="pointer-events-none hidden sm:flex absolute bottom-3 left-3 z-20 items-center gap-1.5 border border-sky-400/25 bg-slate-950/80 px-2.5 py-1 font-mono-tech text-[10px] tracking-wider text-sky-300/80 uppercase backdrop-blur-sm">
          <MousePointerClick className="h-3.5 w-3.5 text-amber-400" />
          CLICK ANY NODE FOR DOSSIER · DRAG TO REPOSITION · SCROLL TO ZOOM
        </div>

        {/* Bottom-right Zoom Controls */}
        <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 border border-sky-400/30 bg-slate-950/85 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => zoomAtCenter(1.22)}
            className="flex h-7 w-7 items-center justify-center text-sky-300 hover:bg-sky-500/20 cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomAtCenter(0.82)}
            className="flex h-7 w-7 items-center justify-center text-sky-300 hover:bg-sky-500/20 cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="flex h-7 w-7 items-center justify-center text-sky-300 hover:bg-sky-500/20 cursor-pointer"
            title="Reset View"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};

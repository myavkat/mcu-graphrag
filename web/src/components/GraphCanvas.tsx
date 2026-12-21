import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Frame,
  Newspaper,
  Database,
  MousePointerClick,
  X,
} from 'lucide-react';
import type { EntityLabel, GraphData, GraphNode } from '../lib/types';
import { EntityAvatar } from './EntityAvatar';
import { soundEngine } from '../lib/sound';

interface GraphCanvasProps {
  graph: GraphData;
  onSelectNode: (slug: string) => void;
  onBackToNews: () => void;
  onLoadFullGraph: () => void;
  isMobileCompact?: boolean;
  isGraphExpanded?: boolean;
  onToggleExpand?: () => void;
}

interface PositionedNode extends GraphNode {
  x: number;
  y: number;
}

interface Transform {
  x: number;
  y: number;
  scale: number;
}

interface PointerPoint {
  x: number;
  y: number;
}

type GestureMode = 'idle' | 'pan' | 'node' | 'pinch';

const MIN_SCALE = 0.16;
const MAX_SCALE = 3.0;
const FIT_MAX_SCALE = 1.05;
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DIST = 32;
const NODE_HALF_W = 75;
const NODE_HALF_H = 65;
const FIT_PADDING = 28;

const EDGE_LANE_SPREAD_MIN = 44;
const EDGE_LANE_SPREAD_MAX = 72;

const clampScale = (value: number): number =>
  Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));

/** True only for devices whose primary pointer can actually hover (mouse/trackpad). */
const isHoverCapable = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

interface EdgeCurve {
  d: string;
  labelX: number;
  labelY: number;
}

/**
 * Build the quadratic Bézier for one edge of a node pair.
 *
 * `lane` is the symmetric slot inside the pair group (`idx - (count - 1) / 2`,
 * `0` for a lone edge). The perpendicular is always derived from the canonical
 * `a -> b` orientation (slug `a < slug b`) so `A->B` and `B->A` never cancel
 * onto the same chord. A quadratic reaches only half of its control offset at
 * `t = 0.5`, so the control point uses `2 * spread` to get `spread` pixels of
 * real visual separation between adjacent lanes.
 */
function computeEdgeCurve(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  lane: number,
  sourceIsCanonical: boolean
): EdgeCurve {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);

  // Self-loop (or two nodes stacked on top of each other): arch above the node.
  if (dist < 0.5) {
    const shift = lane * 48;
    const startX = x1 - 26 + shift;
    const startY = y1 - 30;
    const controlX = x1 + shift;
    const controlY = y1 - 150;
    const endX = x1 + 26 + shift;
    const endY = y1 - 30;
    return {
      d: `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`,
      labelX: 0.25 * startX + 0.5 * controlX + 0.25 * endX,
      labelY: 0.25 * startY + 0.5 * controlY + 0.25 * endY,
    };
  }

  const ax = sourceIsCanonical ? x1 : x2;
  const ay = sourceIsCanonical ? y1 : y2;
  const bx = sourceIsCanonical ? x2 : x1;
  const by = sourceIsCanonical ? y2 : y1;

  // Canonical unit normal of the a -> b chord.
  const nx = -(by - ay) / dist;
  const ny = (bx - ax) / dist;

  const spread = Math.max(
    EDGE_LANE_SPREAD_MIN,
    Math.min(EDGE_LANE_SPREAD_MAX, dist * 0.28)
  );
  const controlOffset = lane * spread * 2;
  const controlX = (ax + bx) / 2 + nx * controlOffset;
  const controlY = (ay + by) / 2 + ny * controlOffset;

  return {
    d:
      lane === 0
        ? `M ${x1} ${y1} L ${x2} ${y2}`
        : `M ${x1} ${y1} Q ${controlX} ${controlY} ${x2} ${y2}`,
    // Exact quadratic midpoint B(0.5), so the label rides its own curve.
    labelX: 0.25 * x1 + 0.5 * controlX + 0.25 * x2,
    labelY: 0.25 * y1 + 0.5 * controlY + 0.25 * y2,
  };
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

function computeFitTransform(
  positioned: PositionedNode[],
  width: number,
  height: number
): Transform {
  if (positioned.length === 0) return { x: 0, y: 0, scale: 1 };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of positioned) {
    minX = Math.min(minX, n.x - NODE_HALF_W);
    maxX = Math.max(maxX, n.x + NODE_HALF_W);
    minY = Math.min(minY, n.y - NODE_HALF_H);
    maxY = Math.max(maxY, n.y + NODE_HALF_W);
  }

  const contentW = Math.max(160, maxX - minX);
  const contentH = Math.max(140, maxY - minY);
  const rawScale = Math.min(
    (width - FIT_PADDING * 2) / contentW,
    (height - FIT_PADDING * 2) / contentH
  );
  const scale = Math.min(FIT_MAX_SCALE, clampScale(rawScale));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return {
    scale,
    x: width / 2 - midX * scale,
    y: height / 2 - midY * scale,
  };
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
    case 'Weapon':
    case 'InfinityStone':
    case 'Relic':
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
  isGraphExpanded = false,
  onToggleExpand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [nodes, setNodes] = useState<PositionedNode[]>([]);
  const nodesRef = useRef<PositionedNode[]>([]);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  // Pan & zoom state. The ref is the source of truth so pointer events never
  // read stale React state during a gesture.
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, scale: 1 });
  const transformRef = useRef<Transform>(transform);

  // Gesture bookkeeping
  const activePointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const gestureRef = useRef<GestureMode>('idle');
  const panStartRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const pinchRef = useRef({ dist: 0, midX: 0, midY: 0 });
  const draggingSlugRef = useRef<string | null>(null);
  const dragMovedRef = useRef(false);
  const dragStartRef = useRef<PointerPoint>({ x: 0, y: 0 });
  const didPinchRef = useRef(false);
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });
  const lastTouchZoomAtRef = useRef(0);
  const lastHoverSoundAtRef = useRef(0);

  // Frame batching / tweening
  const commitFrameRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const zoomPercent = Math.round(transform.scale * 100);

  const stopAnimation = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
  }, []);

  const commitTransform = useCallback((next: Transform, immediate = false) => {
    transformRef.current = next;
    if (immediate) {
      if (commitFrameRef.current !== null) {
        cancelAnimationFrame(commitFrameRef.current);
        commitFrameRef.current = null;
      }
      setTransform(next);
      return;
    }
    if (commitFrameRef.current === null) {
      commitFrameRef.current = requestAnimationFrame(() => {
        commitFrameRef.current = null;
        setTransform(transformRef.current);
      });
    }
  }, []);

  // Smooth rAF tween (eased in log-scale so zoom feels linear to the eye).
  const animateTo = useCallback(
    (target: Transform, duration = 300) => {
      if (typeof window === 'undefined') {
        commitTransform(target, true);
        return;
      }
      stopAnimation();
      const from = transformRef.current;
      const settled =
        Math.abs(from.x - target.x) < 0.5 &&
        Math.abs(from.y - target.y) < 0.5 &&
        Math.abs(from.scale - target.scale) < 0.001;
      if (settled) {
        commitTransform(target, true);
        return;
      }

      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        commitTransform(
          {
            x: from.x + (target.x - from.x) * eased,
            y: from.y + (target.y - from.y) * eased,
            scale: from.scale * Math.pow(target.scale / from.scale, eased),
          },
          true
        );
        if (t < 1) {
          animationFrameRef.current = requestAnimationFrame(step);
        } else {
          animationFrameRef.current = null;
        }
      };
      animationFrameRef.current = requestAnimationFrame(step);
    },
    [commitTransform, stopAnimation]
  );

  useEffect(
    () => () => {
      stopAnimation();
      if (commitFrameRef.current !== null) {
        cancelAnimationFrame(commitFrameRef.current);
        commitFrameRef.current = null;
      }
    },
    [stopAnimation]
  );

  // If the window loses focus mid-gesture (alt-tab, OS gesture), the pointerup
  // may never arrive. Flush stale pointers so the next touch starts clean.
  useEffect(() => {
    const cancelAllPointers = () => {
      activePointersRef.current.clear();
      gestureRef.current = 'idle';
      draggingSlugRef.current = null;
      dragMovedRef.current = false;
      didPinchRef.current = false;
    };
    window.addEventListener('blur', cancelAllPointers);
    return () => window.removeEventListener('blur', cancelAllPointers);
  }, []);

  const fitNodesToContainer = useCallback(
    (positioned: PositionedNode[], animated = true) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      // A display:none pane has no meaningful box; refit when it becomes visible.
      if (rect.width < 2 || rect.height < 2) return;
      const target = computeFitTransform(positioned, rect.width, rect.height);
      if (animated) {
        animateTo(target, 340);
      } else {
        stopAnimation();
        commitTransform(target, true);
      }
    },
    [animateTo, commitTransform, stopAnimation]
  );

  // Recompute layout whenever the graph changes, then fit it to the container.
  useEffect(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect && rect.width > 2 ? rect.width : 820;
    const h = rect && rect.height > 2 ? rect.height : 620;
    const laidOut = computeInitialLayout(graph, w, h);
    nodesRef.current = laidOut;
    setNodes(laidOut);
    fitNodesToContainer(laidOut, false);
  }, [graph, fitNodesToContainer]);

  // Refit whenever the container itself resizes (mobile rotation, focus mode,
  // desktop breakpoint flips). This is what keeps the graph un-clipped when
  // isGraphExpanded toggles the pane from 7/12 to 12/12 columns.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    let lastW = 0;
    let lastH = 0;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const width = entry.contentRect.width;
      const height = entry.contentRect.height;
      if (width < 2 || height < 2) {
        lastW = 0;
        lastH = 0;
        return;
      }
      if (Math.abs(width - lastW) < 1 && Math.abs(height - lastH) < 1) return;
      const isFirstMeasurement = lastW === 0;
      lastW = width;
      lastH = height;
      if (gestureRef.current !== 'idle') return;
      fitNodesToContainer(nodesRef.current, !isFirstMeasurement);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitNodesToContainer]);

  // Focus-mode toggle: refit once the new layout has settled. The ResizeObserver
  // normally covers this, but this guarantee covers panes whose pixel size is
  // unchanged (e.g. a desktop toggle that only changes the grid span).
  const expandRef = useRef({ value: isGraphExpanded });
  useEffect(() => {
    if (expandRef.current.value === isGraphExpanded) return;
    expandRef.current.value = isGraphExpanded;
    const raf = requestAnimationFrame(() => {
      if (gestureRef.current !== 'idle') return;
      fitNodesToContainer(nodesRef.current, true);
    });
    return () => cancelAnimationFrame(raf);
  }, [isGraphExpanded, fitNodesToContainer]);

  // Only pointer-active: ±/0/ keys stay scoped to a focused canvas, never the chat input.
  const handleCanvasKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        soundEngine.play('ui_click');
        const rect = containerRef.current?.getBoundingClientRect();
        const px = (rect?.width || 820) / 2;
        const py = (rect?.height || 620) / 2;
        const prev = transformRef.current;
        const nextScale = clampScale(prev.scale * 1.22);
        const ratio = nextScale / prev.scale;
        animateTo(
          { scale: nextScale, x: px - (px - prev.x) * ratio, y: py - (py - prev.y) * ratio },
          240
        );
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        soundEngine.play('ui_click');
        const rect = containerRef.current?.getBoundingClientRect();
        const px = (rect?.width || 820) / 2;
        const py = (rect?.height || 620) / 2;
        const prev = transformRef.current;
        const nextScale = clampScale(prev.scale * 0.82);
        const ratio = nextScale / prev.scale;
        animateTo({ scale: nextScale, x: px - (px - prev.x) * ratio, y: py - (py - prev.y) * ratio }, 240);
      } else if (e.key === '0') {
        e.preventDefault();
        soundEngine.play('ui_click');
        fitNodesToContainer(nodesRef.current, true);
      }
    },
    [animateTo, fitNodesToContainer]
  );

  const anchorTransform = useCallback((anchorX: number, anchorY: number, rawScale: number): Transform => {
    const prev = transformRef.current;
    const nextScale = clampScale(rawScale);
    const ratio = nextScale / prev.scale;
    return {
      scale: nextScale,
      x: anchorX - (anchorX - prev.x) * ratio,
      y: anchorY - (anchorY - prev.y) * ratio,
    };
  }, []);

  const zoomAtCenter = useCallback(
    (factor: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = (rect?.width || 820) / 2;
      const cy = (rect?.height || 620) / 2;
      animateTo(anchorTransform(cx, cy, transformRef.current.scale * factor), 260);
    },
    [anchorTransform, animateTo]
  );

  const resetView = useCallback(() => {
    fitNodesToContainer(nodesRef.current, true);
  }, [fitNodesToContainer]);

  // Double-tap (touch) / double-click (mouse): focus the tapped spot, or reset
  // when the user is already zoomed well past 1.5x.
  const doubleTapZoom = useCallback(
    (px: number, py: number, fromTouch: boolean) => {
      if (fromTouch) lastTouchZoomAtRef.current = performance.now();
      if (transformRef.current.scale > 1.5) {
        fitNodesToContainer(nodesRef.current, true);
        return;
      }
      animateTo(
        anchorTransform(px, py, transformRef.current.scale * 1.8),
        320
      );
    },
    [anchorTransform, animateTo, fitNodesToContainer]
  );

  // Non-passive wheel listener so page scroll never steals cursor zoom.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const prev = transformRef.current;
      if (e.deltaY === 0) return;
      // Trackpad pinch arrives as ctrl+wheel with small deltas.
      const factor = e.ctrlKey ? (e.deltaY < 0 ? 1.08 : 0.93) : e.deltaY < 0 ? 1.12 : 0.89;
      const nextScale = clampScale(prev.scale * factor);
      const ratio = nextScale / prev.scale;
      stopAnimation();
      commitTransform(
        {
          scale: nextScale,
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
        },
        false
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [commitTransform, stopAnimation]);

  const toContainerPoint = useCallback((clientX: number, clientY: number): PointerPoint | null => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const beginPinch = useCallback(() => {
    const points = Array.from(activePointersRef.current.values());
    if (points.length < 2) return;
    const [a, b] = points;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    pinchRef.current = {
      dist: Math.max(1, Math.hypot(dx, dy)),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
    gestureRef.current = 'pinch';
    draggingSlugRef.current = null;
    dragMovedRef.current = true;
    didPinchRef.current = true;
    stopAnimation();
  }, [stopAnimation]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const targetEl = e.target as HTMLElement;
      // Toolbar / zoom-cluster buttons must keep their native click behaviour.
      if (targetEl.closest('button, [data-graph-control]')) return;

      const point = toContainerPoint(e.clientX, e.clientY);
      if (!point) return;

      stopAnimation();
      activePointersRef.current.set(e.pointerId, point);
      const pointerCount = activePointersRef.current.size;

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture is best-effort; handlers still work without it.
      }

      if (pointerCount >= 2) {
        beginPinch();
        return;
      }

      didPinchRef.current = false;
      dragMovedRef.current = false;
      dragStartRef.current = point;

      const nodeEl = targetEl.closest('[data-graph-node]');
      const slug = nodeEl?.getAttribute('data-node-slug') || null;
      if (slug) {
        gestureRef.current = 'node';
        draggingSlugRef.current = slug;
        dragStartRef.current = point;
        return;
      }

      gestureRef.current = 'pan';
      draggingSlugRef.current = null;
      panStartRef.current = {
        x: point.x,
        y: point.y,
        tx: transformRef.current.x,
        ty: transformRef.current.y,
      };
    },
    [beginPinch, stopAnimation, toContainerPoint]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const previous = activePointersRef.current.get(e.pointerId);
      if (!previous) return;
      const point = toContainerPoint(e.clientX, e.clientY);
      if (!point) return;
      activePointersRef.current.set(e.pointerId, point);

      // ----- Two-finger pinch + pan (anchored on the live midpoint) -----
      if (activePointersRef.current.size >= 2) {
        if (gestureRef.current !== 'pinch') beginPinch();
        const points = Array.from(activePointersRef.current.values());
        const [a, b] = points;
        const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        const pinch = pinchRef.current;
        if (!Number.isFinite(dist) || pinch.dist <= 0) return;

        const prev = transformRef.current;
        const nextScale = clampScale(prev.scale * (dist / pinch.dist));
        const ratio = nextScale / prev.scale;
        // Combining the scale anchor with the midpoint delta gives native
        // "pinch and slide at the same time" behaviour.
        commitTransform(
          {
            scale: nextScale,
            x: midX - (pinch.midX - prev.x) * ratio,
            y: midY - (pinch.midY - prev.y) * ratio,
          },
          false
        );
        pinchRef.current = { dist, midX, midY };
        return;
      }

      // ----- Single pointer: node drag -----
      if (gestureRef.current === 'node' && draggingSlugRef.current) {
        const travel = Math.hypot(
          point.x - dragStartRef.current.x,
          point.y - dragStartRef.current.y
        );
        if (!dragMovedRef.current && travel < 4) return;
        dragMovedRef.current = true;

        const dx = point.x - previous.x;
        const dy = point.y - previous.y;
        const scale = transformRef.current.scale;
        const slug = draggingSlugRef.current;
        setNodes((prevNodes) => {
          const nextNodes = prevNodes.map((n) =>
            n.slug === slug ? { ...n, x: n.x + dx / scale, y: n.y + dy / scale } : n
          );
          nodesRef.current = nextNodes;
          return nextNodes;
        });
        return;
      }

      // ----- Single pointer: canvas pan -----
      if (gestureRef.current === 'pan') {
        const travel = Math.hypot(
          point.x - panStartRef.current.x,
          point.y - panStartRef.current.y
        );
        if (travel > 6) dragMovedRef.current = true;
        commitTransform(
          {
            scale: transformRef.current.scale,
            x: panStartRef.current.tx + (point.x - panStartRef.current.x),
            y: panStartRef.current.ty + (point.y - panStartRef.current.y),
          },
          false
        );
      }
    },
    [beginPinch, commitTransform, toContainerPoint]
  );

  const finishPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const gesture = gestureRef.current;
      const activeSlug = draggingSlugRef.current;
      const moved = dragMovedRef.current;
      const pointerType = e.pointerType;
      const point = toContainerPoint(e.clientX, e.clientY);

      activePointersRef.current.delete(e.pointerId);
      const el = containerRef.current;
      if (el) {
        try {
          if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        } catch {
          // Capture may already have been released by the browser.
        }
      }

      const remaining = activePointersRef.current.size;
      if (remaining >= 2) {
        beginPinch();
        return;
      }

      // 2 -> 1 fingers: hand straight off to one-finger pan with the current
      // transform, so the graph never jumps when a finger lifts.
      if (remaining === 1) {
        const [only] = Array.from(activePointersRef.current.values());
        gestureRef.current = 'pan';
        draggingSlugRef.current = null;
        panStartRef.current = {
          x: only.x,
          y: only.y,
          tx: transformRef.current.x,
          ty: transformRef.current.y,
        };
        return;
      }

      gestureRef.current = 'idle';
      draggingSlugRef.current = null;
      dragMovedRef.current = false;
      const pinched = didPinchRef.current;
      didPinchRef.current = false;

      if (cancelled || gesture === 'pinch' || pinched) return;

      if (gesture === 'node' && activeSlug) {
        if (!moved) {
          soundEngine.play('node_select');
          onSelectNode(activeSlug);
        }
        return;
      }

      if (!moved && pointerType === 'touch' && point) {
        const now = performance.now();
        const last = lastTapRef.current;
        const isDoubleTap =
          now - last.time <= DOUBLE_TAP_MS &&
          Math.hypot(point.x - last.x, point.y - last.y) <= DOUBLE_TAP_DIST;
        if (isDoubleTap) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          doubleTapZoom(point.x, point.y, true);
        } else {
          lastTapRef.current = { time: now, x: point.x, y: point.y };
        }
      }
    },
    [beginPinch, doubleTapZoom, onSelectNode, toContainerPoint]
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => finishPointer(e, false),
    [finishPointer]
  );

  const handleCanvasPointerCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => finishPointer(e, true),
    [finishPointer]
  );

  const handleCanvasDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const targetEl = e.target as HTMLElement;
      if (targetEl.closest('[data-graph-node]') || targetEl.closest('button')) return;
      // A touch double-tap already fired; ignore the synthetic dblclick.
      if (performance.now() - lastTouchZoomAtRef.current < 500) return;
      const point = toContainerPoint(e.clientX, e.clientY);
      if (!point) return;
      doubleTapZoom(point.x, point.y, false);
    },
    [doubleTapZoom, toContainerPoint]
  );

  const handleNodeEnter = useCallback((slug: string) => {
    if (!isHoverCapable()) return;
    setHoveredSlug(slug);
    const now = performance.now();
    if (now - lastHoverSoundAtRef.current > 90) {
      lastHoverSoundAtRef.current = now;
      soundEngine.play('node_hover');
    }
  }, []);

  const handleNodeLeave = useCallback(() => {
    if (!isHoverCapable()) return;
    setHoveredSlug(null);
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

  // Deterministic symmetric lane per edge: group by canonical unordered pair,
  // order each group stably, then spread the slots evenly around zero.
  const edgeLanes = useMemo(() => {
    const groups = new Map<string, number[]>();
    graph.edges.forEach((edge, index) => {
      const pairKey =
        edge.source < edge.target
          ? `${edge.source}||${edge.target}`
          : `${edge.target}||${edge.source}`;
      const bucket = groups.get(pairKey);
      if (bucket) bucket.push(index);
      else groups.set(pairKey, [index]);
    });

    const lanes = new Array<number>(graph.edges.length).fill(0);
    for (const indices of groups.values()) {
      const ordered = [...indices].sort((ia, ib) => {
        const a = graph.edges[ia];
        const b = graph.edges[ib];
        const keyA = `${a.source}|${a.type}|${a.target}`;
        const keyB = `${b.source}|${b.type}|${b.target}`;
        if (keyA !== keyB) return keyA < keyB ? -1 : 1;
        return ia - ib;
      });
      const count = ordered.length;
      ordered.forEach((index, idx) => {
        lanes[index] = idx - (count - 1) / 2;
      });
    }
    return lanes;
  }, [graph.edges]);

  // Memoised layers: panning/pinching only re-renders the transform wrapper,
  // not the ~45 nodes and every edge.
  const edgeLayer = useMemo(
    () => (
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

        {graph.edges.map((edge, edgeIndex) => {
          const s = nodeMap.get(edge.source);
          const t = nodeMap.get(edge.target);
          if (!s || !t) return null;

          const isHighlighted =
            !hoveredSlug || edge.source === hoveredSlug || edge.target === hoveredSlug;

          const lane = edgeLanes[edgeIndex] ?? 0;
          const curve = computeEdgeCurve(
            s.x,
            s.y,
            t.x,
            t.y,
            lane,
            edge.source < edge.target
          );

          return (
            <g key={edge.id} opacity={isHighlighted ? 0.95 : 0.16}>
              <path
                d={curve.d}
                fill="none"
                stroke={edge.inferred ? '#f59e0b' : '#38bdf8'}
                strokeWidth={hoveredSlug && isHighlighted ? 2.4 : 1.6}
                strokeDasharray={edge.inferred ? '7 5' : 'none'}
                className={edge.inferred ? 'animate-edge-flow' : ''}
                markerEnd={edge.inferred ? undefined : 'url(#arrow-explicit)'}
              />

              {/* Edge Label Pill (always show on subgraphs; on dense 45-node graph show on hover) */}
              {(graph.edges.length <= 30 || (hoveredSlug && isHighlighted)) && (
                <g transform={`translate(${curve.labelX}, ${curve.labelY})`}>
                  <rect
                    x={-(edge.type.length * 3.4 + 8)}
                    y={-9}
                    width={edge.type.length * 6.8 + 16}
                    height={18}
                    rx={3}
                    fill={edge.inferred ? 'rgba(69, 26, 3, 0.92)' : 'rgba(3, 16, 32, 0.92)'}
                    stroke={
                      edge.inferred ? 'rgba(245, 158, 11, 0.65)' : 'rgba(56, 189, 248, 0.45)'
                    }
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
    ),
    [edgeLanes, graph.edges, nodeMap, hoveredSlug]
  );

  const nodeLayer = useMemo(
    () =>
      nodes.map((node) => {
        const dimmed = connectedToHovered && !connectedToHovered.has(node.slug);
        return (
          <div
            key={node.slug}
            data-graph-node
            data-node-slug={node.slug}
            aria-label={`${node.name} — ${node.label}`}
            style={{
              left: `${node.x}px`,
              top: `${node.y}px`,
            }}
            onMouseEnter={() => handleNodeEnter(node.slug)}
            onMouseLeave={handleNodeLeave}
            className={`group absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-opacity duration-200 ${
              dimmed ? 'opacity-25' : 'opacity-100'
            }`}
          >
            {/* Portrait Ring centered at exact (node.x, node.y) */}
            <div
              className={`relative h-14 w-14 rounded-full border-2 bg-slate-950 p-0.5 transition-transform duration-200 group-hover:scale-110 ${getNodeRingClass(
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
      }),
    [nodes, connectedToHovered, handleNodeEnter, handleNodeLeave]
  );

  return (
    <section className="relative flex h-full w-full flex-col overflow-hidden bg-slate-950/60">
      {/* Top HUD Toolbar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/20 bg-slate-950/85 px-4 py-2.5 backdrop-blur-md md:h-14 md:flex-nowrap md:py-0">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="font-display text-xs lg:text-sm font-bold tracking-[0.18em] text-sky-100 uppercase">
              TACTICAL ENTITY GRAPH
            </h2>
            <p className="font-mono-tech text-[10px] tracking-[0.14em] text-sky-400/75 uppercase">
              {graph.nodes.length} NODES · {graph.edges.length} RELATIONSHIPS
            </p>
          </div>

          {isGraphExpanded && (
            <span className="hidden sm:inline-block border border-amber-400/50 bg-amber-500/10 px-1.5 py-0.5 font-mono-tech text-[9px] tracking-[0.18em] text-amber-300 uppercase">
              FOCUS MODE
            </span>
          )}

          {/* Explicit vs Inferred legend */}
          <div className="hidden xl:flex items-center gap-3 border-l border-sky-400/20 pl-3 font-mono-tech text-[10px] uppercase">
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
              onClick={() => {
                soundEngine.play('ui_click');
                onLoadFullGraph();
              }}
              className="flex min-h-8 items-center gap-1.5 border border-sky-400/35 bg-sky-500/10 px-2 py-1.5 font-mono-tech text-[10px] tracking-wider text-sky-200 uppercase transition hover:border-sky-300 hover:bg-sky-500/20 sm:px-2.5 cursor-pointer"
            >
              <Database className="h-3 w-3" />
              <span className="sm:hidden">ALL 45</span>
              <span className="hidden sm:inline">ALL 45 NODES</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.play('ui_click');
              onBackToNews();
            }}
            className="flex min-h-8 items-center gap-1.5 border border-sky-400/35 bg-slate-900 px-2 py-1.5 font-mono-tech text-[10px] tracking-wider text-sky-200 uppercase transition hover:border-amber-400 hover:text-amber-300 sm:px-2.5 cursor-pointer"
          >
            {isMobileCompact ? (
              <>
                <X className="h-3 w-3" />
                <span className="sm:hidden">HIDE</span>
                <span className="hidden sm:inline">HIDE GRAPH</span>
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

      {/* Interactive Pan/Pinch/Zoom Canvas */}
      <div
        ref={containerRef}
        role="application"
        aria-label="Interactive entity graph. Drag to pan, pinch or scroll to zoom, press plus or minus to zoom, press zero to reset."
        tabIndex={0}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerCancel}
        onDoubleClick={handleCanvasDoubleClick}
        onKeyDown={handleCanvasKeyDown}
        className="relative flex-1 touch-none overflow-hidden outline-none cursor-grab active:cursor-grabbing select-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-sky-400/60"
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
            transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
            willChange: 'transform',
          }}
        >
          {edgeLayer}
          {nodeLayer}
        </div>

        {/* Bottom-left click hint (hidden on narrow mobile to avoid zoom-bar overlap) */}
        <div className="pointer-events-none hidden xl:flex absolute bottom-3 left-3 z-20 items-center gap-1.5 border border-sky-400/25 bg-slate-950/80 px-2.5 py-1 font-mono-tech text-[10px] tracking-wider text-sky-300/80 uppercase backdrop-blur-sm">
          <MousePointerClick className="h-3.5 w-3.5 text-amber-400" />
          CLICK NODE FOR DOSSIER · PINCH/SCROLL TO ZOOM · DRAG TO PAN
        </div>

        {/* Bottom-right Zoom + Focus Controls */}
        <div
          data-graph-control
          className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-0.5 border border-sky-400/30 bg-slate-950/85 p-1 backdrop-blur-md"
          role="group"
          aria-label="Graph view controls"
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.play('ui_click');
              zoomAtCenter(0.82);
            }}
            className="flex h-9 w-9 items-center justify-center text-sky-300 transition hover:bg-sky-500/20 cursor-pointer"
            title="Zoom Out"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span
            className="min-w-[44px] px-0.5 text-center font-mono-tech text-[10px] tabular-nums tracking-wider text-sky-300/90"
            aria-label={`Zoom level ${zoomPercent} percent`}
          >
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('ui_click');
              zoomAtCenter(1.22);
            }}
            className="flex h-9 w-9 items-center justify-center text-sky-300 transition hover:bg-sky-500/20 cursor-pointer"
            title="Zoom In"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('ui_click');
              resetView();
            }}
            className="flex h-9 w-9 items-center justify-center text-sky-300 transition hover:bg-sky-500/20 cursor-pointer"
            title="Reset View"
            aria-label="Reset view"
          >
            <Frame className="h-3.5 w-3.5" />
          </button>
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isGraphExpanded ? 'Exit graph focus mode' : 'Expand graph focus mode'}
              aria-pressed={isGraphExpanded}
              title={isGraphExpanded ? 'Exit Focus (Esc)' : 'Expand Graph'}
              className={`flex h-9 min-w-9 items-center justify-center gap-1.5 border-l border-sky-400/25 px-2 font-mono-tech text-[9px] tracking-wider uppercase transition cursor-pointer sm:px-2.5 sm:text-[10px] ${
                isGraphExpanded
                  ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'text-sky-200 hover:bg-sky-500/20'
              }`}
            >
              {isGraphExpanded ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
              <span>{isGraphExpanded ? 'EXIT FOCUS' : 'EXPAND'}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};

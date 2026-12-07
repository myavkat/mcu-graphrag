/**
 * In-memory request throttling for the public API.
 *
 * Uses a sliding-window log per key plus concurrency counters. State lives in
 * the current Node process only; a multi-process deployment needs a shared
 * store instead. Every store is bounded (max-key cap + periodic sweep) so a
 * stream of unique IPs cannot exhaust memory.
 */

const MAX_KEYS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;
const HOUR_MS = 60 * 60 * 1000;

export type RateLimitReason =
  | 'ip_minute'
  | 'ip_hour'
  | 'global_minute'
  | 'ip_concurrency'
  | 'global_concurrency'
  | 'api_minute';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Epoch milliseconds at which the limiting window frees a slot. */
  resetAt: number;
  retryAfterSeconds: number;
  reason: RateLimitReason | null;
  /** Idempotent slot release; a no-op when the request was denied. */
  release: () => void;
}

interface WindowDecision {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

class SlidingWindow {
  private hits = new Map<string, number[]>();
  private lastSweep = 0;

  constructor(private readonly windowMs: number) {}

  private sweep(now: number): void {
    if (now - this.lastSweep < SWEEP_INTERVAL_MS) return;
    this.lastSweep = now;
    const cutoff = now - this.windowMs;
    for (const [key, times] of this.hits) {
      const fresh = times.filter((t) => t > cutoff);
      if (fresh.length === 0) this.hits.delete(key);
      else this.hits.set(key, fresh);
    }
  }

  private enforceKeyCap(): void {
    while (this.hits.size > MAX_KEYS) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
  }

  consume(key: string, limit: number, now: number): WindowDecision {
    this.sweep(now);
    const cutoff = now - this.windowMs;
    const existing = this.hits.get(key);
    const times = existing ? existing.filter((t) => t > cutoff) : [];

    if (times.length >= limit) {
      const oldest = times[0] ?? now;
      return { allowed: false, remaining: 0, resetAt: oldest + this.windowMs };
    }

    times.push(now);
    // Re-insert so the map keeps least-recently-used keys first for eviction.
    if (existing) this.hits.delete(key);
    this.hits.set(key, times);
    this.enforceKeyCap();

    return {
      allowed: true,
      remaining: Math.max(0, limit - times.length),
      resetAt: times[0] + this.windowMs,
    };
  }

  rollback(key: string): void {
    const times = this.hits.get(key);
    if (!times || times.length === 0) return;
    times.pop();
    if (times.length === 0) this.hits.delete(key);
  }

  clear(): void {
    this.hits.clear();
    this.lastSweep = 0;
  }
}

const minuteWindow = new SlidingWindow(60_000);
const hourWindow = new SlidingWindow(HOUR_MS);
const apiMinuteWindow = new SlidingWindow(60_000);

const ipConcurrency = new Map<string, number>();
let globalConcurrency = 0;

function envInt(key: string, fallback: number): number {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.floor(parsed);
}

export interface ChatLimits {
  perMinute: number;
  perHour: number;
  concurrentPerIp: number;
  globalPerMinute: number;
  globalConcurrent: number;
}

export function getChatLimits(): ChatLimits {
  return {
    perMinute: envInt('CHAT_RATE_LIMIT_PER_MIN', 5),
    perHour: envInt('CHAT_RATE_LIMIT_PER_HOUR', 30),
    concurrentPerIp: envInt('CHAT_MAX_CONCURRENT_PER_IP', 2),
    globalPerMinute: envInt('CHAT_GLOBAL_RATE_LIMIT_PER_MIN', 30),
    globalConcurrent: envInt('CHAT_GLOBAL_MAX_CONCURRENT', 10),
  };
}

export function isTrustProxyEnabled(): boolean {
  const value = (process.env.TRUST_PROXY || '').trim().toLowerCase();
  return value === 'true' || value === '1';
}

function normalizeAddress(value: string | null | undefined): string | null {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed.length > 64) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Resolve the client IP. Forwarding headers are trusted only when
 * TRUST_PROXY is enabled; otherwise the adapter-provided address is used so
 * a client cannot spoof its identity.
 */
export function getClientIp(request: Request, clientAddress?: string): string {
  const fallback = normalizeAddress(clientAddress) || 'unknown';
  if (!isTrustProxyEnabled()) return fallback;

  const realIp = normalizeAddress(request.headers.get('x-real-ip'));
  if (realIp) return realIp;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded.split(',').map((part) => part.trim()).filter(Boolean);
    const last = normalizeAddress(parts[parts.length - 1]);
    if (last) return last;
  }

  return fallback;
}

function deny(
  reason: RateLimitReason,
  limit: number,
  resetAt: number,
  now: number
): RateLimitResult {
  return {
    allowed: false,
    limit,
    remaining: 0,
    resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    reason,
    release: () => {},
  };
}

/**
 * Apply per-IP minute/hour limits, the global minute limit, and both
 * concurrency caps. On success the caller must invoke release() exactly once
 * when the request finishes (release is safe to call more than once).
 */
export function checkChatRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const limits = getChatLimits();

  const global = minuteWindow.consume('global', limits.globalPerMinute, now);
  if (!global.allowed) {
    return deny('global_minute', limits.globalPerMinute, global.resetAt, now);
  }

  const ipKey = `ip:${ip}`;

  const minute = minuteWindow.consume(ipKey, limits.perMinute, now);
  if (!minute.allowed) {
    minuteWindow.rollback('global');
    return deny('ip_minute', limits.perMinute, minute.resetAt, now);
  }

  const hour = hourWindow.consume(ipKey, limits.perHour, now);
  if (!hour.allowed) {
    minuteWindow.rollback('global');
    minuteWindow.rollback(ipKey);
    return deny('ip_hour', limits.perHour, hour.resetAt, now);
  }

  const activeForIp = ipConcurrency.get(ip) ?? 0;
  if (activeForIp >= limits.concurrentPerIp) {
    minuteWindow.rollback('global');
    minuteWindow.rollback(ipKey);
    hourWindow.rollback(ipKey);
    return deny('ip_concurrency', limits.concurrentPerIp, now + 2_000, now);
  }

  if (globalConcurrency >= limits.globalConcurrent) {
    minuteWindow.rollback('global');
    minuteWindow.rollback(ipKey);
    hourWindow.rollback(ipKey);
    return deny('global_concurrency', limits.globalConcurrent, now + 2_000, now);
  }

  ipConcurrency.set(ip, activeForIp + 1);
  globalConcurrency += 1;

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const current = ipConcurrency.get(ip) ?? 0;
    if (current <= 1) ipConcurrency.delete(ip);
    else ipConcurrency.set(ip, current - 1);
    globalConcurrency = Math.max(0, globalConcurrency - 1);
  };

  return {
    allowed: true,
    limit: limits.perMinute,
    remaining: minute.remaining,
    resetAt: minute.resetAt,
    retryAfterSeconds: 0,
    reason: null,
    release,
  };
}

/**
 * Lightweight limiter for read-only API routes (/api/graph, /api/dossier/*).
 */
export function checkApiRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const limit = 60;
  const decision = apiMinuteWindow.consume(`ip:${ip}`, limit, now);
  if (!decision.allowed) {
    return deny('api_minute', limit, decision.resetAt, now);
  }
  return {
    allowed: true,
    limit,
    remaining: decision.remaining,
    resetAt: decision.resetAt,
    retryAfterSeconds: 0,
    reason: null,
    release: () => {},
  };
}

/** Clears all limiter state. Intended for deterministic tests. */
export function __resetRateLimitState(): void {
  minuteWindow.clear();
  hourWindow.clear();
  apiMinuteWindow.clear();
  ipConcurrency.clear();
  globalConcurrency = 0;
}

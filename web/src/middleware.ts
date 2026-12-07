import { defineMiddleware } from 'astro:middleware';
import { isTrustProxyEnabled } from './lib/rateLimit';

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
};

function normalizeOrigin(value: string): string {
  return value.trim().replace(/\/+$/, '').toLowerCase();
}

function getAllowedOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function firstHeaderValue(value: string | null): string {
  return (value || '').split(',')[0]?.trim() || '';
}

/**
 * Astro normalizes the request URL to `localhost` unless trusted domains are
 * configured, so the browser-facing origin is rebuilt from the Host header.
 */
function getRequestOrigin(request: Request, url: URL): string {
  const forwardedHost = isTrustProxyEnabled()
    ? firstHeaderValue(request.headers.get('x-forwarded-host'))
    : '';
  const host = forwardedHost || firstHeaderValue(request.headers.get('host'));
  if (!host || host.length > 255 || /[\s/\\]/.test(host)) return url.origin;
  const protocol = isHttpsRequest(request, url) ? 'https:' : url.protocol;
  try {
    return new URL(`${protocol}//${host}`).origin;
  } catch {
    return url.origin;
  }
}

function isAllowedOrigin(origin: string, request: Request, url: URL): boolean {
  const candidate = normalizeOrigin(origin);
  if (!candidate) return false;
  if (candidate === normalizeOrigin(getRequestOrigin(request, url))) return true;
  return getAllowedOrigins().some((allowed) => normalizeOrigin(allowed) === candidate);
}

function hasJsonContentType(request: Request): boolean {
  const contentType = request.headers.get('content-type') || '';
  const mediaType = contentType.split(';')[0]?.trim().toLowerCase() || '';
  return mediaType === 'application/json';
}

function isHttpsRequest(request: Request, url: URL): boolean {
  if (url.protocol === 'https:') return true;
  if (!isTrustProxyEnabled()) return false;
  const forwardedProto = request.headers.get('x-forwarded-proto');
  return (forwardedProto || '').split(',')[0]?.trim().toLowerCase() === 'https';
}

function applySecurityHeaders(request: Request, url: URL, response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    headers.set(name, value);
  }
  if (isHttpsRequest(request, url)) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonError(
  request: Request,
  url: URL,
  status: number,
  error: string,
  code: string
): Response {
  const response = new Response(JSON.stringify({ error, code }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
  return applySecurityHeaders(request, url, response);
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context;

  if (request.method === 'POST' && url.pathname === '/api/chat') {
    if (!hasJsonContentType(request)) {
      return jsonError(
        request,
        url,
        415,
        'Content-Type must be application/json.',
        'UNSUPPORTED_MEDIA_TYPE'
      );
    }

    const origin = request.headers.get('origin');
    if (origin && !isAllowedOrigin(origin, request, url)) {
      return jsonError(
        request,
        url,
        403,
        'Request origin is not allowed.',
        'ORIGIN_FORBIDDEN'
      );
    }
  }

  const response = await next();
  return applySecurityHeaders(request, url, response);
});

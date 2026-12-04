import crypto from 'node:crypto';

export const DEFAULT_CANONICAL_ORIGIN = 'https://akb-auto.vercel.app';

export const API_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

function normalizeHost(raw) {
  return String(raw || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
}

export function isAllowedHost(host) {
  if (!host) return false;
  const configuredOrigin = process.env.APP_ORIGIN;
  if (configuredOrigin) {
    try {
      if (new URL(configuredOrigin).host.toLowerCase() === host) return true;
    } catch {
      // ignore invalid env override
    }
  }
  const vercelUrl = normalizeHost(process.env.VERCEL_URL);
  const branchUrl = normalizeHost(process.env.VERCEL_BRANCH_URL);
  if (host === 'akb-auto.vercel.app') return true;
  if (vercelUrl && host === vercelUrl) return true;
  if (branchUrl && host === branchUrl) return true;
  if (/^akb-auto-[a-z0-9-]{1,48}\.vercel\.app$/.test(host)) return true;

  const isProdRuntime = Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';
  if (!isProdRuntime && /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(host)) {
    return true;
  }
  return false;
}

export function resolveRequestOrigin(req) {
  const candidateHost = normalizeHost(req?.headers?.['x-forwarded-host'] || req?.headers?.host);
  if (isAllowedHost(candidateHost)) {
    const isLocal = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(candidateHost);
    const protoHeader = normalizeHost(req?.headers?.['x-forwarded-proto']);
    const proto = isLocal && protoHeader === 'http' ? 'http' : 'https';
    return `${proto}://${candidateHost}`;
  }
  if (process.env.APP_ORIGIN) {
    try {
      return new URL(process.env.APP_ORIGIN).origin;
    } catch {
      // fall through
    }
  }
  return DEFAULT_CANONICAL_ORIGIN;
}

export function buildSafeRequest(req, init = {}) {
  const origin = resolveRequestOrigin(req);
  const rawPath = typeof req?.url === 'string' && req.url.startsWith('/') ? req.url : '/';
  return new Request(`${origin}${rawPath}`, {
    method: req.method,
    headers: req.headers,
    ...init,
  });
}

export function isCrossSiteRequest(request) {
  const secFetchSite = String(request.headers.get('sec-fetch-site') || '').toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return true;
  }
  const originHeader = request.headers.get('origin');
  if (originHeader) {
    try {
      if (originHeader !== new URL(request.url).origin) {
        return true;
      }
    } catch {
      return true;
    }
  }
  return false;
}

export class PayloadTooLargeError extends Error {
  constructor() {
    super('Payload too large');
    this.status = 413;
  }
}

export async function readLimitedBody(req, maxBytes = 65536) {
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      throw new PayloadTooLargeError();
    }
    return req.body;
  }
  if (req.body && typeof req.body === 'object') {
    const serialized = JSON.stringify(req.body);
    if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
      throw new PayloadTooLargeError();
    }
    return serialized;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
    total += buf.length;
    if (total > maxBytes) {
      throw new PayloadTooLargeError();
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function extractClientIp(req) {
  const vercelIp = String(req?.headers?.['x-vercel-forwarded-for'] || '').split(',')[0].trim();
  if (vercelIp) return vercelIp;
  if (!process.env.VERCEL) {
    const forwarded = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return String(req?.socket?.remoteAddress || 'unknown').trim() || 'unknown';
}

export function timingSafeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

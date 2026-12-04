import crypto from 'node:crypto';
import { API_SECURITY_HEADERS, isCrossSiteRequest, timingSafeEqualStrings } from './security.mjs';

const SESSION_COOKIE = 'akb_session';
const STATE_COOKIE = 'akb_oauth_state';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

function parseCookies(header) {
  const result = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function resolveSigningKey({ sessionSecret = '', clientSecret = '' } = {}) {
  if (sessionSecret) return sessionSecret;
  if (clientSecret) {
    return crypto.createHmac('sha256', clientSecret).update('akb-session-key-v1').digest('hex');
  }
  return '';
}

export function signSession(payload, secret) {
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readVerifiedSession(request, { clientSecret = '', sessionSecret = '' } = {}) {
  const signingSecret = resolveSigningKey({ sessionSecret, clientSecret });
  const cookies = parseCookies(request.headers.get('cookie') || '');
  return verifySession(cookies[SESSION_COOKIE], signingSecret);
}

export class SessionStoreUnavailableError extends Error {
  constructor() { super('Session verification temporarily unavailable'); this.status = 503; }
}

export async function isTokenRevoked(jti, { kvUrl = '', kvToken = '', fetchImpl = fetch } = {}) {
  const cleanUrl = String(kvUrl || '').trim().replace(/\/+$/, '');
  if (!cleanUrl || !kvToken || !/^[a-f0-9]{16,64}$/i.test(jti || '')) throw new SessionStoreUnavailableError();
  try {
    const res = await fetchImpl(`${cleanUrl}/get/${encodeURIComponent(`akb:revoked:${jti}`)}`, {
      headers: { Authorization: `Bearer ${kvToken}` }, signal: AbortSignal.timeout(4000),
    });
    const payload = res.ok ? await res.json() : null;
    if (!payload || payload.error || !('result' in payload) || ![null, '1'].includes(payload.result)) throw new Error('Invalid revocation response');
    return payload.result === '1';
  } catch { throw new SessionStoreUnavailableError(); }
}

export async function revokeToken(jti, expMs, { kvUrl = '', kvToken = '', fetchImpl = fetch } = {}) {
  const cleanUrl = String(kvUrl || '').trim().replace(/\/+$/, '');
  if (!cleanUrl || !kvToken || !/^[a-f0-9]{16,64}$/i.test(jti || '')) throw new SessionStoreUnavailableError();
  const ttl = Math.max(60, Math.min(SESSION_TTL_SECONDS, Math.ceil((expMs - Date.now()) / 1000) || SESSION_TTL_SECONDS));
  try {
    const res = await fetchImpl(cleanUrl, {
      method: 'POST', headers: { Authorization: `Bearer ${kvToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['SET', `akb:revoked:${jti}`, '1', 'EX', String(ttl)]), signal: AbortSignal.timeout(4000),
    });
    const payload = res.ok ? await res.json() : null;
    if (payload?.error || payload?.result !== 'OK') throw new Error('Revocation was not stored');
  } catch { throw new SessionStoreUnavailableError(); }
}

export async function readVerifiedSessionAsync(request, options = {}) {
  const session = readVerifiedSession(request, options);
  if (!session || !/^[a-f0-9]{16,64}$/i.test(session.jti || '')) return null;
  if (await isTokenRevoked(session.jti, options)) return null;
  return session;
}

function verifySession(token, secret) {
  if (!token || !secret) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (!timingSafeEqualStrings(sig, expected)) {
    return null;
  }
  try {
    const data = JSON.parse(base64UrlDecode(body));
    if (!data || typeof data.exp !== 'number' || data.exp < Date.now() || typeof data.sub !== 'string' || !data.sub.trim()) {
      return null;
    }
    const picture =
      typeof data.picture === 'string' && data.picture.startsWith('https://') ? data.picture : '';
    return {
      sub: data.sub.trim(),
      name: String(data.name || ''),
      email: String(data.email || ''),
      picture,
      jti: typeof data.jti === 'string' ? data.jti : '',
      exp: data.exp,
    };
  } catch {
    return null;
  }
}

function buildCookie(name, value, { maxAge, secure }) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...API_SECURITY_HEADERS,
      ...headers,
    },
  });
}

function redirectResponse(location, cookies = []) {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
    ...API_SECURITY_HEADERS,
  });
  for (const cookie of cookies) {
    headers.append('Set-Cookie', cookie);
  }
  return new Response(null, { status: 302, headers });
}

export function createGoogleAuthService({
  clientId = '',
  clientSecret = '',
  sessionSecret = '',
  kvUrl = '',
  kvToken = '',
  fetchImpl = fetch,
} = {}) {
  const signingSecret = resolveSigningKey({ sessionSecret, clientSecret });
  const configured = Boolean(clientId && clientSecret);

  return async function handleAuthRequest(request) {
    const url = new URL(request.url);
    const origin = url.origin;
    const isSecure = url.protocol === 'https:';
    const action = url.searchParams.get('action') || (url.searchParams.has('code') ? 'callback' : 'session');
    const cookies = parseCookies(request.headers.get('cookie') || '');

    if (action === 'session') {
      let user;
      try { user = await readVerifiedSessionAsync(request, {
        clientSecret,
        sessionSecret,
        kvUrl,
        kvToken,
        fetchImpl,
      });
      } catch { return jsonResponse({ error: 'Не удалось проверить сессию. Повторите попытку.' }, 503); }
      return jsonResponse({
        authenticated: Boolean(user),
        configured,
        user: user ? { sub: user.sub, name: user.name, email: user.email, picture: user.picture } : null,
      });
    }

    if (action === 'logout') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'POST' });
      }
      if (isCrossSiteRequest(request)) {
        return jsonResponse({ error: 'Cross-site request forbidden' }, 403);
      }
      const current = verifySession(cookies[SESSION_COOKIE], signingSecret);
      if (current?.jti) {
        try { await revokeToken(current.jti, current.exp, { kvUrl, kvToken, fetchImpl }); }
        catch { return jsonResponse({ error: 'Не удалось завершить сессию. Повторите выход.' }, 503); }
      }
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': buildCookie(SESSION_COOKIE, '', { maxAge: 0, secure: isSecure }) },
      );
    }

    if (action === 'login') {
      if (!configured) {
        return redirectResponse(`${origin}/?auth_error=not_configured#/account`);
      }
      const state = crypto.randomBytes(16).toString('hex');
      const redirectUri = `${origin}/api/auth/google?action=callback`;
      const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      googleUrl.searchParams.set('client_id', clientId);
      googleUrl.searchParams.set('redirect_uri', redirectUri);
      googleUrl.searchParams.set('response_type', 'code');
      googleUrl.searchParams.set('scope', 'openid email profile');
      googleUrl.searchParams.set('state', state);
      googleUrl.searchParams.set('prompt', 'select_account');

      return redirectResponse(googleUrl.toString(), [
        buildCookie(STATE_COOKIE, state, { maxAge: 600, secure: isSecure }),
      ]);
    }

    if (action === 'callback') {
      const clearStateCookie = buildCookie(STATE_COOKIE, '', { maxAge: 0, secure: isSecure });
      const oauthError = url.searchParams.get('error');
      if (oauthError) {
        return redirectResponse(
          `${origin}/?auth_error=${encodeURIComponent(oauthError)}#/account`,
          [clearStateCookie],
        );
      }

      if (!configured) {
        return redirectResponse(`${origin}/?auth_error=not_configured#/account`, [clearStateCookie]);
      }

      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const expectedState = cookies[STATE_COOKIE];

      if (!code || !timingSafeEqualStrings(state || '', expectedState || '')) {
        return redirectResponse(`${origin}/?auth_error=invalid_state#/account`, [clearStateCookie]);
      }

      try {
        const redirectUri = `${origin}/api/auth/google?action=callback`;
        const tokenRes = await fetchImpl('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }).toString(),
          signal: AbortSignal.timeout(10000),
        });

        if (!tokenRes.ok) {
          return redirectResponse(`${origin}/?auth_error=token_exchange_failed#/account`, [clearStateCookie]);
        }

        const tokenData = await tokenRes.json();
        if (!tokenData?.access_token) {
          return redirectResponse(`${origin}/?auth_error=token_missing#/account`, [clearStateCookie]);
        }

        const userRes = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
          signal: AbortSignal.timeout(10000),
        });

        if (!userRes.ok) {
          return redirectResponse(`${origin}/?auth_error=userinfo_failed#/account`, [clearStateCookie]);
        }

        const profile = await userRes.json();
        if (!profile || typeof profile.sub !== 'string' || !profile.sub.trim() || profile.email_verified === false) {
          return redirectResponse(`${origin}/?auth_error=userinfo_failed#/account`, [clearStateCookie]);
        }

        const sessionToken = signSession(
          {
            sub: profile.sub.trim(),
            name: String(profile.name || profile.email || 'Пользователь').slice(0, 120),
            email: String(profile.email || '').slice(0, 200),
            picture: typeof profile.picture === 'string' && profile.picture.startsWith('https://') ? profile.picture.slice(0, 400) : '',
            jti: crypto.randomBytes(12).toString('hex'),
            iat: Date.now(),
            exp: Date.now() + SESSION_TTL_SECONDS * 1000,
          },
          signingSecret,
        );

        return redirectResponse(`${origin}/#/account`, [
          clearStateCookie,
          buildCookie(SESSION_COOKIE, sessionToken, {
            maxAge: SESSION_TTL_SECONDS,
            secure: isSecure,
          }),
        ]);
      } catch {
        return redirectResponse(`${origin}/?auth_error=network_error#/account`, [clearStateCookie]);
      }
    }

    return jsonResponse({ error: 'Unknown auth action' }, 400);
  };
}

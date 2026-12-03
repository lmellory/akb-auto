import crypto from 'node:crypto';

const SESSION_COOKIE = 'akb_session';
const STATE_COOKIE = 'akb_oauth_state';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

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

export function signSession(payload, secret) {
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function readVerifiedSession(request, { clientSecret = '', sessionSecret = '' } = {}) {
  const signingSecret = sessionSecret || clientSecret;
  const cookies = parseCookies(request.headers.get('cookie') || '');
  return verifySession(cookies[SESSION_COOKIE], signingSecret);
}

function verifySession(token, secret) {
  if (!token || !secret) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(base64UrlDecode(body));
    if (!data || typeof data.exp !== 'number' || data.exp < Date.now()) {
      return null;
    }
    return {
      sub: String(data.sub || ''),
      name: String(data.name || ''),
      email: String(data.email || ''),
      picture: typeof data.picture === 'string' ? data.picture : '',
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
      ...headers,
    },
  });
}

function redirectResponse(location, cookies = []) {
  const headers = new Headers({
    Location: location,
    'Cache-Control': 'no-store',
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
  fetchImpl = fetch,
} = {}) {
  const signingSecret = sessionSecret || clientSecret;
  const configured = Boolean(clientId && clientSecret);

  return async function handleAuthRequest(request) {
    const url = new URL(request.url);
    const origin = url.origin;
    const isSecure = url.protocol === 'https:';
    const action = url.searchParams.get('action') || (url.searchParams.has('code') ? 'callback' : 'session');
    const cookies = parseCookies(request.headers.get('cookie') || '');

    if (action === 'session') {
      const user = verifySession(cookies[SESSION_COOKIE], signingSecret);
      return jsonResponse({
        authenticated: Boolean(user),
        configured,
        user,
      });
    }

    if (action === 'logout') {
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

      if (!code || !state || !expectedState || state !== expectedState) {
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
        });

        if (!userRes.ok) {
          return redirectResponse(`${origin}/?auth_error=userinfo_failed#/account`, [clearStateCookie]);
        }

        const profile = await userRes.json();
        const sessionToken = signSession(
          {
            sub: profile.sub,
            name: profile.name || profile.email || 'Пользователь',
            email: profile.email || '',
            picture: profile.picture || '',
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

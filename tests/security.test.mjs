import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createGoogleAuthService } from '../server/auth.mjs';
import { createProfileService } from '../server/profile.mjs';
import { createTecdocService } from '../server/tecdoc.mjs';
import {
  buildSafeRequest,
  isCrossSiteRequest,
  PayloadTooLargeError,
  readLimitedBody,
  resolveRequestOrigin,
} from '../server/security.mjs';

test('ignores spoofed X-Forwarded-Host and insecure X-Forwarded-Proto headers', () => {
  const origin = resolveRequestOrigin({
    headers: {
      host: 'evil.example',
      'x-forwarded-host': 'phishing.attacker.test',
      'x-forwarded-proto': 'http',
    },
  });
  assert.equal(origin, 'https://akb-auto.vercel.app');

  const safeReq = buildSafeRequest({
    method: 'GET',
    url: '/api/auth/google?action=login',
    headers: {
      'x-forwarded-host': 'evil.example',
      'x-forwarded-proto': 'http',
    },
  });
  assert.equal(new URL(safeReq.url).origin, 'https://akb-auto.vercel.app');
});

test('blocks cross-site, same-site, and mismatched Origin headers', () => {
  assert.equal(
    isCrossSiteRequest(
      new Request('https://akb-auto.vercel.app/api/profile', {
        headers: { origin: 'https://evil.example' },
      }),
    ),
    true,
  );
  assert.equal(
    isCrossSiteRequest(
      new Request('https://akb-auto.vercel.app/api/profile', {
        headers: { 'sec-fetch-site': 'same-site' },
      }),
    ),
    true,
  );
  assert.equal(
    isCrossSiteRequest(
      new Request('https://akb-auto.vercel.app/api/profile', {
        headers: { origin: 'https://akb-auto.vercel.app', 'sec-fetch-site': 'same-origin' },
      }),
    ),
    false,
  );
});

test('logout requires POST same-origin and revokes jti across session and profile APIs', async () => {
  const kvStore = new Map();
  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.origin === 'https://oauth2.googleapis.com') {
      return Response.json({ access_token: 'tok-123' });
    }
    if (parsed.origin === 'https://openidconnect.googleapis.com') {
      return Response.json({
        sub: 'user-99',
        name: 'Sasha',
        email: 'sasha@example.com',
        email_verified: true,
        picture: 'https://lh3.googleusercontent.com/avatar.png',
      });
    }
    if (parsed.pathname === '/' && init.method === 'POST') {
      const cmd = JSON.parse(init.body || '[]');
      if (cmd[0] === 'SET' && typeof cmd[1] === 'string') {
        kvStore.set(cmd[1], String(cmd[2] ?? '1'));
        return Response.json({ result: 'OK' });
      }
    }
    if (parsed.pathname.startsWith('/set/')) {
      const key = decodeURIComponent(parsed.pathname.slice(5).split('/')[0]);
      kvStore.set(key, init.body || '1');
      return Response.json({ result: 'OK' });
    }
    if (parsed.pathname.startsWith('/get/')) {
      const key = decodeURIComponent(parsed.pathname.slice(5));
      return Response.json({ result: kvStore.get(key) ?? null });
    }
    return new Response('Not found', { status: 404 });
  };

  const auth = createGoogleAuthService({
    clientId: 'cid',
    clientSecret: 'csec',
    sessionSecret: 'ssec',
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'rtok',
    fetchImpl: fetchMock,
  });
  const profile = createProfileService({
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'rtok',
    sessionSecret: 'ssec',
    fetchImpl: fetchMock,
  });

  // 1. Login & callback issue signed session cookie
  const loginRes = await auth(new Request('https://akb-auto.vercel.app/api/auth/google?action=login'));
  const stateCookie = loginRes.headers.get('set-cookie').split(';')[0];
  const state = stateCookie.split('=')[1];

  const cbRes = await auth(
    new Request(`https://akb-auto.vercel.app/api/auth/google?action=callback&code=abc&state=${state}`, {
      headers: { cookie: stateCookie },
    }),
  );
  assert.equal(cbRes.status, 302);
  const cookies = cbRes.headers.getSetCookie();
  const sessionCookie = cookies.find((c) => c.startsWith('akb_session=')).split(';')[0];
  assert.ok(sessionCookie);

  // 2. GET logout is rejected (Logout CSRF blocked)
  const getLogout = await auth(
    new Request('https://akb-auto.vercel.app/api/auth/google?action=logout', {
      method: 'GET',
      headers: { cookie: sessionCookie },
    }),
  );
  assert.equal(getLogout.status, 405);

  // 3. Cross-site POST logout is rejected
  const crossLogout = await auth(
    new Request('https://akb-auto.vercel.app/api/auth/google?action=logout', {
      method: 'POST',
      headers: { cookie: sessionCookie, 'sec-fetch-site': 'cross-site' },
    }),
  );
  assert.equal(crossLogout.status, 403);

  // 4. Valid POST logout revokes jti server-side
  const okLogout = await auth(
    new Request('https://akb-auto.vercel.app/api/auth/google?action=logout', {
      method: 'POST',
      headers: { cookie: sessionCookie, 'sec-fetch-site': 'same-origin' },
    }),
  );
  assert.equal(okLogout.status, 200);

  // 5. Reusing stolen session cookie fails after logout
  const sessionCheck = await auth(
    new Request('https://akb-auto.vercel.app/api/auth/google?action=session', {
      headers: { cookie: sessionCookie },
    }),
  );
  const sessionData = await sessionCheck.json();
  assert.equal(sessionData.authenticated, false);

  const profileRes = await profile(
    new Request('https://akb-auto.vercel.app/api/profile', {
      headers: { cookie: sessionCookie },
    }),
  );
  assert.equal(profileRes.status, 401);
});

test('readLimitedBody aborts streams exceeding maxBytes', async () => {
  const bigStream = Readable.from([Buffer.alloc(40000, 'a'), Buffer.alloc(30000, 'b')]);
  await assert.rejects(readLimitedBody(bigStream, 65536), (err) => err instanceof PayloadTooLargeError);
});

test('profile sanitizer strips arbitrary image URLs and invalid modelPath', async () => {
  const store = new Map();
  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.pathname === '/' && init.method === 'POST') {
      const cmd = JSON.parse(init.body || '[]');
      if (cmd[0] === 'EVAL') {
        const key = cmd[3];
        if (store.has(key) && cmd[4] === '') return Response.json({ result: ['CONFLICT', store.get(key)] });
        store.set(key, cmd[5]);
        return Response.json({ result: ['OK', '1'] });
      }
    }
    if (parsed.pathname.startsWith('/get/')) {
      return Response.json({ result: store.get(decodeURIComponent(parsed.pathname.slice(5))) ?? null });
    }
    return new Response('Not found', { status: 404 });
  };
  const { signSession } = await import('../server/auth.mjs');
  const token = signSession({ jti: '1234567890abcdef12345678', sub: 'u1', name: 'Alex', email: 'a@b.c', exp: Date.now() + 60000 }, 's1');
  const cookie = `akb_session=${encodeURIComponent(token)}`;
  const svc = createProfileService({ kvUrl: 'https://r.upstash.io', kvToken: 't', sessionSecret: 's1', fetchImpl: fetchMock });

  const putRes = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({
        garage: [
          { brand: 'AUDI', modelPath: 'javascript:alert(1)' },
          { brand: 'BMW', modelPath: '/tecdoc/model/1/0/BMW-3/' },
        ],
        cart: [
          {
            id: 'tecdoc:1',
            quantity: 1,
            custom: { id: 'tecdoc:1', brand: 'B', article: 'A', name: 'Filter', imageSrc: 'https://evil.test/tracker.png' },
          },
          {
            id: 'tecdoc:2',
            quantity: 1,
            custom: { id: 'tecdoc:2', brand: 'B', article: 'A2', name: 'Pad', imageSrc: 'https://cdn.tecdoc.site/parts/pad.webp' },
          },
        ],
        orders: [
          {
            id: 'ord-1',
            items: [{ id: 'tecdoc:1', name: 'Filter', quantity: 1, imageSrc: 'https://evil.test/x.jpg' }],
          },
        ],
      }),
    }),
  );
  assert.equal(putRes.status, 200);
  const getRes = await svc(new Request('https://akb-auto.vercel.app/api/profile', { headers: { cookie } }));
  const data = await getRes.json();
  assert.equal(data.garage.length, 1);
  assert.equal(data.garage[0].brand, 'BMW');
  assert.equal(data.cart[0].custom.imageSrc, null);
  assert.equal(data.cart[1].custom.imageSrc, 'https://cdn.tecdoc.site/parts/pad.webp');
  assert.equal(data.orders[0].items[0].imageSrc, null);
});

test('tecdoc applies Redis distributed rate limiting across cold containers', async () => {
  let redisCalls = 0;
  let upstreamCalls = 0;
  const fetchMock = async (url) => {
    const u = new URL(url);
    if (u.origin === 'https://redis.upstash.io' && u.pathname === '/pipeline') {
      redisCalls++;
      return Response.json([
        { result: redisCalls === 1 ? 45 : 46 },
        { result: 1 },
        { result: 10 },
        { result: 1 },
      ]);
    }
    upstreamCalls++;
    return Response.json({ success: true, data: { list: [] } });
  };

  const svcA = createTecdocService({reserveBudget:async()=>({status:'allowed'}), apiKey: 'k', kvUrl: 'https://redis.upstash.io', kvToken: 't', fetchImpl: fetchMock });
  const r1 = await svcA(new Request('https://akb-auto.vercel.app/api/tecdoc?op=makes'), { ip: '1.2.3.4' });
  assert.equal(r1.status, 200);

  // Separate container instance hitting shared Redis limit for same IP
  const svcB = createTecdocService({reserveBudget:async()=>({status:'allowed'}), apiKey: 'k', kvUrl: 'https://redis.upstash.io', kvToken: 't', fetchImpl: fetchMock });
  const r2 = await svcB(new Request('https://akb-auto.vercel.app/api/tecdoc?op=makes'), { ip: '1.2.3.4' });
  assert.equal(r2.status, 429);
  assert.equal(upstreamCalls, 1);
});

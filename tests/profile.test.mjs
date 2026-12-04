import test from 'node:test';
import assert from 'node:assert/strict';
import { signSession } from '../server/auth.mjs';
import { createProfileService } from '../server/profile.mjs';

function createRedisMock(store = new Map()) {
  return async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.pathname === '/' && init.method === 'POST') {
      const cmd = JSON.parse(init.body || '[]');
      if (cmd[0] === 'EVAL') {
        const key = cmd[3];
        const exp = cmd[4];
        const nextPayload = cmd[5];
        const cur = store.get(key) ?? null;
        let curVer = 0;
        if (cur) {
          let decoded;
          try {
            decoded = JSON.parse(cur);
          } catch {
            return Response.json({ result: ['CORRUPT', ''] });
          }
          if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
            return Response.json({ result: ['CORRUPT', ''] });
          }
          curVer =
            typeof decoded.version === 'number' && Number.isInteger(decoded.version) && decoded.version >= 0
              ? decoded.version
              : 1;
        }
        if (exp === '') {
          if (curVer !== 0) {
            return Response.json({ result: ['CONFLICT', cur || ''] });
          }
        } else if (Number(exp) !== curVer) {
          return Response.json({ result: ['CONFLICT', cur || ''] });
        }
        store.set(key, nextPayload);
        return Response.json({ result: ['OK', String(curVer + 1)] });
      }
      if (cmd[0] === 'SET') {
        store.set(cmd[1], String(cmd[2] ?? '1'));
        return Response.json({ result: 'OK' });
      }
    }
    if (parsed.pathname.startsWith('/get/')) {
      const key = decodeURIComponent(parsed.pathname.slice(5));
      return Response.json({ result: store.get(key) ?? null });
    }
    return new Response('Not found', { status: 404 });
  };
}

test('returns unavailable when Upstash/KV is not configured', async () => {
  const svc = createProfileService({});
  const res = await svc(new Request('https://akb-auto.vercel.app/api/profile'));
  assert.equal(res.status, 503);
  const data = await res.json();
  assert.equal(data.enabled, false);
});

test('rejects unauthenticated GET and PUT when storage is enabled', async () => {
  const svc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
  });
  const resGet = await svc(new Request('https://akb-auto.vercel.app/api/profile'));
  assert.equal(resGet.status, 401);
  const resPut = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', { method: 'PUT', body: '{}' }),
  );
  assert.equal(resPut.status, 401);
});

test('GET returns 502 on Redis failure or corrupt payload instead of blank profile', async () => {
  const token = signSession(
    { jti: '1234567890abcdef12345678', sub: 'google-42', name: 'Alex', email: 'alex@example.com', exp: Date.now() + 60000 },
    'secret123',
  );
  const cookie = `akb_session=${encodeURIComponent(token)}`;

  // 1. Upstream HTTP 500 from Redis
  const failSvc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
    fetchImpl: async url => String(url).includes('akb%3Arevoked') ? Response.json({result:null}) : new Response('Redis down', { status: 500 }),
  });
  const res500 = await failSvc(
    new Request('https://akb-auto.vercel.app/api/profile', { headers: { cookie } }),
  );
  assert.equal(res500.status, 502);

  // 2. Malformed wrapper without `result` key
  const badShapeSvc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
    fetchImpl: async url => String(url).includes('akb%3Arevoked') ? Response.json({result:null}) : Response.json({ error: 'rate limited' }),
  });
  const resBadShape = await badShapeSvc(
    new Request('https://akb-auto.vercel.app/api/profile', { headers: { cookie } }),
  );
  assert.equal(resBadShape.status, 502);

  // 3. Corrupt JSON stored inside Redis value
  const corruptSvc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
    fetchImpl: async url => String(url).includes('akb%3Arevoked') ? Response.json({result:null}) : Response.json({ result: '{not-valid-json' }),
  });
  const resCorrupt = await corruptSvc(
    new Request('https://akb-auto.vercel.app/api/profile', { headers: { cookie } }),
  );
  assert.equal(resCorrupt.status, 502);

  // 4. Legitimate new user (`result: null`) returns 200 with version 0
  const emptySvc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
    fetchImpl: async () => Response.json({ result: null }),
  });
  const resEmpty = await emptySvc(
    new Request('https://akb-auto.vercel.app/api/profile', { headers: { cookie } }),
  );
  assert.equal(resEmpty.status, 200);
  const emptyJson = await resEmpty.json();
  assert.equal(emptyJson.version, 0);
  assert.deepEqual(emptyJson.cart, []);
});

test('PUT and GET sync sanitized garage and cart and detect version conflicts', async () => {
  const store = new Map();
  const svc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
    fetchImpl: createRedisMock(store),
  });

  const token = signSession(
    { jti: '1234567890abcdef12345678', sub: 'google-42', name: 'Alex', email: 'alex@example.com', exp: Date.now() + 60000 },
    'secret123',
  );
  const cookie = `akb_session=${encodeURIComponent(token)}`;

  const put1 = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({
        expectedVersion: 0,
        garage: [
          {
            id: 'car1',
            brand: 'AUDI',
            modelName: '80',
            modelPath: '/tecdoc/model/1/0/AUDI-80/',
            year: '1993',
            variantId: '1394',
            variantName: '1.6',
          },
        ],
        cart: [
          { id: 'p1', quantity: 2 },
          {
            id: 'tecdoc:999',
            quantity: 1,
            custom: { id: 'tecdoc:999', article: 'W7030', brand: 'MANN', name: 'Фильтр', tecdocId: '999' },
          },
        ],
        orders: [
          {
            id: 'ord-1',
            createdAt: 1796336000000,
            status: 'received',
            notificationDelivered: true,
            carLabel: 'AUDI 80 (1993)',
            deliveryMethod: 'pickup',
            items: [{ id: 'p1', brand: 'BOSCH', article: '0092S5', name: 'Bosch S5', quantity: 1 }],
          },
        ],
      }),
    }),
  );
  assert.equal(put1.status, 200);
  const put1Data = await put1.json();
  assert.equal(put1Data.version, 1);

  // Device B with stale version 0 (or missing expectedVersion) gets 409 Conflict with serverState
  const stalePut = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({
        expectedVersion: 0,
        garage: [],
        cart: [],
        orders: [],
      }),
    }),
  );
  assert.equal(stalePut.status, 409);
  const conflictData = await stalePut.json();
  assert.equal(conflictData.conflict, true);
  assert.equal(conflictData.serverState.version, 1);
  assert.equal(conflictData.serverState.cart.length, 2);

  // Blind PUT without expectedVersion over existing record also returns 409 Conflict
  const blindPut = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ garage: [], cart: [], orders: [] }),
    }),
  );
  assert.equal(blindPut.status, 409);

  const getRes = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      headers: { cookie },
    }),
  );
  assert.equal(getRes.status, 200);
  const data = await getRes.json();
  assert.equal(data.enabled, true);
  assert.equal(data.authenticated, true);
  assert.equal(data.version, 1);
  assert.equal(data.garage.length, 1);
  assert.equal(data.garage[0].variantId, '1394');
  assert.equal(data.cart.length, 2);
  assert.equal(data.cart[1].custom.article, 'W7030');
  assert.equal(data.orders.length, 1);
  assert.equal(data.orders[0].status, 'received');
  assert.equal(data.orders[0].notificationDelivered, true);
});

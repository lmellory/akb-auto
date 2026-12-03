import test from 'node:test';
import assert from 'node:assert/strict';
import { signSession } from '../server/auth.mjs';
import { createProfileService } from '../server/profile.mjs';

test('returns enabled=false when Upstash/KV is not configured', async () => {
  const svc = createProfileService({});
  const res = await svc(new Request('https://akb-auto.vercel.app/api/profile'));
  assert.equal(res.status, 200);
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

test('PUT and GET sync sanitized garage and cart for verified session', async () => {
  const store = new Map();
  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith('/set/')) {
      const key = decodeURIComponent(parsed.pathname.slice(5));
      store.set(key, init.body);
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (parsed.pathname.startsWith('/get/')) {
      const key = decodeURIComponent(parsed.pathname.slice(5));
      return new Response(JSON.stringify({ result: store.get(key) ?? null }), { status: 200 });
    }
    return new Response('Not found', { status: 404 });
  };

  const svc = createProfileService({
    kvUrl: 'https://example-redis.upstash.io',
    kvToken: 'tok',
    sessionSecret: 'secret123',
    fetchImpl: fetchMock,
  });

  const token = signSession(
    { sub: 'google-42', name: 'Alex', email: 'alex@example.com', exp: Date.now() + 60000 },
    'secret123',
  );
  const cookie = `akb_session=${encodeURIComponent(token)}`;

  const putRes = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      method: 'PUT',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({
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
            carLabel: 'AUDI 80 (1993)',
            deliveryMethod: 'pickup',
            items: [{ id: 'p1', brand: 'BOSCH', article: '0092S5', name: 'Bosch S5', quantity: 1 }],
          },
        ],
      }),
    }),
  );
  assert.equal(putRes.status, 200);

  const getRes = await svc(
    new Request('https://akb-auto.vercel.app/api/profile', {
      headers: { cookie },
    }),
  );
  assert.equal(getRes.status, 200);
  const data = await getRes.json();
  assert.equal(data.enabled, true);
  assert.equal(data.authenticated, true);
  assert.equal(data.garage.length, 1);
  assert.equal(data.garage[0].variantId, '1394');
  assert.equal(data.cart.length, 2);
  assert.equal(data.cart[1].custom.article, 'W7030');
  assert.equal(data.orders.length, 1);
  assert.equal(data.orders[0].carLabel, 'AUDI 80 (1993)');
});

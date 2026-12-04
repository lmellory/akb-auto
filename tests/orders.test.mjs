import { orderCommand } from './helpers/orderRedis.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrdersService } from '../server/orders.mjs';

test('rejects non-POST, cross-site, and unconfigured orders service requests', async () => {
  const unconfigured = createOrdersService({});
  const resGet = await unconfigured(new Request('https://akb-auto.vercel.app/api/orders'));
  assert.equal(resGet.status, 405);

  const resCross = await unconfigured(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
      body: '{}',
    }),
  );
  assert.equal(resCross.status, 403);

  const res503 = await unconfigured(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Alex',
        customerPhone: '+373 777 12345',
        items: [{ id: 'p1', name: 'Bosch S5', quantity: 1 }],
      }),
    }),
  );
  assert.equal(res503.status, 503);
  const body503 = await res503.json();
  assert.equal(body503.code, 'orders_not_configured');
});

test('validates fields, persists in Redis, and sends Telegram and webhook notifications', async () => {
  const pipelineCalls = [];
  const telegramCalls = [];
  const webhookCalls = [];

  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.origin === 'https://redis.upstash.io' && parsed.pathname === '/' && init.body) {
      const reply = orderCommand(JSON.parse(init.body)); if (reply) return reply;
    }
    if (parsed.origin === 'https://redis.upstash.io' && parsed.pathname === '/pipeline') {
      const commands = JSON.parse(init.body);
      pipelineCalls.push(commands);
      if (commands[0]?.[0] === 'INCR') {
        return Response.json([{ result: 1 }, { result: 1 }, { result: 1 }, { result: 1 }]);
      }
      return Response.json([{ result: 'OK' }, { result: 1 }, { result: 'OK' }]);
    }
    if (parsed.origin === 'https://api.telegram.org') {
      telegramCalls.push({ pathname: parsed.pathname, body: JSON.parse(init.body) });
      return Response.json({ ok: true, result: { message_id: 77 } });
    }
    if (parsed.href === 'https://hooks.akb.example/orders') {
      webhookCalls.push({
        secret: init.headers['X-AKB-Webhook-Secret'],
        body: JSON.parse(init.body),
      });
      return Response.json({ received: true });
    }
    return new Response('Not found', { status: 404 });
  };

  const svc = createOrdersService({
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'tok',
    telegramBotToken: 'bot-secret',
    telegramChatId: '-10012345',
    webhookUrl: 'https://hooks.akb.example/orders',
    webhookSecret: 'wh-secret',
    fetchImpl: fetchMock,
  });

  // Missing phone digits rejected
  const badPhoneRes = await svc(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Александр',
        customerPhone: '123',
        items: [{ id: 'p1', name: 'Bosch S5', quantity: 1 }],
      }),
    }),
  );
  assert.equal(badPhoneRes.status, 400);

  // Valid order succeeds, strips untrusted imageSrc, notifies both channels
  const okRes = await svc(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Александр',
        customerPhone: '+373 (777) 55-123',
        deliveryMethod: 'delivery',
        carLabel: 'AUDI 80 · 1993 г.',
        comment: 'Позвонить до 17:00',
        items: [
          {
            id: 'tecdoc:999',
            brand: 'BOSCH',
            article: '0092S5',
            name: 'Bosch S5 AGM',
            quantity: 2,
            imageSrc: 'https://evil.example/pixel.png',
          },
        ],
      }),
    }),
    { ip: '10.0.0.1' },
  );

  assert.equal(okRes.status, 201);
  const okData = await okRes.json();
  assert.equal(okData.ok, true);
  assert.equal(okData.persisted, true);
  assert.match(okData.order.id, /^AKB-\d{6}-[A-F0-9]{12}$/);
  assert.equal(okData.order.status, 'received');
  assert.equal(okData.order.items[0].imageSrc, null);
  assert.equal(okData.notification.delivered, true);
  assert.deepEqual(okData.notification.channels, ['telegram', 'webhook']);

  assert.equal(telegramCalls.length, 1);
  assert.equal(telegramCalls[0].body.chat_id, '-10012345');
  assert.match(telegramCalls[0].body.text, /Александр/);
  assert.match(telegramCalls[0].body.text, /0092S5/);
  assert.equal(webhookCalls.length, 1);
  assert.equal(webhookCalls[0].secret, 'wh-secret');
  assert.equal(pipelineCalls.length, 2);
});

test('keeps order persisted when Telegram fails and enforces rate limit', async () => {
  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.origin === 'https://redis.upstash.io' && parsed.pathname === '/' && init.body) {
      const reply = orderCommand(JSON.parse(init.body)); if (reply) return reply;
    }
    if (parsed.origin === 'https://redis.upstash.io' && parsed.pathname === '/pipeline') {
      const cmd = JSON.parse(init.body);
      if (cmd[0]?.[0] === 'INCR') {
        return Response.json([{ result: 1 }, { result: 1 }, { result: 1 }, { result: 1 }]);
      }
      return Response.json([{ result: 'OK' }, { result: 1 }, { result: 'OK' }]);
    }
    return new Response('Telegram timeout', { status: 502 });
  };

  const svc = createOrdersService({
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'tok',
    telegramBotToken: 'bot-secret',
    telegramChatId: '-10012345',
    fetchImpl: fetchMock,
    limit: 1,
  });

  const payload = JSON.stringify({
    customerName: 'Иван',
    customerPhone: '+373 777 99887',
    items: [{ id: 'p1', name: 'Varta D47', quantity: 1 }],
  });

  const r1 = await svc(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: payload,
    }),
    { ip: '1.2.3.4' },
  );
  assert.equal(r1.status, 201);
  const d1 = await r1.json();
  assert.equal(d1.persisted, true);
  assert.equal(d1.notification.delivered, false);
  assert.equal(d1.order.notificationDelivered, false);

  const r2 = await svc(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: payload,
    }),
    { ip: '1.2.3.4' },
  );
  assert.equal(r2.status, 429);
});

test('routes order notifications only to active shift sellers plus opted-in chiefs/owner', async () => {
  const staffSnapshot = JSON.stringify({
    version: 1,
    members: {
      '100': { chatId: '100', role: 'owner', name: 'Саша', receiveOrders: true },
      '200': { chatId: '200', role: 'chief', name: 'Главный', receiveOrders: true },
      '300': { chatId: '300', role: 'admin', name: 'Админ', receiveOrders: false },
      '401': { chatId: '401', role: 'seller', name: 'Продавец Открыт', shiftOpen: true },
      '402': { chatId: '402', role: 'seller', name: 'Продавец Закрыт', shiftOpen: false },
    },
  });
  const sentChatIds = [];

  const fetchMock = async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.origin === 'https://redis.upstash.io' && parsed.pathname === '/' && init.body) {
      const reply = orderCommand(JSON.parse(init.body)); if (reply) return reply;
    }
    if (parsed.origin === 'https://redis.upstash.io') {
      if (parsed.pathname === '/get/akb%3Atg%3Astaff') {
        return Response.json({ result: staffSnapshot });
      }
      if (parsed.pathname === '/pipeline') {
        const cmds = JSON.parse(init.body || '[]');
        if (cmds[0]?.[0] === 'INCR') {
          return Response.json([{ result: 1 }, { result: 1 }, { result: 1 }, { result: 1 }]);
        }
        return Response.json([{ result: 'OK' }, { result: 1 }, { result: 'OK' }]);
      }
    }
    if (parsed.origin === 'https://api.telegram.org') {
      const body = JSON.parse(init.body || '{}');
      sentChatIds.push(body.chat_id);
      return Response.json({ ok: true, result: { message_id: sentChatIds.length } });
    }
    return new Response('Not found', { status: 404 });
  };

  const svc = createOrdersService({
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'tok',
    telegramBotToken: 'bot-secret',
    telegramOwnerId: '100',
    fetchImpl: fetchMock,
  });

  const res = await svc(
    new Request('https://akb-auto.vercel.app/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Мария',
        customerPhone: '+373 777 44556',
        items: [{ id: 'p1', name: 'Varta Blue 60', quantity: 1 }],
      }),
    }),
  );
  assert.equal(res.status, 201);
  assert.deepEqual(sentChatIds.sort(), ['100', '200', '401']);
});

import { orderCommand } from './helpers/orderRedis.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTelegramWebhookService } from '../server/telegram.mjs';
import { computeOrderRecipients, createTelegramRoleStore } from '../server/telegramRoles.mjs';

function createTelegramRedisMock(store = new Map(), tgOutbox = []) {
  return async (url, init = {}) => {
    const parsed = new URL(url);
    if (parsed.origin === 'https://api.telegram.org') {
      const method = parsed.pathname.split('/').pop();
      const body = JSON.parse(init.body || '{}');
      tgOutbox.push({ method, body });
      return Response.json({ ok: true, result: { message_id: tgOutbox.length } });
    }
    if (parsed.origin === 'https://redis.upstash.io') {
      if (parsed.pathname.startsWith('/get/')) {
        const key = decodeURIComponent(parsed.pathname.slice(5));
        return Response.json({ result: store.get(key) ?? null });
      }
      if (parsed.pathname === '/pipeline') {
        const cmds = JSON.parse(init.body || '[]');
        const results = cmds.map((cmd) => {
          if (cmd[0] === 'SET') {
            store.set(cmd[1], String(cmd[2] ?? ''));
            return { result: 'OK' };
          }
          return { result: null };
        });
        return Response.json(results);
      }
      if (parsed.pathname === '/' && init.method === 'POST') {
        const cmd = JSON.parse(init.body || '[]');
        const orderReply = orderCommand(cmd, store);
        if (orderReply) return orderReply;
        if (cmd[0] === 'EVAL') {
          const key = cmd[3];
          const expVer = Number(cmd[4]);
          const nextPayload = cmd[5];
          const cur = store.get(key);
          let curVer = 0;
          if (cur) {
            const parsedCur = JSON.parse(cur);
            curVer = typeof parsedCur.version === 'number' ? parsedCur.version : 1;
          }
          if (expVer !== curVer) {
            return Response.json({ result: ['CONFLICT', cur || ''] });
          }
          store.set(key, nextPayload);
          return Response.json({ result: ['OK', String(curVer + 1)] });
        }
        if (cmd[0] === 'SET') {
          store.set(cmd[1], String(cmd[2] ?? ''));
          return Response.json({ result: 'OK' });
        }
        if (cmd[0] === 'GETDEL') {
          const value=store.get(cmd[1])??null;store.delete(cmd[1]);return Response.json({result:value});
        }
        if (cmd[0] === 'DEL') {
          const existed = store.delete(cmd[1]) ? 1 : 0;
          return Response.json({ result: existed });
        }
        if (cmd[0] === 'LRANGE') {
          return Response.json({ result: [] });
        }
      }
    }
    return new Response('Not found', { status: 404 });
  };
}

test('rejects unsigned or malformed Telegram webhook requests', async () => {
  const svc = createTelegramWebhookService({
    botToken: 'bot-tok',
    webhookSecret: 'sec-123',
    ownerId: '5067848442',
  });

  const getRes = await svc(new Request('https://akb-auto.vercel.app/api/telegram/webhook'));
  assert.equal(getRes.status, 405);

  const badSecret = await svc(
    new Request('https://akb-auto.vercel.app/api/telegram/webhook', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': 'wrong' },
      body: '{}',
    }),
  );
  assert.equal(badSecret.status, 403);
});

test('enforces role hierarchy: owner -> chief -> admin -> seller -> buyer and shifts', async () => {
  const kv = new Map();
  const outbox = [];
  const fetchImpl = createTelegramRedisMock(kv, outbox);

  const store = createTelegramRoleStore({
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'tok',
    ownerId: '100',
    fetchImpl,
  });

  // Owner assigns chief (200) and seller (400)
  const makeChief = await store.assignRole({
    actorChatId: '100',
    targetChatId: '200',
    targetRole: 'chief',
    targetName: 'Главный Игорь',
  });
  assert.equal(makeChief.ok, true);

  // Chief assigns admin (300), but CANNOT assign another chief or modify owner
  const makeAdmin = await store.assignRole({
    actorChatId: '200',
    targetChatId: '300',
    targetRole: 'admin',
    targetName: 'Админ Олег',
  });
  assert.equal(makeAdmin.ok, true);

  const chiefTryChief = await store.assignRole({
    actorChatId: '200',
    targetChatId: '999',
    targetRole: 'chief',
  });
  assert.equal(chiefTryChief.ok, false);

  const chiefTryOwner = await store.assignRole({
    actorChatId: '200',
    targetChatId: '100',
    targetRole: 'buyer',
  });
  assert.equal(chiefTryOwner.ok, false);

  // Admin assigns seller (400), but CANNOT assign admin
  const makeSeller = await store.assignRole({
    actorChatId: '300',
    targetChatId: '400',
    targetRole: 'seller',
    targetName: 'Продавец Иван',
  });
  assert.equal(makeSeller.ok, true);

  const adminTryAdmin = await store.assignRole({
    actorChatId: '300',
    targetChatId: '401',
    targetRole: 'admin',
  });
  assert.equal(adminTryAdmin.ok, false);

  // Recipients before seller opens shift: owner (100), chief (200), admin (300), NOT closed seller (400)
  let rec = await store.getRecipients();
  assert.equal(rec.activeSellersCount, 0);
  assert.equal(rec.totalSellersCount, 1);
  assert.deepEqual(rec.recipients.sort(), ['100', '200', '300']);

  // Seller opens shift
  const shiftOpen = await store.toggleShift({ actorChatId: '400', open: true });
  assert.equal(shiftOpen.ok, true);
  assert.equal(shiftOpen.result.shiftOpen, true);

  // Owner toggles off own order copies -> chief, admin, and active seller still get orders
  const ownerOff = await store.toggleReceiveOrders({ actorChatId: '100' });
  assert.equal(ownerOff.ok, true);
  assert.equal(ownerOff.result.receiveOrders, false);

  rec = await store.getRecipients();
  assert.equal(rec.activeSellersCount, 1);
  assert.deepEqual(rec.recipients.sort(), ['200', '300', '400']);

  // Seller closes shift -> stops receiving orders
  await store.toggleShift({ actorChatId: '400', open: false });
  rec = await store.getRecipients();
  assert.equal(rec.activeSellersCount, 0);
  assert.deepEqual(rec.recipients.sort(), ['200', '300']);

  // Pure function check with no staff stored
  const emptyRec = computeOrderRecipients({ members: {} }, { ownerId: '100' });
  assert.deepEqual(emptyRec.recipients, ['100']);
});

test('sends welcome GIF on /start, activates invite links, and switches seller shift via webhook', async () => {
  const kv = new Map();
  const outbox = [];
  const fetchImpl = createTelegramRedisMock(kv, outbox);

  const webhook = createTelegramWebhookService({
    botToken: 'bot-tok',
    webhookSecret: 'sec-123',
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'tok',
    ownerId: '100',
    fetchImpl,
  });

  // 1. Owner hits /start -> gets GIF banner animation + role keyboard
  const startRes = await webhook(
    new Request('https://akb-auto.vercel.app/api/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': 'sec-123',
      },
      body: JSON.stringify({
        update_id: 1,
        message: {
          message_id: 10,
          chat: { id: 100, type: 'private' },
          from: { id: 100, first_name: 'Саша', username: 'mellory_cvv' },
          text: '/start',
        },
      }),
    }),
  );
  assert.equal(startRes.status, 200);
  assert.equal(outbox[0].method, 'sendAnimation');
  assert.match(outbox[0].body.animation, /tg-welcome-banner\.mp4(\?v=\d+)?$/);
  assert.match(outbox[0].body.caption, /Создатель/);

  // 2. Owner creates seller invite via store and new user redeems /start inv_...
  const store = createTelegramRoleStore({
    kvUrl: 'https://redis.upstash.io',
    kvToken: 'tok',
    ownerId: '100',
    fetchImpl,
  });
  const invite = await store.createInvite({ actorChatId: '100', role: 'seller' });
  assert.equal(invite.ok, true);

  outbox.length = 0;
  await webhook(
    new Request('https://akb-auto.vercel.app/api/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': 'sec-123',
      },
      body: JSON.stringify({
        update_id: 2,
        message: {
          message_id: 11,
          chat: { id: 555, type: 'private' },
          from: { id: 555, first_name: 'Антон', username: 'anton_akb' },
          text: `/start inv_${invite.code}`,
        },
      }),
    }),
  );
  assert.equal(outbox[0].method, 'sendAnimation');
  assert.match(outbox[0].body.caption, /Продавец/);

  // 3. Seller clicks "🟢 Открыть смену"
  outbox.length = 0;
  await webhook(
    new Request('https://akb-auto.vercel.app/api/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': 'sec-123',
      },
      body: JSON.stringify({
        update_id: 3,
        message: {
          message_id: 12,
          chat: { id: 555, type: 'private' },
          from: { id: 555, first_name: 'Антон', username: 'anton_akb' },
          text: '🟢 Открыть смену',
        },
      }),
    }),
  );
  assert.match(outbox[0].body.text, /ОТКРЫТА/);
  assert.equal(outbox[0].body.reply_markup.keyboard[0][0].text, '🔴 Закрыть смену');

  // 4. Random buyer gets buyer greeting without staff permissions
  outbox.length = 0;
  await webhook(
    new Request('https://akb-auto.vercel.app/api/telegram/webhook', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-telegram-bot-api-secret-token': 'sec-123',
      },
      body: JSON.stringify({
        update_id: 4,
        message: {
          message_id: 13,
          chat: { id: 888, type: 'private' },
          from: { id: 888, first_name: 'Гость' },
          text: '/start',
        },
      }),
    }),
  );
  assert.equal(outbox[0].method, 'sendAnimation');
  assert.match(outbox[0].body.caption, /Добро пожаловать/);
  assert.doesNotMatch(outbox[0].body.caption, /Управление штатом/);
});

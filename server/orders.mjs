import crypto from 'node:crypto';
import { CREATE_ORDER_LUA } from './orderStorage.mjs';
import { readVerifiedSessionAsync } from './auth.mjs';
import { sanitizeOrderItems } from './profile.mjs';
import { API_SECURITY_HEADERS, isCrossSiteRequest } from './security.mjs';
import { formatTelegramOrderText } from './telegram.mjs';
import { createTelegramRoleStore, normalizeChatId } from './telegramRoles.mjs';

const ORDER_TTL_SECONDS = 60 * 60 * 24 * 90;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...API_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').trim().slice(0, maxLength);
}

function formatOrderId(timestamp) {
  const d = new Date(timestamp);
  const yy = String(d.getUTCFullYear()).slice(-2);
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `AKB-${yy}${mm}${dd}-${suffix}`;
}

async function exceedsOrderRedisRateLimit({
  ip,
  bucket,
  limit,
  globalLimit,
  windowSeconds,
  kvUrl,
  kvToken,
  rateSalt,
  fetchImpl,
}) {
  if (!kvUrl || !kvToken) return false;
  const ipHash = crypto.createHash('sha256').update(`${rateSalt}:${ip}`).digest('hex').slice(0, 24);
  const ipKey = `akb:rl:orders:${ipHash}:${bucket}`;
  const globalKey = `akb:rl:orders:all:${bucket}`;
  const ttl = String(windowSeconds + 15);
  try {
    const res = await fetchImpl(`${kvUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kvToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', ipKey],
        ['EXPIRE', ipKey, ttl],
        ['INCR', globalKey],
        ['EXPIRE', globalKey, ttl],
      ]),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return false;
    const rows = await res.json().catch(() => null);
    if (!Array.isArray(rows) || rows.length < 4) return false;
    const ipCount = Number(rows[0]?.result || 0);
    const glCount = Number(rows[2]?.result || 0);
    return ipCount > limit || glCount > globalLimit;
  } catch {
    return false;
  }
}

export function createOrdersService({
  kvUrl = '',
  kvToken = '',
  clientSecret = '',
  sessionSecret = '',
  telegramBotToken = '',
  telegramChatId = '',
  telegramOwnerId = '',
  webhookUrl = '',
  webhookSecret = '',
  rateSalt = 'orders',
  fetchImpl = fetch,
  now = Date.now,
  limit = 10,
  globalLimit = 120,
  windowSeconds = 900,
} = {}) {
  const cleanUrl = String(kvUrl || '').trim().replace(/\/+$/, '');
  const cleanKvToken = String(kvToken || '').trim();
  const cleanBotToken = String(telegramBotToken || '').trim();
  const cleanChatId = normalizeChatId(telegramChatId);
  const cleanOwnerId = normalizeChatId(telegramOwnerId || cleanChatId);
  const hasRedis = Boolean(cleanUrl && cleanKvToken);
  const hasTelegram = Boolean(cleanBotToken && (cleanChatId || cleanOwnerId || hasRedis));
  const cleanWebhookUrl = String(webhookUrl || '').trim();
  const cleanWebhookSecret = String(webhookSecret || '').trim();
  const safeWebhookUrl = cleanWebhookUrl.startsWith('https://') ? cleanWebhookUrl : '';
  const clients = new Map();
  let globalWindow = 0;
  let globalCount = 0;

  const roleStore = createTelegramRoleStore({
    kvUrl: cleanUrl,
    kvToken: cleanKvToken,
    ownerId: cleanOwnerId,
    fetchImpl,
    now,
  });

  return async function handleOrdersRequest(request, { ip = 'unknown' } = {}) {
    if (request.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405);
    }

    if (isCrossSiteRequest(request)) {
      return json({ error: 'Cross-site request forbidden' }, 403);
    }

    if (!hasRedis && !hasTelegram && !safeWebhookUrl) {
      return json(
        {
          error: 'Серверная отправка заявок не настроена. Свяжитесь с магазином по телефону.',
          code: 'orders_not_configured',
        },
        503,
      );
    }

    const stamp = now();
    const bucket = Math.floor(stamp / (windowSeconds * 1000));
    const client = clients.get(ip) || { bucket, count: 0 };
    if (client.bucket !== bucket) {
      client.bucket = bucket;
      client.count = 0;
    }
    if (globalWindow !== bucket) {
      globalWindow = bucket;
      globalCount = 0;
      clients.clear();
    }
    if (++client.count > limit || ++globalCount > globalLimit) {
      return json(
        { error: 'Слишком много заявок за короткое время. Повторите через несколько минут.' },
        429,
        { 'Retry-After': String(windowSeconds) },
      );
    }
    clients.set(ip, client);
    if (clients.size > 1000) {
      clients.delete(clients.keys().next().value);
    }

    if (
      await exceedsOrderRedisRateLimit({
        ip,
        bucket,
        limit,
        globalLimit,
        windowSeconds,
        kvUrl: cleanUrl,
        kvToken: cleanKvToken,
        rateSalt,
        fetchImpl,
      })
    ) {
      return json(
        { error: 'Слишком много заявок за короткое время. Повторите через несколько минут.' },
        429,
        { 'Retry-After': String(windowSeconds) },
      );
    }

    let parsed;
    try {
      const rawText = await request.text();
      if (rawText.length > 65536) {
        return json({ error: 'Payload too large' }, 413);
      }
      parsed = JSON.parse(rawText);
    } catch {
      return json({ error: 'Некорректный формат запроса.' }, 400);
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ error: 'Некорректный формат запроса.' }, 400);
    }

    const customerName = cleanText(parsed.customerName, 100);
    if (customerName.length < 2) {
      return json({ error: 'Укажите ваше имя (минимум 2 символа).' }, 400);
    }

    const customerPhone = cleanText(parsed.customerPhone, 40);
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 6 || phoneDigits.length > 20) {
      return json({ error: 'Укажите корректный номер телефона для обратной связи.' }, 400);
    }

    const items = sanitizeOrderItems(parsed.items, 50);
    if (items.length === 0) {
      return json({ error: 'Добавьте хотя бы одну позицию в заявку.' }, 400);
    }

    const deliveryMethod = parsed.deliveryMethod === 'delivery' ? 'delivery' : 'pickup';
    const carLabel = cleanText(parsed.carLabel, 180);
    const comment = cleanText(parsed.comment, 400);

    let session;
    try { session =
      hasRedis || clientSecret || sessionSecret
        ? await readVerifiedSessionAsync(request, {
            clientSecret,
            sessionSecret,
            kvUrl: cleanUrl,
            kvToken: cleanKvToken,
            fetchImpl,
          })
        : null;

    } catch { return json({ error: 'Не удалось проверить вход. Повторите отправку позже.' }, 503); }

    const order = {
      id: formatOrderId(stamp),
      createdAt: stamp,
      status: 'received',
      deliveryMethod,
      customerName,
      customerPhone,
      ...(carLabel ? { carLabel } : {}),
      ...(comment ? { comment } : {}),
      items,
    };

    const storedRecord = {
      ...order,
      ...(session?.sub ? { userSub: session.sub } : {}),
      ...(session?.email ? { userEmail: session.email } : {}),
    };

    // Require durable storage before notifying or acknowledging the customer.
    if (!hasRedis) return json({ error: 'Хранилище заявок временно недоступно.' }, 503);
    const suppliedKey = request.headers.get('idempotency-key');
    if (suppliedKey && !/^[a-zA-Z0-9_-]{16,128}$/.test(suppliedKey)) {
      return json({ error: 'Некорректный ключ отправки.' }, 400);
    }
    const fingerprint = crypto.createHash('sha256').update(JSON.stringify({
      customerName, customerPhone, deliveryMethod, carLabel, comment, items, owner: session?.sub || null,
    })).digest('hex');
    const requestKey = crypto.createHash('sha256').update(suppliedKey || crypto.randomUUID()).digest('hex');
    let persisted = false;
    try {
      const saveRes = await fetchImpl(cleanUrl, {
        method: 'POST', headers: { Authorization: `Bearer ${cleanKvToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(['EVAL', CREATE_ORDER_LUA, '3', `akb:order:${order.id}`,
          'akb:orders:recent', `akb:order-request:${requestKey}`, JSON.stringify(storedRecord), fingerprint,
          String(ORDER_TTL_SECONDS), order.id]),
        signal: AbortSignal.timeout(5000),
      });
      const result = saveRes.ok ? await saveRes.json().catch(() => null) : null;
      const tag = result?.result?.[0];
      if (tag === 'CONFLICT') return json({ error: 'Этот ключ уже использован для другой заявки.' }, 409);
      if (tag === 'EXISTING') {
        const saved = JSON.parse(result.result[1]);
        if (!saved?.id || !Array.isArray(saved.items)) throw new Error('Invalid stored order');
        const { userSub: _sub, userEmail: _email, ...publicOrder } = saved;
        return json({ ok: true, order: publicOrder, persisted: true, replayed: true,
          notification: { delivered: false, channels: [], status: 'not_verified' } }, 201);
      }
      if (tag !== 'CREATED') throw new Error('Storage write failed');
      persisted = true;
    } catch {
      return json({ error: 'Не удалось сохранить заявку. Повторите отправку — дубликат не будет создан.' }, 502);
    }

    const deliveredChannels = [];

    if (hasTelegram) {
      const targetInfo = await roleStore.getRecipients({ fallbackChatId: cleanChatId });
      const recipients = targetInfo.recipients.length
        ? targetInfo.recipients
        : [cleanChatId || cleanOwnerId].filter(Boolean);

      if (recipients.length > 0) {
        const text = formatTelegramOrderText(order, targetInfo);
        const replyMarkup = {
          inline_keyboard: [[{ text: '✅ Взять в работу', callback_data: `order:claim:${order.id}` }]],
        };

        const sends = await Promise.allSettled(
          recipients.map(async (recipientId) => {
            const tgRes = await fetchImpl(
              `https://api.telegram.org/bot${encodeURIComponent(cleanBotToken)}/sendMessage`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: recipientId,
                  text,
                  disable_web_page_preview: true,
                  reply_markup: replyMarkup,
                }),
                signal: AbortSignal.timeout(5000),
                redirect: 'error',
              },
            );
            if (!tgRes.ok) return false;
            const tgJson = await tgRes.json().catch(() => null);
            return Boolean(tgJson?.ok);
          }),
        );

        const anyOk = sends.some((r) => r.status === 'fulfilled' && r.value === true);
        if (anyOk) deliveredChannels.push('telegram');
      }
    }

    if (safeWebhookUrl) {
      try {
        const whRes = await fetchImpl(safeWebhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cleanWebhookSecret ? { 'X-AKB-Webhook-Secret': cleanWebhookSecret } : {}),
          },
          body: JSON.stringify({ event: 'order.created', order }),
          signal: AbortSignal.timeout(5000),
          redirect: 'error',
        });
        if (whRes.ok) {
          deliveredChannels.push('webhook');
        }
      } catch {
        // notification failure is tracked via deliveredChannels
      }
    }

    const notificationDelivered = deliveredChannels.length > 0;
    if (!persisted && !notificationDelivered) {
      return json(
        {
          error: 'Не удалось зарегистрировать заявку на сервере. Пожалуйста, позвоните в магазин напрямую.',
        },
        502,
      );
    }

    const responseOrder = {
      ...order,
      notificationDelivered,
    };

    return json(
      {
        ok: true,
        order: responseOrder,
        persisted,
        notification: {
          delivered: notificationDelivered,
          channels: deliveredChannels,
        },
      },
      201,
    );
  };
}

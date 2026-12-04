import { createOrdersService } from '../server/orders.mjs';
import {
  API_SECURITY_HEADERS,
  buildSafeRequest,
  extractClientIp,
  PayloadTooLargeError,
  readLimitedBody,
} from '../server/security.mjs';

const service = createOrdersService({
  kvUrl: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  kvToken: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  sessionSecret: process.env.AUTH_SESSION_SECRET || '',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  telegramOwnerId: process.env.TELEGRAM_OWNER_ID || process.env.TELEGRAM_CHAT_ID || '',
  webhookUrl: process.env.ORDER_WEBHOOK_URL || '',
  webhookSecret: process.env.ORDER_WEBHOOK_SECRET || '',
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    Object.entries({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...API_SECURITY_HEADERS })
      .forEach(([k, v]) => res.setHeader(k, v));
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let body;
  try {
    body = await readLimitedBody(req, 65536);
  } catch (err) {
    if (err instanceof PayloadTooLargeError || err?.status === 413) {
      res.statusCode = 413;
      Object.entries({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...API_SECURITY_HEADERS })
        .forEach(([k, v]) => res.setHeader(k, v));
      res.end(JSON.stringify({ error: 'Payload too large' }));
      return;
    }
    throw err;
  }

  const request = buildSafeRequest(req, { body });
  const response = await service(request, { ip: extractClientIp(req) });
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(await response.text());
}

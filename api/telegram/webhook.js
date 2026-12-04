import { createTelegramWebhookService } from '../../server/telegram.mjs';
import {
  API_SECURITY_HEADERS,
  PayloadTooLargeError,
  readLimitedBody,
} from '../../server/security.mjs';

const service = createTelegramWebhookService({
  botToken: process.env.TELEGRAM_BOT_TOKEN || '',
  botUsername: process.env.TELEGRAM_BOT_USERNAME || 'acb_md_bot',
  webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
  kvUrl: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  kvToken: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
  ownerId: process.env.TELEGRAM_OWNER_ID || process.env.TELEGRAM_CHAT_ID || '',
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
    body = await readLimitedBody(req, 131072);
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

  const request = new Request('https://akb-auto.vercel.app/api/telegram/webhook', {
    method: 'POST',
    headers: req.headers,
    body,
  });

  const response = await service(request);
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(await response.text());
}

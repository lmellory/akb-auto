import { createTecdocService } from '../server/tecdoc.mjs';
import { buildSafeRequest, extractClientIp } from '../server/security.mjs';

const service = createTecdocService({
  apiKey: process.env.TECDOC_API_KEY,
  dailyLimit: Number(process.env.TECDOC_DAILY_LIMIT || 1000),
  monthlyLimit: Number(process.env.TECDOC_MONTHLY_LIMIT || 20000),
  kvUrl: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  kvToken: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
  rateSalt: process.env.AUTH_SESSION_SECRET || process.env.GOOGLE_CLIENT_SECRET || 'tecdoc',
});

export default async function handler(req, res) {
  const request = buildSafeRequest(req);
  const response = await service(request, { ip: extractClientIp(req) });
  res.statusCode = response.status;
  response.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(await response.text());
}

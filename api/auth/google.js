import { createGoogleAuthService } from '../../server/auth.mjs';
import { buildSafeRequest } from '../../server/security.mjs';

const service = createGoogleAuthService({
  clientId: process.env.GOOGLE_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  sessionSecret: process.env.AUTH_SESSION_SECRET || '',
  kvUrl: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  kvToken: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '',
});

export default async function handler(req, res) {
  const request = buildSafeRequest(req);
  const response = await service(request);
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') {
      const existing = res.getHeader('Set-Cookie');
      if (existing) {
        const list = Array.isArray(existing) ? existing : [String(existing)];
        res.setHeader('Set-Cookie', [...list, value]);
        return;
      }
    }
    res.setHeader(key, value);
  });
  res.end(await response.text());
}

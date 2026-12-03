import { createGoogleAuthService } from '../../server/auth.mjs';

const service = createGoogleAuthService({
  clientId: process.env.GOOGLE_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  sessionSecret: process.env.AUTH_SESSION_SECRET || '',
});

export default async function handler(req, res) {
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'akb-auto.vercel.app')
    .split(',')[0]
    .trim();
  const request = new Request(`${proto}://${host}${req.url}`, {
    method: req.method,
    headers: req.headers,
  });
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

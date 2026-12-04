import { readVerifiedSessionAsync } from './auth.mjs';
import { API_SECURITY_HEADERS, isCrossSiteRequest } from './security.mjs';
import { mediaUrl } from './tecdoc.mjs';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...API_SECURITY_HEADERS,
    },
  });
}

function safeModelPath(value) {
  if (typeof value !== 'string' || value.length > 200 || value.includes('..') || /[\x00-\x1f]/.test(value)) {
    return null;
  }
  return value.startsWith('/tecdoc/model/') ? value : null;
}

function sanitizeGarage(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object' && typeof item.brand === 'string' && safeModelPath(item.modelPath))
    .slice(0, 4)
    .map((item) => ({
      id: String(item.id || '').slice(0, 220),
      brand: String(item.brand).slice(0, 80),
      modelName: String(item.modelName || '').slice(0, 120),
      modelPath: safeModelPath(item.modelPath),
      year: typeof item.year === 'string' && /^\d{4}$/.test(item.year) ? item.year : '',
      ...(typeof item.variantId === 'string' && /^\d+$/.test(item.variantId) && typeof item.variantName === 'string'
        ? { variantId: item.variantId.slice(0, 20), variantName: item.variantName.slice(0, 160) }
        : {}),
    }));
}

function sanitizeCart(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const id = item.id;
    const qty = Number(item.quantity);
    if (typeof id !== 'string' || !id || id.length > 160 || !Number.isFinite(qty) || qty < 1) continue;
    const clamped = Math.min(99, Math.floor(qty));
    if (item.custom && typeof item.custom === 'object' && id.startsWith('tecdoc:')) {
      const c = item.custom;
      if (typeof c.name !== 'string' || !c.name.trim()) continue;
      out.push({
        id,
        quantity: clamped,
        custom: {
          id,
          article: String(c.article || '').slice(0, 80),
          brand: String(c.brand || '').slice(0, 80),
          name: String(c.name).slice(0, 200),
          imageSrc: mediaUrl(c.imageSrc),
          ...(typeof c.tecdocId === 'string' && /^\d{1,12}$/.test(c.tecdocId)
            ? { tecdocId: c.tecdocId }
            : {}),
        },
      });
    } else {
      out.push({ id, quantity: clamped });
    }
    if (out.length >= 100) break;
  }
  return out;
}

function sanitizeOrders(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id.trim() || !Array.isArray(entry.items)) continue;
    const items = entry.items
      .filter((it) => it && typeof it === 'object' && typeof it.id === 'string' && typeof it.name === 'string' && it.name.trim())
      .slice(0, 50)
      .map((it) => ({
        id: String(it.id).slice(0, 160),
        brand: String(it.brand || '').slice(0, 80),
        article: String(it.article || '').slice(0, 80),
        name: String(it.name).slice(0, 200),
        quantity: Math.min(99, Math.max(1, Math.floor(Number(it.quantity) || 1))),
        imageSrc: mediaUrl(it.imageSrc),
        ...(typeof it.tecdocId === 'string' && /^\d{1,12}$/.test(it.tecdocId) ? { tecdocId: it.tecdocId } : {}),
      }));
    if (!items.length) continue;
    out.push({
      id: entry.id.slice(0, 80),
      createdAt:
        typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt) && entry.createdAt > 0
          ? Math.floor(entry.createdAt)
          : Date.now(),
      ...(typeof entry.carLabel === 'string' && entry.carLabel.trim() ? { carLabel: entry.carLabel.slice(0, 180) } : {}),
      deliveryMethod: entry.deliveryMethod === 'delivery' ? 'delivery' : 'pickup',
      ...(typeof entry.customerName === 'string' && entry.customerName.trim() ? { customerName: entry.customerName.slice(0, 100) } : {}),
      ...(typeof entry.customerPhone === 'string' && entry.customerPhone.trim() ? { customerPhone: entry.customerPhone.slice(0, 40) } : {}),
      ...(typeof entry.comment === 'string' && entry.comment.trim() ? { comment: entry.comment.slice(0, 400) } : {}),
      items,
    });
    if (out.length >= 20) break;
  }
  return out;
}

export function createProfileService({
  kvUrl = '',
  kvToken = '',
  clientSecret = '',
  sessionSecret = '',
  fetchImpl = fetch,
} = {}) {
  const cleanUrl = kvUrl.replace(/\/+$/, '');
  const enabled = Boolean(cleanUrl && kvToken);

  return async function handleProfileRequest(request) {
    if (request.method !== 'GET' && request.method !== 'PUT') {
      return json({ error: 'Method not allowed' }, 405);
    }

    if (isCrossSiteRequest(request)) {
      return json({ error: 'Cross-site request forbidden' }, 403);
    }

    if (!enabled) {
      return json({ enabled: false, authenticated: false, garage: [], cart: [], orders: [] }, 200);
    }

    const session = await readVerifiedSessionAsync(request, {
      clientSecret,
      sessionSecret,
      kvUrl: cleanUrl,
      kvToken,
      fetchImpl,
    });
    if (!session || !session.sub) {
      return json({ enabled: true, authenticated: false, error: 'Unauthorized' }, 401);
    }

    const key = `akb:user:${session.sub.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    if (request.method === 'GET') {
      try {
        const res = await fetchImpl(`${cleanUrl}/get/${encodeURIComponent(key)}`, {
          headers: { Authorization: `Bearer ${kvToken}` },
          signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
          return json({ enabled: true, authenticated: true, garage: [], cart: [], orders: [] }, 200);
        }
        const payload = await res.json().catch(() => null);
        if (!payload || typeof payload.result !== 'string') {
          return json({ enabled: true, authenticated: true, garage: [], cart: [], orders: [] }, 200);
        }
        const parsed = JSON.parse(payload.result);
        return json({
          enabled: true,
          authenticated: true,
          garage: sanitizeGarage(parsed?.garage),
          cart: sanitizeCart(parsed?.cart),
          orders: sanitizeOrders(parsed?.orders),
          updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : null,
        });
      } catch {
        return json({ error: 'Storage read failed' }, 502);
      }
    }

    try {
      const rawText = await request.text();
      if (rawText.length > 65536) {
        return json({ error: 'Payload too large' }, 413);
      }
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return json({ error: 'Invalid JSON payload' }, 400);
      }
      const record = {
        garage: sanitizeGarage(parsed.garage),
        cart: sanitizeCart(parsed.cart),
        orders: sanitizeOrders(parsed.orders),
        updatedAt: Date.now(),
      };
      const saveRes = await fetchImpl(`${cleanUrl}/set/${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kvToken}`,
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(record),
        signal: AbortSignal.timeout(5000),
      });
      if (!saveRes.ok) {
        return json({ error: 'Storage write failed' }, 502);
      }
      return json({ ok: true, updatedAt: record.updatedAt });
    } catch {
      return json({ error: 'Invalid JSON payload' }, 400);
    }
  };
}

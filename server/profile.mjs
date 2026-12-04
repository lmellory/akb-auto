import { readVerifiedSessionAsync } from './auth.mjs';
import { API_SECURITY_HEADERS, isCrossSiteRequest } from './security.mjs';
import { mediaUrl } from './tecdoc.mjs';

const PROFILE_CAS_LUA = `
local cur = redis.call('GET', KEYS[1])
local curVer = 0
if cur then
  local ok, decoded = pcall(cjson.decode, cur)
  if not ok or type(decoded) ~= 'table' then
    return {'CORRUPT', ''}
  end
  if type(decoded['version']) == 'number' and decoded['version'] >= 0 then
    curVer = math.floor(decoded['version'])
  else
    curVer = 1
  end
end
local exp = ARGV[1]
if exp == '' then
  if curVer ~= 0 then
    return {'CONFLICT', cur or ''}
  end
elseif tonumber(exp) ~= curVer then
  return {'CONFLICT', cur or ''}
end
redis.call('SET', KEYS[1], ARGV[2])
return {'OK', tostring(curVer + 1)}
`.trim();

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

export function sanitizeGarage(raw) {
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

export function sanitizeCart(raw) {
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

export function sanitizeOrderItems(raw, maxItems = 50) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((it) => it && typeof it === 'object' && typeof it.id === 'string' && typeof it.name === 'string' && it.name.trim())
    .slice(0, maxItems)
    .map((it) => ({
      id: String(it.id).slice(0, 160),
      brand: String(it.brand || '').slice(0, 80),
      article: String(it.article || '').slice(0, 80),
      name: String(it.name).slice(0, 200),
      quantity: Math.min(99, Math.max(1, Math.floor(Number(it.quantity) || 1))),
      imageSrc: mediaUrl(it.imageSrc),
      ...(typeof it.tecdocId === 'string' && /^\d{1,12}$/.test(it.tecdocId) ? { tecdocId: it.tecdocId } : {}),
    }));
}

export function sanitizeOrders(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id.trim()) continue;
    const items = sanitizeOrderItems(entry.items, 50);
    if (!items.length) continue;
    out.push({
      id: entry.id.slice(0, 80),
      createdAt:
        typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt) && entry.createdAt > 0
          ? Math.floor(entry.createdAt)
          : Date.now(),
      ...(entry.status === 'received' || entry.status === 'draft' ? { status: entry.status } : {}),
      ...(typeof entry.notificationDelivered === 'boolean'
        ? { notificationDelivered: entry.notificationDelivered }
        : {}),
      ...(typeof entry.carLabel === 'string' && entry.carLabel.trim()
        ? { carLabel: entry.carLabel.slice(0, 180) }
        : {}),
      deliveryMethod: entry.deliveryMethod === 'delivery' ? 'delivery' : 'pickup',
      ...(typeof entry.customerName === 'string' && entry.customerName.trim()
        ? { customerName: entry.customerName.slice(0, 100) }
        : {}),
      ...(typeof entry.customerPhone === 'string' && entry.customerPhone.trim()
        ? { customerPhone: entry.customerPhone.slice(0, 40) }
        : {}),
      ...(typeof entry.comment === 'string' && entry.comment.trim()
        ? { comment: entry.comment.slice(0, 400) }
        : {}),
      items,
    });
    if (out.length >= 20) break;
  }
  return out;
}

function buildProfileResponse(parsed) {
  const version =
    typeof parsed?.version === 'number' && Number.isInteger(parsed.version) && parsed.version >= 0
      ? parsed.version
      : 1;
  return {
    enabled: true,
    authenticated: true,
    garage: sanitizeGarage(parsed?.garage),
    cart: sanitizeCart(parsed?.cart),
    orders: sanitizeOrders(parsed?.orders),
    version,
    updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : null,
  };
}

function emptyServerProfile() {
  return {
    enabled: true,
    authenticated: true,
    garage: [],
    cart: [],
    orders: [],
    version: 0,
    updatedAt: null,
  };
}

function parseStoredJson(rawString) {
  if (!rawString) return emptyServerProfile();
  try {
    const parsed = JSON.parse(rawString);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return buildProfileResponse(parsed);
  } catch {
    return null;
  }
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
      return json(
        { enabled: false, error: 'Profile storage unavailable' },
        503,
      );
    }

    let session;
    try { session = await readVerifiedSessionAsync(request, {
      clientSecret,
      sessionSecret,
      kvUrl: cleanUrl,
      kvToken,
      fetchImpl,
    });
    } catch { return json({ error: 'Session verification unavailable' }, 503); }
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
          return json({ enabled: true, authenticated: true, error: 'Storage read failed' }, 502);
        }
        const payload = await res.json().catch(() => null);
        if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !('result' in payload)) {
          return json({ enabled: true, authenticated: true, error: 'Storage read failed' }, 502);
        }
        if (payload.result === null) {
          return json(emptyServerProfile(), 200);
        }
        if (typeof payload.result !== 'string') {
          return json({ enabled: true, authenticated: true, error: 'Storage read failed' }, 502);
        }
        const snapshot = parseStoredJson(payload.result);
        if (!snapshot) {
          return json({ enabled: true, authenticated: true, error: 'Storage read failed' }, 502);
        }
        return json(snapshot, 200);
      } catch {
        return json({ enabled: true, authenticated: true, error: 'Storage read failed' }, 502);
      }
    }

    let parsed;
    try {
      const rawText = await request.text();
      if (rawText.length > 65536) {
        return json({ error: 'Payload too large' }, 413);
      }
      parsed = JSON.parse(rawText);
    } catch {
      return json({ error: 'Invalid JSON payload' }, 400);
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ error: 'Invalid JSON payload' }, 400);
    }

    const hasExpectedVersion = parsed.expectedVersion !== undefined && parsed.expectedVersion !== null;
    if (
      hasExpectedVersion &&
      (typeof parsed.expectedVersion !== 'number' ||
        !Number.isInteger(parsed.expectedVersion) ||
        parsed.expectedVersion < 0)
    ) {
      return json({ error: 'Invalid expectedVersion' }, 400);
    }

    const expectedVersionStr = hasExpectedVersion ? String(parsed.expectedVersion) : '';
    const nextVersion = (hasExpectedVersion ? parsed.expectedVersion : 0) + 1;

    const record = {
      garage: sanitizeGarage(parsed.garage),
      cart: sanitizeCart(parsed.cart),
      orders: sanitizeOrders(parsed.orders),
      version: nextVersion,
      updatedAt: Date.now(),
    };

    try {
      const saveRes = await fetchImpl(cleanUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kvToken}`,
          'Content-Type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify(['EVAL', PROFILE_CAS_LUA, '1', key, expectedVersionStr, JSON.stringify(record)]),
        signal: AbortSignal.timeout(5000),
      });
      if (!saveRes.ok) {
        return json({ error: 'Storage write failed' }, 502);
      }
      const savePayload = await saveRes.json().catch(() => null);
      if (!Array.isArray(savePayload?.result) || savePayload.result.length < 1) {
        return json({ error: 'Storage write failed' }, 502);
      }

      const [statusTag, currentRaw] = savePayload.result;
      if (statusTag === 'CORRUPT') {
        return json({ error: 'Storage read failed' }, 502);
      }
      if (statusTag === 'CONFLICT') {
        const serverState = parseStoredJson(typeof currentRaw === 'string' ? currentRaw : '');
        if (!serverState) {
          return json({ error: 'Storage read failed' }, 502);
        }
        return json({ error: 'Profile version conflict', conflict: true, serverState }, 409);
      }
      if (statusTag !== 'OK') {
        return json({ error: 'Storage write failed' }, 502);
      }

      return json({ ok: true, version: record.version, updatedAt: record.updatedAt }, 200);
    } catch {
      return json({ error: 'Storage write failed' }, 502);
    }
  };
}

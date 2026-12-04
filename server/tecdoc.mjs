import { reserveTecdocBudget } from './tecdocBudget.mjs';
import crypto from 'node:crypto';
import { API_SECURITY_HEADERS, isCrossSiteRequest } from './security.mjs';

const UPSTREAM = 'https://tecdoc.site/api/v2/';
const TYPES = ['PC', 'CV', 'Motorcycle'];
const MEDIA_KEYS = new Set([
  'MFA_IMAGE',
  'MS_IMAGE',
  'IMAGE',
  'IMAGES',
  'AM_IMAGES',
  'SUP_LOGO_NAME',
  'COUNTRY_FLAG',
  'PDF',
  'AM_PDF',
  'image_url',
]);

export function mediaUrl(value) {
  if (typeof value !== 'string' || !value || value.includes('..')) return null;
  try {
    const url = new URL(value, 'https://cdn.tecdoc.site/parts/');
    if (
      url.protocol !== 'https:' ||
      !['cdn.tecdoc.site', 'tecdoc.site'].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    if (!/\.(webp|png|jpe?g|gif|svg|pdf)$/i.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function clean(value, key, secret, depth = 0) {
  if (depth > 15) return null;
  if (MEDIA_KEYS.has(key)) {
    return Array.isArray(value) ? value.map(mediaUrl).filter(Boolean) : mediaUrl(value);
  }
  if (typeof value === 'string') {
    return value.split(secret).join('[redacted]').slice(0, 20000);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 5000).map((v) => clean(v, '', secret, depth + 1));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !/key|token|authorization|password/i.test(k))
        .map(([k, v]) => [k, clean(v, k, secret, depth + 1)]),
    );
  }
  return value;
}

function upstreamUrl(query) {
  const op = query.get('op');
  const specs = {
    makes: ['manufacturer', ['type']],
    models: ['model', ['mfa_id', 'year', 'type']],
    generations: ['generation', ['ms_id', 'year', 'type']],
    categories: ['category', ['gen_id', 'type']],
    parts: ['part', ['gen_id', 'str_id', 'page', 'type']],
    search: ['search', ['q', 'brand']],
    part: ['part', ['id', 'type']],
    analogs: ['search', ['id', 'q', 'brand']],
    applicability: ['applicability', ['id', 'type']],
  };

  const spec = specs[op];
  if (!spec || [...query.keys()].some((k) => k !== 'op' && !spec[1].includes(k))) {
    throw Error('Invalid request');
  }

  const params = new URLSearchParams();
  for (const name of spec[1]) {
    const value = query.get(name);
    if (!value) continue;

    if (name === 'type') {
      if (!TYPES.includes(value)) throw Error('Invalid vehicle type');
    } else if (name === 'q' || name === 'brand') {
      if (value.trim().length < (name === 'q' ? 2 : 1) || value.length > 80 || /[\x00-\x1f]/.test(value)) {
        throw Error('Invalid search');
      }
    } else if (
      !/^\d{1,10}$/.test(value) ||
      Number(value) < 1 ||
      (name === 'page' && Number(value) > 500) ||
      (name === 'year' && (Number(value) < 1900 || Number(value) > new Date().getFullYear() + 1))
    ) {
      throw Error('Invalid identifier');
    }

    if (!['type', 'id'].includes(name)) {
      const upstreamName = name === 'q' ? 'search_number' : name === 'brand' ? 'sup_brand' : name;
      params.set(upstreamName, value.trim());
    }
  }

  const required =
    {
      models: ['mfa_id'],
      generations: ['ms_id'],
      categories: ['gen_id'],
      parts: ['gen_id', 'str_id'],
      search: ['q'],
      part: ['id'],
      analogs: ['id', 'q', 'brand'],
      applicability: ['id'],
    }[op] || [];

  if (required.some((k) => !query.get(k))) {
    throw Error('Missing parameter');
  }

  const type = query.get('type') || 'PC';
  if (['makes', 'models', 'generations'].includes(op)) params.set('mfa_type', type);
  if (['categories', 'parts'].includes(op)) params.set('cat_type', type);
  if (op === 'part' || op === 'applicability') params.set('lat_type', type);
  if (op === 'applicability') params.set('art_id', query.get('id'));
  if (op === 'parts') {
    params.set('page', query.get('page') || '1');
    params.set('per_page', '20');
    params.set('simple', 'false');
  }
  if (op === 'part') {
    params.set('oem', 'true');
    params.set('supplier', 'true');
  }
  if (['makes', 'models', 'parts', 'search', 'part', 'analogs'].includes(op)) {
    params.set('with_full_url', 'true');
  }

  return UPSTREAM + spec[0] + (op === 'part' ? '/' + query.get('id') : '') + '?' + params;
}

async function exceedsRedisRateLimit({ ip, bucket, limit, globalLimit, kvUrl, kvToken, rateSalt, fetchImpl }) {
  const cleanUrl = String(kvUrl || '').replace(/\/+$/, '');
  if (!cleanUrl || !kvToken) return false;

  const ipHash = crypto
    .createHash('sha256')
    .update(`${rateSalt}|${ip}`)
    .digest('hex')
    .slice(0, 20);
  const ipKey = `akb:rl:tecdoc:${bucket}:ip:${ipHash}`;
  const globalKey = `akb:rl:tecdoc:${bucket}:global`;

  try {
    const res = await fetchImpl(`${cleanUrl}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kvToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', ipKey],
        ['EXPIRE', ipKey, '65'],
        ['INCR', globalKey],
        ['EXPIRE', globalKey, '65'],
      ]),
      signal: AbortSignal.timeout(2000),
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

export function createTecdocService({
  apiKey,
  dailyLimit = 1000,
  monthlyLimit = 20000,
  reserveBudget = reserveTecdocBudget,
  kvUrl = '',
  kvToken = '',
  rateSalt = 'tecdoc',
  fetchImpl = fetch,
  now = Date.now,
  limit = 45,
  globalLimit = 240,
} = {}) {
  const cache = new Map();
  const pending = new Map();
  const clients = new Map();
  let globalWindow = 0;
  let globalCount = 0;

  const json = (body, status = 200, cached = false) =>
    Response.json(body, {
      status,
      headers: {
        'Cache-Control': cached
          ? 'public, max-age=60, s-maxage=600, stale-while-revalidate=60'
          : 'no-store',
        ...API_SECURITY_HEADERS,
        ...(status === 429 ? { 'Retry-After': '60' } : {}),
      },
    });

  return async (request, { ip = 'unknown' } = {}) => {
    if (request.method !== 'GET') {
      return json({ error: 'Разрешены только GET-запросы.' }, 405);
    }
    if (isCrossSiteRequest(request)) {
      return json({ error: 'Доступ с другого сайта запрещён.' }, 403);
    }

    let url;
    const query = new URL(request.url).searchParams;
    try {
      url = upstreamUrl(query);
    } catch {
      return json({ error: 'Некорректные параметры запроса.' }, 400);
    }

    if (!apiKey) {
      return json({ error: 'Онлайн-каталог временно не подключён.' }, 503);
    }

    const cacheKey = `${query.get('op')}|${query.get('id') || ''}|${url}`;
    const stamp = now();
    const hit = cache.get(cacheKey);
    if (hit && hit.expires > stamp) {
      return json(hit.body, 200, true);
    }

    const bucket = Math.floor(stamp / 60000);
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
    if (++client.count > limit || ++globalCount > 200) {
      return json({ error: 'Слишком много запросов. Повторите через минуту.' }, 429);
    }
    clients.set(ip, client);
    if (clients.size > 1000) {
      clients.delete(clients.keys().next().value);
    }

    if (await exceedsRedisRateLimit({ ip, bucket, limit, globalLimit, kvUrl, kvToken, rateSalt, fetchImpl })) {
      return json({ error: 'Слишком много запросов. Повторите через минуту.' }, 429);
    }

    if (!pending.has(cacheKey)) {
      pending.set(
        cacheKey,
        (async () => {
          try {
            const budget = await reserveBudget({kvUrl,kvToken,fetchImpl,stamp,dailyLimit,monthlyLimit});
            if (budget.status !== 'allowed') return { error: budget.status === 'exhausted'
              ? 'Достигнут лимит онлайн-подбора. Обратитесь в магазин для подбора детали.'
              : 'Онлайн-подбор временно недоступен. Повторите позже.', status: budget.status === 'exhausted' ? 429 : 503 };
            const result = await fetchImpl(url, {
              headers: { 'X-API-KEY': apiKey, Accept: 'application/json' },
              signal: AbortSignal.timeout(15000),
              redirect: 'error',
            });
            if (!result.ok) {
              return {
                error:
                  result.status === 401 || result.status === 403
                    ? 'Доступ к каталогу временно недоступен. Обратитесь в магазин.'
                    : 'Каталог временно недоступен. Повторите позже.',
                status: result.status === 401 || result.status === 403 ? 503 : 502,
              };
            }

            const text = await result.text();
            if (text.length > 3000000) {
              return { error: 'Ответ каталога слишком большой. Уточните запрос.', status: 502 };
            }

            const data = JSON.parse(text);
            if (data.success !== true || !data.data || typeof data.data !== 'object') {
              return { error: 'Каталог вернул некорректный ответ.', status: 502 };
            }

            let normalized = data.data;
            if (query.get('op') === 'applicability' && !normalized.list) {
              const groups = Object.fromEntries(
                Object.entries(normalized).filter(([, v]) => Array.isArray(v)),
              );
              normalized = {
                list: groups,
                total: Object.values(groups).reduce((sum, rows) => sum + rows.length, 0),
              };
            }

            if (query.get('op') === 'analogs') {
              const seen = new Set();
              const original = query.get('id');
              const list = (normalized.list || []).filter((row) => {
                const id = String(row.ART_ID || '');
                if (!id || id === original || seen.has(id)) return false;
                seen.add(id);
                return true;
              });
              normalized = { list, total: list.length };
            }

            const body = { success: true, data: clean(normalized, '', apiKey) };
            if (cache.size >= 200) cache.delete(cache.keys().next().value);
            cache.set(cacheKey, { expires: now() + 600000, body });
            return { body };
          } catch {
            return { error: 'Не удалось связаться с каталогом. Повторите запрос.', status: 502 };
          } finally {
            pending.delete(cacheKey);
          }
        })(),
      );
    }

    const result = await pending.get(cacheKey);
    return result.body ? json(result.body, 200, true) : json({ error: result.error }, result.status);
  };
}

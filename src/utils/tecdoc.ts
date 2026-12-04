import type { CarMake, GarageCar } from '../types/akb';

export interface TecdocSelection {
  type: string;
  mfa_id: string;
  ms_id: string;
  gen_id: string;
  str_id: string;
  year: string;
  q: string;
  brand: string;
  part: string;
  page: number;
}

export type TecdocRow = Record<string, any>;

const NUMERIC_SELECTION_IDS = ['mfa_id', 'ms_id', 'gen_id', 'str_id', 'part'] as const;

export function readTecdocSelection(hash: string): TecdocSelection {
  const params = new URLSearchParams(hash.split('?')[1] || '');
  const result: TecdocSelection = {
    type: 'PC',
    mfa_id: '',
    ms_id: '',
    gen_id: '',
    str_id: '',
    year: '',
    q: '',
    brand: '',
    part: '',
    page: 1,
  };

  if (['PC', 'CV', 'Motorcycle'].includes(params.get('type') || '')) {
    result.type = params.get('type')!;
  }
  for (const key of NUMERIC_SELECTION_IDS) {
    const val = params.get(key) || '';
    if (/^[1-9]\d{0,9}$/.test(val)) {
      result[key] = val;
    }
  }
  const year = Number(params.get('year'));
  if (year >= 1900 && year <= new Date().getFullYear() + 1) {
    result.year = String(Math.floor(year));
  }
  const page = Number(params.get('page'));
  if (Number.isInteger(page) && page > 0 && page <= 500) {
    result.page = page;
  }
  result.q = (params.get('q') || '').slice(0, 80);
  result.brand = (params.get('brand') || '').slice(0, 80);
  return result;
}

export function tecdocPath(selection: TecdocSelection): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(selection)) {
    if (value && !(key === 'page' && value === 1)) {
      query.set(key, String(value));
    }
  }
  return `/tecdoc${query.size ? `?${query}` : ''}`;
}

export function childCategories(rows: TecdocRow[], parent: string): TecdocRow[] {
  return rows.filter((row) => String(row.PARENT_ID || '') === parent);
}

export function categoryTrail(rows: TecdocRow[], id: string): TecdocRow[] {
  const seen = new Set<string>();
  const trail: TecdocRow[] = [];
  let cursor = id;

  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const item = rows.find((row) => String(row.STR_ID) === cursor);
    if (!item) break;
    trail.unshift(item);
    cursor = String(item.PARENT_ID || '');
  }
  return trail;
}

export function formatGeneration(row: TecdocRow): string {
  const codes = Array.isArray(row.ENG_CODES)
    ? row.ENG_CODES.map((c: TecdocRow) => c.ENG_CODE).filter(Boolean).join(', ')
    : '';
  const years = [row.DATE_START?.slice(0, 4), row.DATE_END?.slice(0, 4) || 'н.в.']
    .filter(Boolean)
    .join('–');

  return [
    row.NAME,
    row.POWER_PS_FROM ? `${row.POWER_PS_FROM} л.с.` : '',
    row.FUEL,
    codes,
    years,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function partPhotos(row: TecdocRow): string[] {
  if (!Array.isArray(row.IMAGES)) return [];
  return row.IMAGES.filter(
    (s: unknown): s is string => typeof s === 'string' && s.startsWith('https://cdn.tecdoc.site/'),
  );
}

export function tecdocPartCartId(row: TecdocRow): string {
  if (row.ART_ID) return `tecdoc:${String(row.ART_ID)}`;
  const brand = String(row.SUP_BRAND || row.ART_SUP_BRAND || 'TECDOC').trim();
  const article = String(row.ART_ARTICLE_NR || row.ART_PRODUCT_NAME || 'part').trim();
  return `tecdoc:${brand}:${article}`;
}

export function rankSearchResults(rows: TecdocRow[], article: string, brand: string): TecdocRow[] {
  const key = (value: unknown) =>
    String(value || '').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
  const score = (row: TecdocRow) =>
    key(row.ART_ARTICLE_NR) === key(article)
      ? brand && key(row.SUP_BRAND) !== key(brand)
        ? 1
        : 0
      : brand && key(row.SUP_BRAND) === key(brand)
        ? 2
        : 3;
  return [...rows].sort((a, b) => score(a) - score(b));
}

export function garageCarToTecdocSelection(car: GarageCar, cars: CarMake[]): TecdocSelection {
  const matchedMake = cars.find((c) => c.name.toUpperCase() === car.brand.toUpperCase());
  const mfaMatch = matchedMake?.path.match(/\/(?:car|make)\/(\d+)/);
  const msMatch = car.modelPath.match(/\/model\/(\d+)/);
  const genId = car.variantId && /^[1-9]\d{0,9}$/.test(car.variantId) ? car.variantId : '';
  const yearNum = Number(car.year);
  const year =
    yearNum >= 1900 && yearNum <= new Date().getFullYear() + 1 ? String(Math.floor(yearNum)) : '';

  return {
    type: 'PC',
    mfa_id: mfaMatch?.[1] || '',
    ms_id: msMatch?.[1] || '',
    gen_id: genId,
    str_id: '',
    year,
    q: '',
    brand: '',
    part: '',
    page: 1,
  };
}

const POPULAR_CATEGORY_PATTERNS = [
  /маслян\p{L}*\s+фильтр/iu,
  /воздушн\p{L}*\s+фильтр/iu,
  /фильтр\s+салона|салонн\p{L}*\s+фильтр/iu,
  /топливн\p{L}*\s+фильтр/iu,
  /тормозн\p{L}*\s+колодк/iu,
  /тормозн\p{L}*\s+диск/iu,
  /свеч\p{L}*\s+зажиган/iu,
  /аккумулятор/iu,
  /щетк\p{L}*\s+стеклоочист|стеклоочист/iu,
  /амортизатор/iu,
];

export function findQuickServiceCategories(rows: TecdocRow[], limit = 6): TecdocRow[] {
  const parentIds = new Set(rows.map((r) => String(r.PARENT_ID || '')).filter(Boolean));
  const leaves = rows.filter((r) => r.STR_ID && !parentIds.has(String(r.STR_ID)));
  if (!leaves.length) return [];

  const picked: TecdocRow[] = [];
  const seen = new Set<string>();

  for (const pattern of POPULAR_CATEGORY_PATTERNS) {
    const match = leaves.find(
      (r) => typeof r.NAME === 'string' && pattern.test(r.NAME) && !seen.has(String(r.STR_ID)),
    );
    if (match) {
      seen.add(String(match.STR_ID));
      picked.push(match);
      if (picked.length >= limit) return picked;
    }
  }

  for (const leaf of leaves) {
    const id = String(leaf.STR_ID);
    if (!seen.has(id)) {
      seen.add(id);
      picked.push(leaf);
      if (picked.length >= limit) break;
    }
  }

  return picked;
}

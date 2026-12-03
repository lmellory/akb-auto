import type {
  CarMake,
  CarModel,
  CartItem,
  CatalogFilters,
  EnrichedProduct,
  GarageCar,
} from '../types/akb';

export function normalizeSearchKey(value: string): string {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('ru')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

export interface QueryResult {
  items: EnrichedProduct[];
  total: number;
  pages: number;
  page: number;
  pageSize: number;
  availableBrands: string[];
}

export function filterCatalogProducts(
  products: EnrichedProduct[],
  filters: CatalogFilters = {},
): QueryResult {
  const words = String(filters.q || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(normalizeSearchKey)
    .filter(Boolean);

  // First narrow by category & query so brand dropdown reflects relevant brands
  const categoryMatched = products.filter((p) => {
    if (filters.category && !p.categories.includes(filters.category)) return false;
    if (words.length > 0) {
      const haystack = normalizeSearchKey(
        `${p.article} ${p.brand} ${p.name} ${p.displayTitle} ${p.specChips.join(' ')}`,
      );
      if (!words.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });

  const brandSet = new Set<string>();
  for (const p of categoryMatched) {
    if (p.brand) brandSet.add(p.brand);
  }
  const availableBrands = [...brandSet].sort((a, b) => a.localeCompare(b, 'ru'));

  const filtered = categoryMatched.filter((p) => {
    if (filters.brand && p.brand !== filters.brand) return false;

    if (filters.capacityBucket) {
      if (p.batterySpecs?.capacityBucket !== filters.capacityBucket) return false;
    }

    if (filters.polarity) {
      if (p.batterySpecs?.polarity !== filters.polarity) return false;
    }

    if (filters.technology) {
      if (filters.technology === 'AGM') {
        if (p.batterySpecs?.technology !== 'AGM' && p.batterySpecs?.technology !== 'EFB') {
          return false;
        }
      } else if (p.batterySpecs?.technology !== filters.technology) {
        return false;
      }
    }

    if (filters.oilGroup) {
      if (p.oilSpecs?.oilGroup !== filters.oilGroup) return false;
    }

    if (filters.oilVolume) {
      const target = Number(filters.oilVolume);
      if (p.oilSpecs?.volumeL !== target) return false;
    }

    return true;
  });

  const sort = filters.sort || 'default';
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'article') return a.article.localeCompare(b.article, 'ru');
    if (sort === 'brand') {
      return a.brand.localeCompare(b.brand, 'ru') || a.displayTitle.localeCompare(b.displayTitle, 'ru');
    }
    if (sort === 'capacity_asc') {
      const ca = a.batterySpecs?.capacityAh ?? 9999;
      const cb = b.batterySpecs?.capacityAh ?? 9999;
      return ca - cb || a.displayTitle.localeCompare(b.displayTitle, 'ru');
    }
    if (sort === 'capacity_desc') {
      const ca = a.batterySpecs?.capacityAh ?? -1;
      const cb = b.batterySpecs?.capacityAh ?? -1;
      return cb - ca || a.displayTitle.localeCompare(b.displayTitle, 'ru');
    }
    // Default: prioritize items with verified photos, mainstream car batteries (45-115 Ah) ahead of moto/specialty, then available
    const photoDiff = Number(Boolean(b.imageSrc)) - Number(Boolean(a.imageSrc));
    if (photoDiff !== 0) return photoDiff;
    if (filters.category === 'batteries') {
      const isMainstreamCar = (p: EnrichedProduct) => {
        const ah = p.batterySpecs?.capacityAh ?? 0;
        return ah >= 45 && ah <= 115 ? 1 : 0;
      };
      const carDiff = isMainstreamCar(b) - isMainstreamCar(a);
      if (carDiff !== 0) return carDiff;
    }
    const availDiff = Number(b.available) - Number(a.available);
    if (availDiff !== 0) return availDiff;
    return a.displayTitle.localeCompare(b.displayTitle, 'ru');
  });

  const requestedSize = Number(filters.pageSize);
  const pageSize = Number.isFinite(requestedSize) && requestedSize >= 1 ? Math.min(100, Math.floor(requestedSize)) : 24;
  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(filters.page) || 1)));

  return {
    items: sorted.slice((page - 1) * pageSize, page * pageSize),
    total,
    pages,
    page,
    pageSize,
    availableBrands,
  };
}

export function normalizeCartItems(raw: unknown, validIds: Set<string>): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, CartItem>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<CartItem>;
    const id = rec.id;
    const qty = Number(rec.quantity);
    if (typeof id !== 'string' || !Number.isFinite(qty) || qty < 1) continue;

    const isStoreItem = validIds.has(id);
    const custom = rec.custom;
    const isValidCustom =
      id.startsWith('tecdoc:') &&
      custom &&
      typeof custom === 'object' &&
      typeof custom.article === 'string' &&
      typeof custom.brand === 'string' &&
      typeof custom.name === 'string' &&
      custom.name.trim().length > 0;

    if (!isStoreItem && !isValidCustom) continue;

    const prev = map.get(id);
    const nextQty = Math.min(99, (prev?.quantity ?? 0) + Math.floor(qty));
    if (isValidCustom && custom) {
      map.set(id, {
        id,
        quantity: nextQty,
        custom: {
          id,
          article: custom.article.slice(0, 80),
          brand: custom.brand.slice(0, 80),
          name: custom.name.slice(0, 200),
          imageSrc:
            typeof custom.imageSrc === 'string' && custom.imageSrc.startsWith('https://')
              ? custom.imageSrc
              : null,
          tecdocId:
            typeof custom.tecdocId === 'string' && /^\d{1,12}$/.test(custom.tecdocId)
              ? custom.tecdocId
              : undefined,
        },
      });
    } else {
      map.set(id, { id, quantity: nextQty });
    }
  }
  return [...map.values()];
}

export function getModelYears(models: CarModel[], currentYear = new Date().getFullYear()): number[] {
  const years = new Set<number>();
  for (const m of models) {
    if (Array.isArray(m.availableYears) && m.availableYears.length > 0) {
      for (const y of m.availableYears) {
        if (y >= 1950 && y <= currentYear) years.add(y);
      }
      continue;
    }
    const matches = String(m.years || '').match(/\b(?:19|20)\d{2}\b/g);
    if (!matches?.length) continue;
    const start = Math.max(1950, Number(matches[0]));
    const end = Math.min(currentYear, Number(matches[1] || currentYear));
    for (let y = start; y <= end; y++) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

export function modelMatchesYear(model: CarModel, year: string): boolean {
  const num = Number(year);
  if (!num) return true;
  if (Array.isArray(model.availableYears) && model.availableYears.length > 0) {
    return model.availableYears.includes(num);
  }
  const matches = String(model.years || '').match(/\b(?:19|20)\d{2}\b/g);
  if (!matches?.length) return false;
  const start = Number(matches[0]);
  const end = Number(matches[1] || new Date().getFullYear());
  return num >= start && num <= end;
}

export function addCarToGarage(
  current: GarageCar[],
  car: GarageCar,
  maxItems = 4,
): GarageCar[] {
  const deduped = current.filter((item) => item.id !== car.id);
  return [car, ...deduped].slice(0, maxItems);
}

export function normalizeGarageList(raw: unknown, cars: CarMake[]): GarageCar[] {
  if (!Array.isArray(raw)) return [];
  const validBrands = new Map(cars.map((c) => [c.name, c]));
  const out: GarageCar[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<GarageCar>;
    if (!rec.brand || !rec.modelPath) continue;
    const make = validBrands.get(rec.brand);
    const model = make?.models.find((m) => m.path === rec.modelPath);
    if (!make || !model) continue;
    const year = rec.year && /^\d{4}$/.test(rec.year) ? rec.year : '';
    if (year && !modelMatchesYear(model, year)) continue;
    const id = `${make.name}|${model.path}|${year}${rec.variantId ? "|"+rec.variantId : ""}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      brand: make.name,
      modelName: model.name,
      modelPath: model.path,
      year,
      ...(typeof rec.variantId === "string" && /^\d+$/.test(rec.variantId) && typeof rec.variantName === "string" ? {variantId:rec.variantId,variantName:rec.variantName.slice(0,160)}:{}),
    });
    if (out.length === 4) break;
  }
  return out;
}

export function formatOrderListForMessenger(
  items: { product: EnrichedProduct; quantity: number }[],
  activeCar: GarageCar | null,
): string {
  const lines: string[] = ['Здравствуйте! Хочу уточнить цену и наличие в AKB (Тирасполь):'];
  if (activeCar) {
    lines.push(
      `Авто: ${activeCar.brand} ${activeCar.modelName}${activeCar.year ? ` (${activeCar.year})` : ''}${activeCar.variantName ? ' · '+activeCar.variantName : ''}`,
    );
  }
  lines.push('');
  items.forEach(({ product, quantity }, idx) => {
    lines.push(
      `${idx + 1}. ${product.displayTitle} [${product.brand}, арт. ${product.article}] — ${quantity} шт.`,
    );
  });
  return lines.join('\n');
}

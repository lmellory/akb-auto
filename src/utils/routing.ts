import type { ActiveRoute } from '../components/Header';
import type { CatalogDataset, CatalogFilters, EnrichedProduct } from '../types/akb';

export interface ParsedRoute {
  view: ActiveRoute;
  category: string;
  productId: string;
  articleSlug: string;
}

const ALLOWED_FILTER_VALUES: Record<string, string[]> = {
  sort: ['default', 'brand', 'article', 'capacity_asc', 'capacity_desc'],
  capacityBucket: ['moto', '45-55', '60-65', '70-80', '90-110', '120+'],
  polarity: ['direct', 'reverse'],
  technology: ['STD', 'AGM', 'EFB', 'GEL'],
  oilGroup: ['0W', '5W-30', '5W-40', '10W-40', 'trans', 'other'],
};

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  home: 'Автозапчасти в Тирасполе',
  catalog: 'Каталог',
  product: 'Товар',
  tecdoc: 'Моё авто',
  cart: 'Список деталей',
  contacts: 'Контакты',
  delivery: 'Доставка и оплата',
  account: 'Личный кабинет',
  article: 'О бренде',
  notfound: 'Страница не найдена',
};

export function parseHashRoute(hash: string): ParsedRoute {
  const clean = (hash || '#/').replace(/^#/, '').split('?')[0] || '/';
  const parts = clean.split('/').filter(Boolean);

  if (parts.length === 0) {
    return { view: 'home', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'account' || parts[0] === 'user') {
    return { view: 'account', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'catalog' || parts[0] === 'search') {
    const category =
      parts[0] === 'catalog'
        ? parts[1] === 'list'
          ? parts[2] || ''
          : parts[1] || ''
        : '';
    return { view: 'catalog', category, productId: '', articleSlug: '' };
  }
  if (parts[0] === 'product' && parts[1]) {
    return { view: 'product', category: '', productId: parts[1], articleSlug: '' };
  }
  if (parts[0] === 'tecdoc' || parts[0] === 'model') {
    return { view: 'tecdoc', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'cart') {
    return { view: 'cart', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'delivery') {
    return { view: 'delivery', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'contacts') {
    return { view: 'contacts', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'article' && parts[1]) {
    if (parts[1] === 'delivery') {
      return { view: 'delivery', category: '', productId: '', articleSlug: '' };
    }
    return { view: 'article', category: '', productId: '', articleSlug: parts[1] };
  }
  return { view: 'notfound', category: '', productId: '', articleSlug: '' };
}

export function initialHashFromLocation(
  loc: { hash: string; pathname: string; search: string } = window.location,
  baseUrl = import.meta.env?.BASE_URL || '/',
): string {
  if (loc.hash) return loc.hash;
  if ([baseUrl, `${baseUrl}index.html`].includes(loc.pathname)) {
    return '#/';
  }
  const params = new URLSearchParams(loc.search);
  params.delete('auth_error');
  const query = params.size ? `?${params.toString()}` : '';
  return `#${loc.pathname}${query}`;
}

export function resolvePageTitle(
  route: ParsedRoute,
  dataset: CatalogDataset | null,
  productMap: Map<string, EnrichedProduct>,
): string {
  if (route.view === 'catalog') {
    return `${dataset?.categories.find((c) => c.id === route.category)?.name || 'Каталог'} — AKB`;
  }
  if (route.view === 'product') {
    return `${productMap.get(route.productId)?.displayTitle || 'Товар не найден'} — AKB`;
  }
  if (route.view === 'article') {
    return `${dataset?.pages[`/article/${route.articleSlug}`]?.title || 'Бренд не найден'} — AKB`;
  }
  return `${ROUTE_TITLES[route.view] || 'AKB'} — AKB`;
}

export function readFilters(hash: string): CatalogFilters {
  const q = new URLSearchParams(hash.split('?')[1] || '');
  const result: Record<string, string | number> = {
    q: q.get('q') || '',
    brand: q.get('brand') || '',
    sort: 'default',
    capacityBucket: '',
    polarity: '',
    technology: '',
    oilGroup: '',
    oilVolume: '',
    page: 1,
  };
  for (const [key, values] of Object.entries(ALLOWED_FILTER_VALUES)) {
    const value = q.get(key);
    if (value && values.includes(value)) result[key] = value;
  }
  const page = Number(q.get('page'));
  if (Number.isFinite(page) && page >= 1) result.page = Math.floor(page);
  const volume = Number(q.get('oilVolume'));
  if (Number.isFinite(volume) && volume > 0) result.oilVolume = String(volume);
  return result as CatalogFilters;
}

export function catalogPath(category: string, filters: CatalogFilters): string {
  const q = new URLSearchParams();
  const keys = [
    'q',
    'brand',
    'sort',
    'capacityBucket',
    'polarity',
    'technology',
    'oilGroup',
    'oilVolume',
    'page',
  ] as const;

  for (const key of keys) {
    const value = filters[key];
    if (value && value !== 'default' && !(key === 'page' && value === 1)) {
      q.set(key, String(value));
    }
  }
  return `/catalog${category ? `/${encodeURIComponent(category)}` : ''}${q.size ? `?${q}` : ''}`;
}

import { assetUrl } from './utils/assetUrl';
import { catalogPath, readFilters } from './utils/routing';
import { partPhotos, tecdocPartCartId, type TecdocRow } from './utils/tecdoc';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type {
  BatteryTech,
  CapacityBucket,
  CartItem,
  CatalogDataset,
  CatalogFilters,
  EnrichedProduct,
  GarageCar,
  OrderHistoryEntry,
} from './types/akb';
import { enrichProduct } from './utils/productParser';
import {
  addCarToGarage,
  filterCatalogProducts,
  normalizeCartItems,
  normalizeGarageList,
  normalizeOrderHistory,
} from './utils/catalogFilter';
import { Header, type ActiveRoute } from './components/Header';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { ProductDetailView } from './components/ProductDetailView';
import { VehiclePickerView } from './components/VehiclePickerView';
import {
  CartDrawer,
  CartPageView,
  type HydratedCartLine,
} from './components/CartDrawerAndView';
import {
  BrandArticleView,
  ContactsView,
  DeliveryView,
} from './components/InfoViews';
import { AccountView, type AuthUser } from './components/AccountView';
import { CompareBarAndModal } from './components/CompareBarAndModal';

const CART_STORAGE_KEY = 'akb_redesign_cart_v1';
const GARAGE_STORAGE_KEY = 'akb_redesign_garage_v1';
const ORDERS_STORAGE_KEY = 'akb_redesign_orders_v1';
const OWNER_STORAGE_KEY = 'akb_active_owner_v1';

interface ParsedRoute {
  view: ActiveRoute;
  category: string;
  productId: string;
  articleSlug: string;
}

function parseHashRoute(hash: string): ParsedRoute {
  const clean = (hash || '#/').replace(/^#/, '').split('?')[0] || '/';
  const parts = clean.split('/').filter(Boolean);

  if (parts.length === 0) {
    return { view: 'home', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'account' || parts[0] === 'user') {
    return { view: 'account', category: '', productId: '', articleSlug: '' };
  }
  if (parts[0] === 'catalog' || parts[0] === 'search') {
    const category = parts[0] === 'catalog' ? (parts[1] === 'list' ? parts[2] || '' : parts[1] || '') : '';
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

function initialHashFromLocation(): string {
  if (window.location.hash) return window.location.hash;
  if ([import.meta.env.BASE_URL, `${import.meta.env.BASE_URL}index.html`].includes(window.location.pathname)) {
    return '#/';
  }
  const params = new URLSearchParams(window.location.search);
  params.delete('auth_error');
  const q = params.size ? `?${params.toString()}` : '';
  return `#${window.location.pathname}${q}`;
}

export default function App() {
  const [dataset, setDataset] = useState<CatalogDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [route, setRoute] = useState<ParsedRoute>(() => parseHashRoute(initialHashFromLocation()));
  const [filters, setFilters] = useState<CatalogFilters>(() => readFilters(initialHashFromLocation()));
  const [cart, setCart] = useState<CartItem[]>([]);
  const [garage, setGarage] = useState<GarageCar[]>([]);
  const [orders, setOrders] = useState<OrderHistoryEntry[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undoItem?: CartItem;
  } | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const cloudSyncedUserRef = useRef<string | null>(null);
  const [authError] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('auth_error');
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!authError) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('auth_error')) {
        url.searchParams.delete('auth_error');
        const nextUrl = `${url.pathname}${url.search}${url.hash || '#/account'}`;
        window.history.replaceState(null, '', nextUrl);
      }
    } catch {
      // ignore history errors
    }
  }, [authError]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/google?action=session', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!active) return;
        setAuthUser(data.authenticated ? data.user : null);
        setAuthConfigured(data.configured !== false);
      })
      .catch(() => {
        if (active) setAuthConfigured(false);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/google?action=logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } finally {
      setAuthUser(null);
      setCloudSyncEnabled(false);
      cloudSyncedUserRef.current = null;
      setCart([]);
      setGarage([]);
      setOrders([]);
      try {
        localStorage.removeItem(CART_STORAGE_KEY);
        localStorage.removeItem(GARAGE_STORAGE_KEY);
        localStorage.removeItem(ORDERS_STORAGE_KEY);
        localStorage.removeItem(OWNER_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch(assetUrl('akb/catalog.json'));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: CatalogDataset = await res.json();
      const media = Object.fromEntries(Object.entries(json.media || {}).map(([id, src]) => [id, assetUrl(src)]));
      setDataset({ ...json, media });

      // Hydrate persisted cart & garage against real catalog IDs
      const validIds = new Set(json.products.map((p) => p.id));
      try {
        const rawCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
        setCart(normalizeCartItems(rawCart, validIds));
      } catch {
        setCart([]);
      }
      try {
        const rawGarage = JSON.parse(localStorage.getItem(GARAGE_STORAGE_KEY) || '[]');
        setGarage(normalizeGarageList(rawGarage, json.cars));
      } catch {
        setGarage([]);
      }
      try {
        const rawOrders = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]');
        setOrders(normalizeOrderHistory(rawOrders));
      } catch {
        setOrders([]);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Не удалось загрузить каталог товаров.',
      );
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onHashChange = () => {
      const nextRoute=parseHashRoute(window.location.hash || ([import.meta.env.BASE_URL,import.meta.env.BASE_URL+'index.html'].includes(window.location.pathname)?'#/':'#'+window.location.pathname));
      setRoute(nextRoute);
      if(nextRoute.view==='catalog')setFilters(readFilters(window.location.hash));
      setCartDrawerOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!dataset) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota issues
    }
  }, [cart, dataset]);

  useEffect(() => {
    if (!dataset) return;
    try {
      localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(garage));
    } catch {
      // ignore
    }
  }, [garage, dataset]);

  useEffect(() => {
    if (!dataset) return;
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders, dataset]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Clear orphaned account-owned PII if a previous signed-in session expired
  useEffect(() => {
    if (authLoading || authUser) return;
    try {
      if (localStorage.getItem(OWNER_STORAGE_KEY)) {
        setCart([]);
        setGarage([]);
        setOrders([]);
        localStorage.removeItem(CART_STORAGE_KEY);
        localStorage.removeItem(GARAGE_STORAGE_KEY);
        localStorage.removeItem(ORDERS_STORAGE_KEY);
        localStorage.removeItem(OWNER_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [authLoading, authUser]);

  // Hydrate and merge cloud profile (garage, cart & orders) when signed in with Google
  useEffect(() => {
    if (!dataset || !authUser?.sub) return;
    if (cloudSyncedUserRef.current === authUser.sub) return;
    let active = true;
    const validIds = new Set(dataset.products.map((p) => p.id));
    let sameOrGuest = true;
    try {
      const prevOwner = localStorage.getItem(OWNER_STORAGE_KEY);
      sameOrGuest = !prevOwner || prevOwner === authUser.sub;
    } catch {
      sameOrGuest = true;
    }

    fetch('/api/profile', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json().catch(() => null);
      })
      .then((data) => {
        if (!active || !data?.enabled || !data?.authenticated) {
          if (active) setCloudSyncEnabled(false);
          return;
        }
        cloudSyncedUserRef.current = authUser.sub;
        try {
          localStorage.setItem(OWNER_STORAGE_KEY, authUser.sub);
        } catch {
          // ignore
        }
        setCloudSyncEnabled(true);
        const cloudGarage = Array.isArray(data.garage) ? data.garage : [];
        const cloudCart = Array.isArray(data.cart) ? data.cart : [];
        const cloudOrders = normalizeOrderHistory(data.orders);

        if (!sameOrGuest) {
          setGarage(normalizeGarageList(cloudGarage, dataset.cars));
          setCart(normalizeCartItems(cloudCart, validIds));
          setOrders(cloudOrders);
          return;
        }

        if (cloudGarage.length > 0) {
          setGarage((prev) => normalizeGarageList([...prev, ...cloudGarage], dataset.cars));
        }
        if (cloudCart.length > 0) {
          setCart((prev) => {
            const seen = new Set(prev.map((i) => i.id));
            const merged = [...prev, ...cloudCart.filter((i: CartItem) => !seen.has(i.id))];
            return normalizeCartItems(merged, validIds);
          });
        }
        if (cloudOrders.length > 0) {
          setOrders((prev) => {
            const seen = new Set(prev.map((o) => o.id));
            return [...prev, ...cloudOrders.filter((o: OrderHistoryEntry) => !seen.has(o.id))]
              .sort((a, b) => b.createdAt - a.createdAt)
              .slice(0, 20);
          });
        }
      })
      .catch(() => {
        if (active) setCloudSyncEnabled(false);
      });

    return () => {
      active = false;
    };
  }, [dataset, authUser]);

  // Persist garage, cart & order history changes to cloud profile
  useEffect(() => {
    if (!dataset || !authUser?.sub || !cloudSyncEnabled) return;
    if (cloudSyncedUserRef.current !== authUser.sub) return;
    const timer = setTimeout(() => {
      fetch('/api/profile', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ garage, cart, orders }),
      }).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [garage, cart, orders, dataset, authUser, cloudSyncEnabled]);

  const enrichedProducts = useMemo<EnrichedProduct[]>(() => {
    if (!dataset) return [];
    return dataset.products.map((raw) => enrichProduct(raw, dataset.media));
  }, [dataset]);

  const productMap = useMemo(() => {
    const map = new Map<string, EnrichedProduct>();
    for (const p of enrichedProducts) map.set(p.id, p);
    return map;
  }, [enrichedProducts]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of enrichedProducts) {
      for (const c of p.categories) {
        counts[c] = (counts[c] ?? 0) + 1;
      }
    }
    return counts;
  }, [enrichedProducts]);

  // Curate 4 diverse verified-photo batteries for homepage showcase
  const featuredBatteries = useMemo(() => {
    const batteries = enrichedProducts.filter(
      (p) =>
        p.categories.includes('batteries') &&
        Boolean(p.imageSrc) &&
        (p.batterySpecs?.capacityAh ?? 0) >= 45,
    );
    const preferredArticles = ['0092S50130', '0092S5A150', '560410054', '0092S40210'];
    const picked: EnrichedProduct[] = [];
    for (const art of preferredArticles) {
      const match = batteries.find((b) => b.article === art);
      if (match) picked.push(match);
    }
    for (const b of batteries) {
      if (picked.length >= 4) break;
      if (!picked.some((x) => x.id === b.id)) picked.push(b);
    }
    return picked.slice(0, 4);
  }, [enrichedProducts]);

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cart) map[item.id] = item.quantity;
    return map;
  }, [cart]);

  const cartTotalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const hydratedCart = useMemo<HydratedCartLine[]>(() => {
    const lines: HydratedCartLine[] = [];
    for (const item of cart) {
      const product = productMap.get(item.id);
      if (product) {
        lines.push({ product, quantity: item.quantity });
        continue;
      }
      if (item.custom) {
        lines.push({
          product: {
            id: item.id,
            article: item.custom.article,
            brand: item.custom.brand,
            name: item.custom.name,
            displayTitle: `${item.custom.brand} — ${item.custom.name}`,
            quantity: '',
            available: true,
            categories: [],
            price: null,
            imageSrc: item.custom.imageSrc ?? null,
            batterySpecs: null,
            oilSpecs: null,
            specChips: ['Под заказ · TecDoc'],
            sourcePath: item.custom.tecdocId
              ? `/tecdoc?part=${item.custom.tecdocId}`
              : `/tecdoc?q=${encodeURIComponent(item.custom.article)}`,
          },
          quantity: item.quantity,
        });
      }
    }
    return lines;
  }, [cart, productMap]);

  const navigate = useCallback((hashPath: string) => {
    const normalized = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
    if (window.location.hash === `#${normalized}`) {
      setRoute(parseHashRoute(`#${normalized}`));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.location.hash = `#${normalized}`;
    }
  }, []);

  const applyCatalog = useCallback((category: string, next: CatalogFilters) => {
    setFilters(next);navigate(catalogPath(category,next));
  },[navigate]);
  const handleSearchSubmit = useCallback((q:string)=>applyCatalog('',{...readFilters(''),q,page:1}),[applyCatalog]);
  const handleSelectCategory = useCallback((category:string)=>applyCatalog(category,readFilters('')),[applyCatalog]);
  const handleQuickBatteryFilter = useCallback((params:{capacityBucket?:string;technology?:string})=>applyCatalog('batteries',{...readFilters(''),...params} as CatalogFilters),[applyCatalog]);
  const handleResetFilters = useCallback(()=>applyCatalog(route.category,readFilters('')),[applyCatalog,route.category]);
  const handleAddToCartWithQty = useCallback((product: EnrichedProduct, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: Math.min(99, item.quantity + qty) }
            : item,
        );
      }
      return [...prev, { id: product.id, quantity: Math.min(99, qty) }];
    });
    setToast({ message: `Добавлено в список: ${product.displayTitle}` });
  }, []);

  const handleAddToCart = useCallback(
    (product: EnrichedProduct) => handleAddToCartWithQty(product, 1),
    [handleAddToCartWithQty],
  );

  const handleAddTecdocPart = useCallback((part: TecdocRow) => {
    const id = tecdocPartCartId(part);
    const brand = String(part.SUP_BRAND || part.ART_SUP_BRAND || 'TecDoc').trim();
    const article = String(part.ART_ARTICLE_NR || '').trim();
    const name = String(part.ART_PRODUCT_NAME || article || 'Запчасть').trim();
    const imageSrc = partPhotos(part)[0] ?? null;
    const tecdocId = part.ART_ID ? String(part.ART_ID) : undefined;

    setCart((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (existing) {
        return prev.map((item) =>
          item.id === id ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item,
        );
      }
      return [
        ...prev,
        {
          id,
          quantity: 1,
          custom: { id, article, brand, name, imageSrc, tecdocId },
        },
      ];
    });
    setToast({ message: `Добавлено в список: ${brand} ${article || name}` });
  }, []);

  const handleUpdateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) => {
      const target = prev.find((i) => i.id === id);
      if (!target) return prev;
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((i) => i.id !== id);
      }
      return prev.map((i) =>
        i.id === id ? { ...i, quantity: Math.min(99, nextQty) } : i,
      );
    });
  }, []);

  const handleRemoveCartItem = useCallback(
    (id: string) => {
      const existing = cart.find((i) => i.id === id);
      const product = productMap.get(id);
      setCart((prev) => prev.filter((i) => i.id !== id));
      if (existing) {
        setToast({
          message: `Удалено: ${product?.displayTitle || existing.custom?.name || 'позиция'}`,
          undoItem: existing,
        });
      }
    },
    [cart, productMap],
  );

  const handleUndoRemove = useCallback(() => {
    if (!toast?.undoItem) return;
    const itemToRestore = toast.undoItem;
    setCart((prev) => {
      return normalizeCartItems([...prev,itemToRestore],new Set(productMap.keys()));
    });
    setToast(null);
  }, [toast, productMap]);

  const handleSaveCar = useCallback((car: GarageCar) => {
    setGarage((prev) => addCarToGarage(prev, car));
    setToast({ message: `Автомобиль сохранён: ${car.brand} ${car.modelName}` });
  }, []);

  const handleRemoveCar = useCallback((id: string) => {
    setGarage((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleSelectActiveCar = useCallback((car: GarageCar) => {
    setGarage((prev) => addCarToGarage(prev, car));
    setToast({ message: `Активное авто: ${car.brand} ${car.modelName}` });
  }, []);

  const handleSaveOrder = useCallback((order: OrderHistoryEntry) => {
    setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)].slice(0, 20));
    setToast({ message: `Заявка ${order.id} сохранена в историю` });
  }, []);

  const handleRepeatOrder = useCallback(
    (order: OrderHistoryEntry) => {
      const validIds = new Set(productMap.keys());
      const restoredItems: CartItem[] = order.items.map((it) =>
        it.id.startsWith('tecdoc:')
          ? {
              id: it.id,
              quantity: it.quantity,
              custom: {
                id: it.id,
                brand: it.brand,
                article: it.article,
                name: it.name,
                imageSrc: it.imageSrc ?? null,
                tecdocId: it.tecdocId,
              },
            }
          : { id: it.id, quantity: it.quantity },
      );
      setCart((prev) => normalizeCartItems([...prev, ...restoredItems], validIds));
      setCartDrawerOpen(true);
      setToast({ message: `Позиции из заявки ${order.id} добавлены в список` });
    },
    [productMap],
  );

  const handleToggleCompare = useCallback((product: EnrichedProduct) => {
    setCompareIds((prev) => {
      if (prev.includes(product.id)) {
        return prev.filter((id) => id !== product.id);
      }
      if (prev.length >= 3) {
        setToast({ message: 'Можно сравнить до 3 моделей одновременно' });
        return prev;
      }
      return [...prev, product.id];
    });
  }, []);

  const compareProducts = useMemo(
    () =>
      compareIds
        .map((id) => productMap.get(id))
        .filter((p): p is EnrichedProduct => Boolean(p)),
    [compareIds, productMap],
  );

  const handleFilterBrandFromArticle = useCallback((brand:string)=>applyCatalog('',{...readFilters(''),brand}),[applyCatalog]);

  const catalogResult = useMemo(
    () =>
      filterCatalogProducts(enrichedProducts, {
        ...filters,
        category: route.category || undefined,
      }),
    [enrichedProducts, filters, route.category],
  );

  useEffect(()=>{
    const title=route.view==='catalog'?(dataset?.categories.find(c=>c.id===route.category)?.name||'Каталог'):route.view==='product'?(productMap.get(route.productId)?.displayTitle||'Товар не найден'):route.view==='article'?(dataset?.pages['/article/'+route.articleSlug]?.title||'Бренд не найден'):({home:'Автозапчасти в Тирасполе',tecdoc:'Моё авто',cart:'Список деталей',contacts:'Контакты',delivery:'Доставка и оплата',account:'Личный кабинет',notfound:'Страница не найдена'}[route.view]||'AKB');
    document.title=title+' — AKB';
  },[route,dataset,productMap]);

  const activeProduct =
    route.view === 'product' ? productMap.get(route.productId) ?? null : null;

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    const cat = activeProduct.categories[0];
    return enrichedProducts
      .filter(
        (p) =>
          p.id !== activeProduct.id &&
          (!cat || p.categories.includes(cat)) &&
          Boolean(p.imageSrc),
      )
      .slice(0, 4);
  }, [activeProduct, enrichedProducts]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111318]">
      <a
        href="#main-content"
        onClick={(event) => { event.preventDefault(); document.getElementById("main-content")?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#111318] focus:text-white focus:text-sm"
      >
        Перейти к содержимому
      </a>

      <Header
        activeRoute={route.view}
        activeCategory={route.category}
        searchQuery={filters.q || ''}
        cartCount={cartTotalCount}
        garageCount={garage.length}
        garage={garage}
        cars={dataset?.cars ?? []}
        authUser={authUser}
        onNavigate={navigate}
        onSearchSubmit={handleSearchSubmit}
        onOpenCartDrawer={() => setCartDrawerOpen(true)}
        onSelectActiveCar={handleSelectActiveCar}
      />

      <main id="main-content" tabIndex={-1} className="flex-1">
        {loadError ? (
          <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
            <h1 className="font-display text-3xl font-bold text-[#111318]">
              Не удалось загрузить каталог
            </h1>
            <p className="text-sm text-slate-500">{loadError}</p>
            <button
              type="button"
              onClick={loadCatalog}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-[#111318] text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Повторить</span>
            </button>
          </div>
        ) : !dataset ? (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 space-y-8 animate-pulse">
            <div className="h-[360px] rounded-2xl bg-slate-200/80" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="h-64 rounded-xl bg-slate-200/70" />
              <div className="h-64 rounded-xl bg-slate-200/70" />
              <div className="h-64 rounded-xl bg-slate-200/70" />
            </div>
          </div>
        ) : route.view === 'home' ? (
          <HomeView
            categories={dataset.categories}
            categoryCounts={categoryCounts}
            featuredBatteries={featuredBatteries}
            cartQuantities={cartQuantities}
            onNavigate={navigate}
            onQuickBatteryFilter={handleQuickBatteryFilter}
            onAddToCart={handleAddToCart}
          />
        ) : route.view === 'catalog' ? (
          <CatalogView
            categories={dataset.categories}
            categoryCounts={categoryCounts}
            totalAllCount={enrichedProducts.length}
            activeCategory={route.category}
            filters={filters}
            queryResult={catalogResult}
            cartQuantities={cartQuantities}
            compareIds={compareIds}
            activeCar={garage[0] ?? null}
            garage={garage}
            cars={dataset.cars}
            onUpdateFilters={(patch) =>
              applyCatalog(route.category,{...filters,...patch,page:patch.page ?? 1})
            }
            onResetFilters={handleResetFilters}
            onSelectCategory={handleSelectCategory}
            onAddToCart={handleAddToCart}
            onAddTecdocPart={handleAddTecdocPart}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
          />
        ) : route.view === 'product' && activeProduct ? (
          <ProductDetailView
            product={activeProduct}
            categories={dataset.categories}
            relatedProducts={relatedProducts}
            cartQuantities={cartQuantities}
            onAddToCartWithQty={handleAddToCartWithQty}
            onAddToCart={handleAddToCart}
            onNavigate={navigate}
          />
        ) : route.view === 'tecdoc' ? (
          <VehiclePickerView
            cars={dataset.cars}
            garage={garage}
            cartQuantities={cartQuantities}
            onSaveCar={handleSaveCar}
            onRemoveCar={handleRemoveCar}
            onAddTecdocPart={handleAddTecdocPart}
            onNavigate={navigate}
          />
        ) : route.view === 'cart' ? (
          <CartPageView
            lines={hydratedCart}
            activeCar={garage[0] ?? null}
            onUpdateQty={handleUpdateCartQty}
            onRemove={handleRemoveCartItem}
            onClearCart={() => setCart([])}
            onSaveOrder={handleSaveOrder}
            onNavigate={navigate}
          />
        ) : route.view === 'delivery' ? (
          <DeliveryView onNavigate={navigate} />
        ) : route.view === 'contacts' ? (
          <ContactsView />
        ) : route.view === 'article' ? (
          <BrandArticleView
            article={dataset.pages[`/article/${route.articleSlug}`] ?? null}
            slug={route.articleSlug}
            onNavigate={navigate}
            onFilterBrand={handleFilterBrandFromArticle}
          />
        ) : route.view === 'account' ? (
          <AccountView
            user={authUser}
            loading={authLoading}
            configured={authConfigured}
            cloudSyncEnabled={cloudSyncEnabled}
            authError={authError}
            garage={garage}
            cars={dataset.cars}
            orders={orders}
            cartCount={cartTotalCount}
            onRepeatOrder={handleRepeatOrder}
            onLogout={handleLogout}
            onNavigate={navigate}
          />
        ) : (
          <section className="max-w-xl mx-auto p-8 space-y-4"><h1 className="text-3xl font-bold">Страница не найдена</h1><p>Проверьте адрес или откройте каталог.</p><button className="akb-button" onClick={()=>navigate('/catalog')}>Перейти в каталог</button></section>
        )}
      </main>

      <Footer onNavigate={navigate} />

      <CartDrawer
        open={cartDrawerOpen}
        lines={hydratedCart}
        activeCar={garage[0] ?? null}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onSaveOrder={handleSaveOrder}
        onNavigate={navigate}
        onCloseDrawer={() => setCartDrawerOpen(false)}
      />

      <CompareBarAndModal
        products={compareProducts}
        cartQuantities={cartQuantities}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => setCompareIds([])}
        onAddToCart={handleAddToCart}
        onOpenProduct={(id) => navigate(`/product/${id}`)}
      />

      {/* Clean non-intrusive toast with Undo support */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-50 bg-[#111318] text-white px-4 py-3 rounded-xl shadow-lg border border-white/10 flex items-center gap-3 text-sm max-w-sm"
        >
          <span className="truncate">{toast.message}</span>
          {toast.undoItem && (
            <button
              type="button"
              onClick={handleUndoRemove}
              className="text-xs font-semibold text-[#FF4D6D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Отменить
            </button>
          )}
        </div>
      )}
    </div>
  );
}

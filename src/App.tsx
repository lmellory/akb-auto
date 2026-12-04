import { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AccountView } from './components/AccountView';
import { CartDrawer, CartPageView, type HydratedCartLine } from './components/CartDrawerAndView';
import { CatalogView } from './components/CatalogView';
import { CompareBarAndModal } from './components/CompareBarAndModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { BrandArticleView, ContactsView, DeliveryView } from './components/InfoViews';
import { ProductDetailView } from './components/ProductDetailView';
import { VehiclePickerView } from './components/VehiclePickerView';
import { useAuthSession } from './hooks/useAuthSession';
import { useProfileStore } from './hooks/useProfileStore';
import type { CartItem, CatalogDataset, CatalogFilters, EnrichedProduct } from './types/akb';
import { assetUrl } from './utils/assetUrl';
import { filterCatalogProducts } from './utils/catalogFilter';
import { enrichProduct } from './utils/productParser';
import {
  catalogPath,
  initialHashFromLocation,
  parseHashRoute,
  readFilters,
  resolvePageTitle,
  type ParsedRoute,
} from './utils/routing';

export default function App() {
  const [dataset, setDataset] = useState<CatalogDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [route, setRoute] = useState<ParsedRoute>(() => parseHashRoute(initialHashFromLocation()));
  const [filters, setFilters] = useState<CatalogFilters>(() => readFilters(initialHashFromLocation()));
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; undoItem?: CartItem } | null>(null);

  const enrichedProducts = useMemo<EnrichedProduct[]>(() => {
    if (!dataset) return [];
    return dataset.products.map((raw) => enrichProduct(raw, dataset.media));
  }, [dataset]);

  const productMap = useMemo(() => {
    const map = new Map<string, EnrichedProduct>();
    for (const p of enrichedProducts) map.set(p.id, p);
    return map;
  }, [enrichedProducts]);

  const openCartDrawer = useCallback(() => setCartDrawerOpen(true), []);

  const auth = useAuthSession();

  const store = useProfileStore({
    dataset,
    productMap,
    authUser: auth.authUser,
    authLoading: auth.authLoading,
    onNotify: setToast,
    onOpenCartDrawer: openCartDrawer,
  });

  const handleLogout = useCallback(async () => {
    await auth.handleLogout();
    store.resetOnLogout();
  }, [auth.handleLogout, store.resetOnLogout]);

  const loadCatalog = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch(assetUrl('akb/catalog.json'));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: CatalogDataset = await res.json();
      const media = Object.fromEntries(
        Object.entries(json.media || {}).map(([id, src]) => [id, assetUrl(src)]),
      );
      setDataset({ ...json, media });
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
      const nextHash = initialHashFromLocation();
      const nextRoute = parseHashRoute(nextHash);
      setRoute(nextRoute);
      if (nextRoute.view === 'catalog') {
        setFilters(readFilters(window.location.hash));
      }
      setCartDrawerOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.title = resolvePageTitle(route, dataset, productMap);
  }, [route, dataset, productMap]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of enrichedProducts) {
      for (const c of p.categories) counts[c] = (counts[c] ?? 0) + 1;
    }
    return counts;
  }, [enrichedProducts]);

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
    for (const item of store.cart) map[item.id] = item.quantity;
    return map;
  }, [store.cart]);

  const cartTotalCount = useMemo(
    () => store.cart.reduce((sum, item) => sum + item.quantity, 0),
    [store.cart],
  );

  const hydratedCart = useMemo<HydratedCartLine[]>(() => {
    const lines: HydratedCartLine[] = [];
    for (const item of store.cart) {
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
  }, [store.cart, productMap]);

  const navigate = useCallback((hashPath: string) => {
    const normalized = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
    if (window.location.hash === `#${normalized}`) {
      setRoute(parseHashRoute(`#${normalized}`));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.location.hash = `#${normalized}`;
    }
  }, []);

  const applyCatalog = useCallback(
    (category: string, next: CatalogFilters) => {
      setFilters(next);
      navigate(catalogPath(category, next));
    },
    [navigate],
  );

  const handleSearchSubmit = useCallback(
    (q: string) => applyCatalog('', { ...readFilters(''), q, page: 1 }),
    [applyCatalog],
  );
  const handleSelectCategory = useCallback(
    (category: string) => applyCatalog(category, readFilters('')),
    [applyCatalog],
  );
  const handleQuickBatteryFilter = useCallback(
    (params: { capacityBucket?: string; technology?: string }) =>
      applyCatalog('batteries', { ...readFilters(''), ...params } as CatalogFilters),
    [applyCatalog],
  );
  const handleResetFilters = useCallback(
    () => applyCatalog(route.category, readFilters('')),
    [applyCatalog, route.category],
  );
  const handleFilterBrandFromArticle = useCallback(
    (brand: string) => applyCatalog('', { ...readFilters(''), brand }),
    [applyCatalog],
  );

  const handleUndoRemove = useCallback(() => {
    if (!toast?.undoItem) return;
    store.handleRestoreCartItem(toast.undoItem);
    setToast(null);
  }, [toast, store.handleRestoreCartItem]);

  const handleToggleCompare = useCallback((product: EnrichedProduct) => {
    setCompareIds((prev) => {
      if (prev.includes(product.id)) return prev.filter((id) => id !== product.id);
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

  const catalogResult = useMemo(
    () =>
      filterCatalogProducts(enrichedProducts, {
        ...filters,
        category: route.category || undefined,
      }),
    [enrichedProducts, filters, route.category],
  );

  const activeProduct = route.view === 'product' ? productMap.get(route.productId) ?? null : null;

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
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#111318] focus:text-white focus:text-sm"
      >
        Перейти к содержимому
      </a>

      <Header
        activeRoute={route.view}
        activeCategory={route.category}
        searchQuery={filters.q || ''}
        cartCount={cartTotalCount}
        garageCount={store.garage.length}
        garage={store.garage}
        cars={dataset?.cars ?? []}
        authUser={auth.authUser}
        onNavigate={navigate}
        onSearchSubmit={handleSearchSubmit}
        onOpenCartDrawer={openCartDrawer}
        onSelectActiveCar={store.handleSelectActiveCar}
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
            onAddToCart={store.handleAddToCart}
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
            activeCar={store.garage[0] ?? null}
            garage={store.garage}
            cars={dataset.cars}
            onUpdateFilters={(patch) =>
              applyCatalog(route.category, { ...filters, ...patch, page: patch.page ?? 1 })
            }
            onResetFilters={handleResetFilters}
            onSelectCategory={handleSelectCategory}
            onAddToCart={store.handleAddToCart}
            onAddTecdocPart={store.handleAddTecdocPart}
            onToggleCompare={handleToggleCompare}
            onNavigate={navigate}
          />
        ) : route.view === 'product' && activeProduct ? (
          <ProductDetailView
            product={activeProduct}
            categories={dataset.categories}
            relatedProducts={relatedProducts}
            cartQuantities={cartQuantities}
            onAddToCartWithQty={store.handleAddToCartWithQty}
            onAddToCart={store.handleAddToCart}
            onNavigate={navigate}
          />
        ) : route.view === 'tecdoc' ? (
          <VehiclePickerView
            cars={dataset.cars}
            garage={store.garage}
            cartQuantities={cartQuantities}
            onSaveCar={store.handleSaveCar}
            onRemoveCar={store.handleRemoveCar}
            onAddTecdocPart={store.handleAddTecdocPart}
            onNavigate={navigate}
          />
        ) : route.view === 'cart' ? (
          <CartPageView
            lines={hydratedCart}
            activeCar={store.garage[0] ?? null}
            defaultCustomerName={auth.authUser?.name ?? ''}
            onUpdateQty={store.handleUpdateCartQty}
            onRemove={store.handleRemoveCartItem}
            onClearCart={store.clearCart}
            onSaveOrder={store.handleSaveOrder}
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
            user={auth.authUser}
            loading={auth.authLoading}
            configured={auth.authConfigured}
            cloudSyncEnabled={store.cloudSyncEnabled}
            syncStatus={store.syncStatus}
            syncError={store.syncError}
            onRetrySync={store.retryCloudSync}
            onAcceptCloudProfile={store.resolveConflictUseCloud}
            authError={auth.authError}
            garage={store.garage}
            cars={dataset.cars}
            orders={store.orders}
            cartCount={cartTotalCount}
            onRepeatOrder={store.handleRepeatOrder}
            onLogout={handleLogout}
            onNavigate={navigate}
          />
        ) : (
          <section className="max-w-xl mx-auto p-8 space-y-4">
            <h1 className="text-3xl font-bold">Страница не найдена</h1>
            <p>Проверьте адрес или откройте каталог.</p>
            <button type="button" className="akb-button" onClick={() => navigate('/catalog')}>
              Перейти в каталог
            </button>
          </section>
        )}
      </main>

      <Footer onNavigate={navigate} />

      <CartDrawer
        open={cartDrawerOpen}
        lines={hydratedCart}
        activeCar={store.garage[0] ?? null}
        defaultCustomerName={auth.authUser?.name ?? ''}
        onUpdateQty={store.handleUpdateCartQty}
        onRemove={store.handleRemoveCartItem}
        onClearCart={store.clearCart}
        onSaveOrder={store.handleSaveOrder}
        onNavigate={navigate}
        onCloseDrawer={() => setCartDrawerOpen(false)}
      />

      <CompareBarAndModal
        products={compareProducts}
        cartQuantities={cartQuantities}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => setCompareIds([])}
        onAddToCart={store.handleAddToCart}
        onOpenProduct={(id) => navigate(`/product/${id}`)}
      />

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

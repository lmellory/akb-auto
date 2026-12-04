import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthUser } from '../components/AccountView';
import type {
  CartItem,
  CatalogDataset,
  EnrichedProduct,
  GarageCar,
  OrderHistoryEntry,
} from '../types/akb';
import {
  addCarToGarage,
  normalizeCartItems,
  normalizeGarageList,
  normalizeOrderHistory,
} from '../utils/catalogFilter';
import { partPhotos, tecdocPartCartId, type TecdocRow } from '../utils/tecdoc';

const CART_STORAGE_KEY = 'akb_redesign_cart_v1';
const GARAGE_STORAGE_KEY = 'akb_redesign_garage_v1';
const ORDERS_STORAGE_KEY = 'akb_redesign_orders_v1';
const OWNER_STORAGE_KEY = 'akb_active_owner_v1';

interface UseProfileStoreArgs {
  dataset: CatalogDataset | null;
  productMap: Map<string, EnrichedProduct>;
  authUser: AuthUser | null;
  authLoading: boolean;
  onNotify: (toast: { message: string; undoItem?: CartItem }) => void;
  onOpenCartDrawer: () => void;
}

function clearLocalProfileStorage() {
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem(GARAGE_STORAGE_KEY);
    localStorage.removeItem(ORDERS_STORAGE_KEY);
    localStorage.removeItem(OWNER_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function useProfileStore({
  dataset,
  productMap,
  authUser,
  authLoading,
  onNotify,
  onOpenCartDrawer,
}: UseProfileStoreArgs) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [garage, setGarage] = useState<GarageCar[]>([]);
  const [orders, setOrders] = useState<OrderHistoryEntry[]>([]);
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(false);
  const cloudSyncedUserRef = useRef<string | null>(null);
  const hydratedDatasetRef = useRef<CatalogDataset | null>(null);

  // Hydrate validated state from localStorage once catalog dataset loads
  useEffect(() => {
    if (!dataset || hydratedDatasetRef.current === dataset) return;
    hydratedDatasetRef.current = dataset;
    const validIds = new Set(dataset.products.map((p) => p.id));

    try {
      setCart(normalizeCartItems(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]'), validIds));
    } catch {
      setCart([]);
    }
    try {
      setGarage(normalizeGarageList(JSON.parse(localStorage.getItem(GARAGE_STORAGE_KEY) || '[]'), dataset.cars));
    } catch {
      setGarage([]);
    }
    try {
      setOrders(normalizeOrderHistory(JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]')));
    } catch {
      setOrders([]);
    }
  }, [dataset]);

  // Persist local changes once catalog is initialized
  useEffect(() => {
    if (!dataset) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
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

  // Clear orphaned account-owned PII when an expired/revoked session is no longer authenticated
  useEffect(() => {
    if (authLoading || authUser) return;
    try {
      if (localStorage.getItem(OWNER_STORAGE_KEY)) {
        setCart([]);
        setGarage([]);
        setOrders([]);
        clearLocalProfileStorage();
      }
    } catch {
      // ignore storage errors
    }
  }, [authLoading, authUser]);

  // Hydrate & merge cloud profile when authenticated with Google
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
      .then(async (res) => (res.ok ? res.json().catch(() => null) : null))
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

  // Debounced cloud sync to Upstash Redis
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

  const resetOnLogout = useCallback(() => {
    setCloudSyncEnabled(false);
    cloudSyncedUserRef.current = null;
    setCart([]);
    setGarage([]);
    setOrders([]);
    clearLocalProfileStorage();
  }, []);

  const handleAddToCartWithQty = useCallback(
    (product: EnrichedProduct, qty = 1) => {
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
      onNotify({ message: `Добавлено в список: ${product.displayTitle}` });
    },
    [onNotify],
  );

  const handleAddToCart = useCallback(
    (product: EnrichedProduct) => handleAddToCartWithQty(product, 1),
    [handleAddToCartWithQty],
  );

  const handleAddTecdocPart = useCallback(
    (part: TecdocRow) => {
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
          { id, quantity: 1, custom: { id, article, brand, name, imageSrc, tecdocId } },
        ];
      });
      onNotify({ message: `Добавлено в список: ${brand} ${article || name}` });
    },
    [onNotify],
  );

  const handleUpdateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) => {
      const target = prev.find((i) => i.id === id);
      if (!target) return prev;
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) return prev.filter((i) => i.id !== id);
      return prev.map((i) => (i.id === id ? { ...i, quantity: Math.min(99, nextQty) } : i));
    });
  }, []);

  const handleRemoveCartItem = useCallback(
    (id: string) => {
      const existing = cart.find((i) => i.id === id);
      const product = productMap.get(id);
      setCart((prev) => prev.filter((i) => i.id !== id));
      if (existing) {
        onNotify({
          message: `Удалено: ${product?.displayTitle || existing.custom?.name || 'позиция'}`,
          undoItem: existing,
        });
      }
    },
    [cart, productMap, onNotify],
  );

  const handleRestoreCartItem = useCallback(
    (item: CartItem) => {
      setCart((prev) => normalizeCartItems([...prev, item], new Set(productMap.keys())));
    },
    [productMap],
  );

  const handleSaveCar = useCallback(
    (car: GarageCar) => {
      setGarage((prev) => addCarToGarage(prev, car));
      onNotify({ message: `Автомобиль сохранён: ${car.brand} ${car.modelName}` });
    },
    [onNotify],
  );

  const handleRemoveCar = useCallback((id: string) => {
    setGarage((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleSelectActiveCar = useCallback(
    (car: GarageCar) => {
      setGarage((prev) => addCarToGarage(prev, car));
      onNotify({ message: `Активное авто: ${car.brand} ${car.modelName}` });
    },
    [onNotify],
  );

  const handleSaveOrder = useCallback(
    (order: OrderHistoryEntry) => {
      setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)].slice(0, 20));
      onNotify({ message: `Заявка ${order.id} сохранена в историю` });
    },
    [onNotify],
  );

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
      onOpenCartDrawer();
      onNotify({ message: `Позиции из заявки ${order.id} добавлены в список` });
    },
    [productMap, onOpenCartDrawer, onNotify],
  );

  const clearCart = useCallback(() => setCart([]), []);

  return {
    cart,
    garage,
    orders,
    cloudSyncEnabled,
    resetOnLogout,
    clearCart,
    handleAddToCart,
    handleAddToCartWithQty,
    handleAddTecdocPart,
    handleUpdateCartQty,
    handleRemoveCartItem,
    handleRestoreCartItem,
    handleSaveCar,
    handleRemoveCar,
    handleSelectActiveCar,
    handleSaveOrder,
    handleRepeatOrder,
  };
}

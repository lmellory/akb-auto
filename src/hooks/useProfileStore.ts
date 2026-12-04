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
import {
  EMPTY_PROFILE_SNAPSHOT,
  mergeProfileSnapshots,
  reconcileCloudProfile,
  snapshotsEqual,
  type CloudSyncStatus,
  type ProfileSnapshot,
  type ProfileSyncMeta,
} from '../utils/profileSync';
import { partPhotos, tecdocPartCartId, type TecdocRow } from '../utils/tecdoc';

const CART_STORAGE_KEY = 'akb_redesign_cart_v1';
const GARAGE_STORAGE_KEY = 'akb_redesign_garage_v1';
const ORDERS_STORAGE_KEY = 'akb_redesign_orders_v1';
const OWNER_STORAGE_KEY = 'akb_active_owner_v1';
const PROFILE_META_KEY = 'akb_profile_meta_v1';

interface UseProfileStoreArgs {
  dataset: CatalogDataset | null;
  productMap: Map<string, EnrichedProduct>;
  authUser: AuthUser | null;
  authLoading: boolean;
  onNotify: (toast: { message: string; undoItem?: CartItem }) => void;
  onOpenCartDrawer: () => void;
}

function defaultMeta(): ProfileSyncMeta {
  return {
    ownerSub: null,
    baseVersion: 0,
    dirty: false,
    baseSnapshot: EMPTY_PROFILE_SNAPSHOT,
  };
}

function readStoredMeta(): ProfileSyncMeta {
  try {
    const raw = localStorage.getItem(PROFILE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ownerSub: typeof parsed.ownerSub === 'string' && parsed.ownerSub ? parsed.ownerSub : null,
          baseVersion:
            typeof parsed.baseVersion === 'number' && Number.isInteger(parsed.baseVersion) && parsed.baseVersion >= 0
              ? parsed.baseVersion
              : 0,
          dirty: Boolean(parsed.dirty),
          baseSnapshot:
            parsed.baseSnapshot && typeof parsed.baseSnapshot === 'object'
              ? {
                  garage: Array.isArray(parsed.baseSnapshot.garage) ? parsed.baseSnapshot.garage : [],
                  cart: Array.isArray(parsed.baseSnapshot.cart) ? parsed.baseSnapshot.cart : [],
                  orders: Array.isArray(parsed.baseSnapshot.orders) ? parsed.baseSnapshot.orders : [],
                }
              : EMPTY_PROFILE_SNAPSHOT,
        };
      }
    }
    const legacyOwner = localStorage.getItem(OWNER_STORAGE_KEY);
    if (legacyOwner) {
      return {
        ownerSub: legacyOwner,
        baseVersion: 0,
        dirty: false,
        baseSnapshot: EMPTY_PROFILE_SNAPSHOT,
      };
    }
  } catch {
    // ignore invalid metadata in localStorage
  }
  return defaultMeta();
}

function writeStoredMeta(meta: ProfileSyncMeta) {
  try {
    localStorage.setItem(PROFILE_META_KEY, JSON.stringify(meta));
    if (meta.ownerSub) {
      localStorage.setItem(OWNER_STORAGE_KEY, meta.ownerSub);
    } else {
      localStorage.removeItem(OWNER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function clearLocalProfileStorage() {
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem(GARAGE_STORAGE_KEY);
    localStorage.removeItem(ORDERS_STORAGE_KEY);
    localStorage.removeItem(OWNER_STORAGE_KEY);
    localStorage.removeItem(PROFILE_META_KEY);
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
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncEpoch, setSyncEpoch] = useState(0);

  const cloudSyncedUserRef = useRef<string | null>(null);
  const hydratedDatasetRef = useRef<CatalogDataset | null>(null);
  const metaRef = useRef<ProfileSyncMeta>(defaultMeta());
  const latestSnapshotRef = useRef<ProfileSnapshot>(EMPTY_PROFILE_SNAPSHOT);
  const conflictRetriesRef = useRef(0);
  const conflictServerStateRef = useRef<(ProfileSnapshot & { version: number; updatedAt: number | null }) | null>(null);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  latestSnapshotRef.current = { garage, cart, orders };

  const persistMeta = useCallback((nextMeta: ProfileSyncMeta) => {
    metaRef.current = nextMeta;
    writeStoredMeta(nextMeta);
  }, []);

  const markDirty = useCallback(() => {
    conflictRetriesRef.current = 0;
    conflictServerStateRef.current = null;
    if (!metaRef.current.dirty) {
      persistMeta({ ...metaRef.current, dirty: true });
    }
  }, [persistMeta]);

  // Hydrate validated state from localStorage once catalog dataset loads
  useEffect(() => {
    if (!dataset || hydratedDatasetRef.current === dataset) return;
    hydratedDatasetRef.current = dataset;
    const validIds = new Set(dataset.products.map((p) => p.id));

    let nextCart: CartItem[] = [];
    let nextGarage: GarageCar[] = [];
    let nextOrders: OrderHistoryEntry[] = [];

    try {
      nextCart = normalizeCartItems(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]'), validIds);
    } catch {
      nextCart = [];
    }
    try {
      nextGarage = normalizeGarageList(JSON.parse(localStorage.getItem(GARAGE_STORAGE_KEY) || '[]'), dataset.cars);
    } catch {
      nextGarage = [];
    }
    try {
      nextOrders = normalizeOrderHistory(JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]'));
    } catch {
      nextOrders = [];
    }

    const loadedMeta = readStoredMeta();
    metaRef.current = loadedMeta;
    latestSnapshotRef.current = { garage: nextGarage, cart: nextCart, orders: nextOrders };
    setCart(nextCart);
    setGarage(nextGarage);
    setOrders(nextOrders);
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
      const hasOwner = Boolean(localStorage.getItem(OWNER_STORAGE_KEY) || metaRef.current.ownerSub);
      if (hasOwner) {
        setCart([]);
        setGarage([]);
        setOrders([]);
        persistMeta(defaultMeta());
        clearLocalProfileStorage();
        setCloudSyncEnabled(false);
        setSyncStatus('local');
        setSyncError(null);
      }
    } catch {
      // ignore storage errors
    }
  }, [authLoading, authUser, persistMeta]);

  const loadCloudProfile = useCallback(
    async (activeDataset: CatalogDataset, userSub: string) => {
      const validIds = new Set(activeDataset.products.map((p) => p.id));
      setSyncStatus('loading');
      setSyncError(null);

      try {
        const res = await fetch('/api/profile', { credentials: 'same-origin' });
        if (res.status === 401) {
          setCloudSyncEnabled(false);
          cloudSyncedUserRef.current = null;
          setSyncStatus('error');
          setSyncError('Сессия входа истекла — войдите заново через Google.');
          return;
        }
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setCloudSyncEnabled(false);
          cloudSyncedUserRef.current = null;
          setSyncStatus('error');
          setSyncError('Не удалось загрузить профиль из облака. Локальные данные сохранены.');
          onNotifyRef.current({ message: 'Ошибка загрузки облачного профиля' });
          return;
        }
        if (!data?.enabled || !data?.authenticated) {
          setCloudSyncEnabled(false);
          cloudSyncedUserRef.current = null;
          setSyncStatus('local');
          setSyncError(null);
          return;
        }

        const serverSnapshot: ProfileSnapshot = {
          garage: Array.isArray(data.garage) ? data.garage : [],
          cart: Array.isArray(data.cart) ? data.cart : [],
          orders: normalizeOrderHistory(data.orders),
        };
        const serverVersion = typeof data.version === 'number' ? data.version : 0;

        const reconciled = reconcileCloudProfile({
          authSub: userSub,
          prevMeta: metaRef.current,
          local: latestSnapshotRef.current,
          server: serverSnapshot,
          serverVersion,
          validProductIds: validIds,
          cars: activeDataset.cars,
        });

        persistMeta(reconciled.meta);
        latestSnapshotRef.current = reconciled.snapshot;
        setGarage(reconciled.snapshot.garage);
        setCart(reconciled.snapshot.cart);
        setOrders(reconciled.snapshot.orders);

        cloudSyncedUserRef.current = userSub;
        setCloudSyncEnabled(true);
        if (reconciled.needsUpload) {
          setSyncEpoch((v) => v + 1);
        } else {
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(typeof data.updatedAt === 'number' ? data.updatedAt : Date.now());
        }
      } catch {
        setCloudSyncEnabled(false);
        cloudSyncedUserRef.current = null;
        setSyncStatus('error');
        setSyncError('Нет связи с сервером при загрузке профиля.');
        onNotifyRef.current({ message: 'Не удалось загрузить облачный профиль' });
      }
    },
    [persistMeta],
  );

  // Hydrate & reconcile cloud profile when authenticated with Google
  useEffect(() => {
    if (!dataset || !authUser?.sub) return;
    if (cloudSyncedUserRef.current === authUser.sub) return;
    void loadCloudProfile(dataset, authUser.sub);
  }, [dataset, authUser, loadCloudProfile]);

  // Debounced cloud sync to Upstash Redis with optimistic locking & failure reporting
  useEffect(() => {
    if (!dataset || !authUser?.sub || !cloudSyncEnabled) return;
    if (cloudSyncedUserRef.current !== authUser.sub) return;
    if (!metaRef.current.dirty) return;

    const timer = setTimeout(async () => {
      if (!metaRef.current.dirty) return;
      const sentSnapshot: ProfileSnapshot = { garage, cart, orders };
      const expectedVersion = metaRef.current.baseVersion;

      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const res = await fetch('/api/profile', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...sentSnapshot, expectedVersion }),
        });

        if (res.status === 409) {
          const conflictBody = await res.json().catch(() => null);
          const serverRaw = conflictBody?.serverState;
          if (serverRaw && typeof serverRaw.version === 'number') {
            const validIds = new Set(dataset.products.map((p) => p.id));
            const normalizedServer: ProfileSnapshot & { version: number; updatedAt: number | null } = {
              garage: normalizeGarageList(serverRaw.garage, dataset.cars),
              cart: normalizeCartItems(serverRaw.cart, validIds),
              orders: normalizeOrderHistory(serverRaw.orders),
              version: serverRaw.version,
              updatedAt: typeof serverRaw.updatedAt === 'number' ? serverRaw.updatedAt : null,
            };

            if (conflictRetriesRef.current < 1) {
              conflictRetriesRef.current += 1;
              const merged = mergeProfileSnapshots(
                metaRef.current.baseSnapshot,
                latestSnapshotRef.current,
                normalizedServer,
                validIds,
                dataset.cars,
              );
              const needsUpload = !snapshotsEqual(merged, normalizedServer);
              persistMeta({
                ownerSub: authUser.sub,
                baseVersion: normalizedServer.version,
                dirty: needsUpload,
                baseSnapshot: normalizedServer,
              });
              latestSnapshotRef.current = merged;
              setGarage(merged.garage);
              setCart(merged.cart);
              setOrders(merged.orders);
              if (needsUpload) {
                setSyncEpoch((v) => v + 1);
              } else {
                conflictRetriesRef.current = 0;
                setSyncStatus('synced');
                setSyncError(null);
                setLastSyncedAt(normalizedServer.updatedAt ?? Date.now());
              }
              return;
            }

            conflictServerStateRef.current = normalizedServer;
            setSyncStatus('conflict');
            setSyncError('Профиль обновлён на другом устройстве. Выберите вариант синхронизации в кабинете.');
            onNotifyRef.current({ message: 'Конфликт версий профиля — обновите синхронизацию в кабинете' });
            return;
          }

          setSyncStatus('conflict');
          setSyncError('Конфликт версий профиля. Повторите загрузку из облака.');
          onNotifyRef.current({ message: 'Конфликт версий профиля' });
          return;
        }

        if (res.status === 401) {
          setSyncStatus('error');
          setSyncError('Сессия входа истекла — изменения не сохранены в облако.');
          onNotifyRef.current({ message: 'Сессия истекла — войдите снова для сохранения в облако' });
          return;
        }

        if (!res.ok) {
          setSyncStatus('error');
          setSyncError('Сервер отклонил сохранение профиля. Повторите попытку.');
          onNotifyRef.current({ message: 'Не удалось сохранить профиль в облако' });
          return;
        }

        const okData = await res.json().catch(() => null);
        const nextVersion =
          typeof okData?.version === 'number' && okData.version >= 0
            ? okData.version
            : expectedVersion + 1;

        conflictRetriesRef.current = 0;
        conflictServerStateRef.current = null;
        const stillDirty = !snapshotsEqual(latestSnapshotRef.current, sentSnapshot);

        persistMeta({
          ownerSub: authUser.sub,
          baseVersion: nextVersion,
          dirty: stillDirty,
          baseSnapshot: sentSnapshot,
        });

        if (stillDirty) {
          setSyncEpoch((v) => v + 1);
        } else {
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(typeof okData?.updatedAt === 'number' ? okData.updatedAt : Date.now());
        }
      } catch {
        setSyncStatus('error');
        setSyncError('Ошибка сети при сохранении в облако. Данные сохранены локально.');
        onNotifyRef.current({ message: 'Ошибка сети при облачном сохранении профиля' });
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [garage, cart, orders, dataset, authUser, cloudSyncEnabled, syncEpoch, persistMeta]);

  const retryCloudSync = useCallback(() => {
    if (!dataset || !authUser?.sub) return;
    conflictRetriesRef.current = 0;
    if (!cloudSyncEnabled) {
      void loadCloudProfile(dataset, authUser.sub);
      return;
    }
    if (!metaRef.current.dirty) {
      persistMeta({ ...metaRef.current, dirty: true });
    }
    setSyncEpoch((v) => v + 1);
  }, [dataset, authUser, cloudSyncEnabled, loadCloudProfile, persistMeta]);

  const resolveConflictUseCloud = useCallback(async () => {
    if (!dataset || !authUser?.sub) return;
    conflictRetriesRef.current = 0;
    const cachedServer = conflictServerStateRef.current;
    if (cachedServer) {
      conflictServerStateRef.current = null;
      const snapshot: ProfileSnapshot = {
        garage: cachedServer.garage,
        cart: cachedServer.cart,
        orders: cachedServer.orders,
      };
      persistMeta({
        ownerSub: authUser.sub,
        baseVersion: cachedServer.version,
        dirty: false,
        baseSnapshot: snapshot,
      });
      latestSnapshotRef.current = snapshot;
      setGarage(snapshot.garage);
      setCart(snapshot.cart);
      setOrders(snapshot.orders);
      setSyncStatus('synced');
      setSyncError(null);
      setLastSyncedAt(cachedServer.updatedAt ?? Date.now());
      return;
    }
    persistMeta({ ...metaRef.current, dirty: false });
    await loadCloudProfile(dataset, authUser.sub);
  }, [dataset, authUser, loadCloudProfile, persistMeta]);

  const resetOnLogout = useCallback(() => {
    setCloudSyncEnabled(false);
    cloudSyncedUserRef.current = null;
    conflictRetriesRef.current = 0;
    conflictServerStateRef.current = null;
    metaRef.current = defaultMeta();
    latestSnapshotRef.current = EMPTY_PROFILE_SNAPSHOT;
    setCart([]);
    setGarage([]);
    setOrders([]);
    setSyncStatus('local');
    setSyncError(null);
    setLastSyncedAt(null);
    clearLocalProfileStorage();
  }, []);

  const handleAddToCartWithQty = useCallback(
    (product: EnrichedProduct, qty = 1) => {
      markDirty();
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
    [markDirty, onNotify],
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

      markDirty();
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
    [markDirty, onNotify],
  );

  const handleUpdateCartQty = useCallback(
    (id: string, delta: number) => {
      markDirty();
      setCart((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        const nextQty = target.quantity + delta;
        if (nextQty <= 0) return prev.filter((i) => i.id !== id);
        return prev.map((i) => (i.id === id ? { ...i, quantity: Math.min(99, nextQty) } : i));
      });
    },
    [markDirty],
  );

  const handleRemoveCartItem = useCallback(
    (id: string) => {
      const existing = cart.find((i) => i.id === id);
      const product = productMap.get(id);
      markDirty();
      setCart((prev) => prev.filter((i) => i.id !== id));
      if (existing) {
        onNotify({
          message: `Удалено: ${product?.displayTitle || existing.custom?.name || 'позиция'}`,
          undoItem: existing,
        });
      }
    },
    [cart, productMap, markDirty, onNotify],
  );

  const handleRestoreCartItem = useCallback(
    (item: CartItem) => {
      markDirty();
      setCart((prev) => normalizeCartItems([...prev, item], new Set(productMap.keys())));
    },
    [productMap, markDirty],
  );

  const handleSaveCar = useCallback(
    (car: GarageCar) => {
      markDirty();
      setGarage((prev) => addCarToGarage(prev, car));
      onNotify({ message: `Автомобиль сохранён: ${car.brand} ${car.modelName}` });
    },
    [markDirty, onNotify],
  );

  const handleRemoveCar = useCallback(
    (id: string) => {
      markDirty();
      setGarage((prev) => prev.filter((c) => c.id !== id));
    },
    [markDirty],
  );

  const handleSelectActiveCar = useCallback(
    (car: GarageCar) => {
      markDirty();
      setGarage((prev) => addCarToGarage(prev, car));
      onNotify({ message: `Активное авто: ${car.brand} ${car.modelName}` });
    },
    [markDirty, onNotify],
  );

  const handleSaveOrder = useCallback(
    (order: OrderHistoryEntry, clearCurrentCart = false) => {
      markDirty();
      setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)].slice(0, 20));
      if (clearCurrentCart) {
        setCart([]);
      }
      onNotify({
        message:
          order.status === 'received'
            ? `Заявка ${order.id} принята магазином`
            : `Заявка ${order.id} сохранена в историю`,
      });
    },
    [markDirty, onNotify],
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
      markDirty();
      setCart((prev) => normalizeCartItems([...prev, ...restoredItems], validIds));
      onOpenCartDrawer();
      onNotify({ message: `Позиции из заявки ${order.id} добавлены в список` });
    },
    [productMap, markDirty, onOpenCartDrawer, onNotify],
  );

  const clearCart = useCallback(() => {
    markDirty();
    setCart([]);
  }, [markDirty]);

  return {
    cart,
    garage,
    orders,
    cloudSyncEnabled,
    syncStatus,
    syncError,
    lastSyncedAt,
    retryCloudSync,
    resolveConflictUseCloud,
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

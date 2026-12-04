import type {
  CarMake,
  CartItem,
  GarageCar,
  OrderHistoryEntry,
} from '../types/akb';
import {
  normalizeCartItems,
  normalizeGarageList,
  normalizeOrderHistory,
} from './catalogFilter';

export interface ProfileSnapshot {
  garage: GarageCar[];
  cart: CartItem[];
  orders: OrderHistoryEntry[];
}

export interface ProfileSyncMeta {
  ownerSub: string | null;
  baseVersion: number;
  dirty: boolean;
  baseSnapshot: ProfileSnapshot;
}

export type CloudSyncStatus = 'local' | 'loading' | 'syncing' | 'synced' | 'conflict' | 'error';

export const EMPTY_PROFILE_SNAPSHOT: ProfileSnapshot = {
  garage: [],
  cart: [],
  orders: [],
};

function mergeCartLists(
  base: CartItem[],
  local: CartItem[],
  server: CartItem[],
  validProductIds: Set<string>,
): CartItem[] {
  const baseMap = new Map(base.map((item) => [item.id, item]));
  const localMap = new Map(local.map((item) => [item.id, item]));
  const serverMap = new Map(server.map((item) => [item.id, item]));

  const localDeleted = new Set<string>();
  const serverDeleted = new Set<string>();

  for (const id of baseMap.keys()) {
    if (!localMap.has(id)) localDeleted.add(id);
    if (!serverMap.has(id)) serverDeleted.add(id);
  }

  const merged: CartItem[] = [];
  const seen = new Set<string>();

  for (const sItem of server) {
    if (localDeleted.has(sItem.id)) continue;
    seen.add(sItem.id);
    const lItem = localMap.get(sItem.id);
    const bItem = baseMap.get(sItem.id);
    if (lItem && bItem && lItem.quantity !== bItem.quantity && sItem.quantity === bItem.quantity) {
      merged.push(lItem);
    } else if (lItem && !bItem) {
      // Added independently on both devices before syncing: keep combined capped qty or higher value
      merged.push({
        ...sItem,
        quantity: Math.min(99, Math.max(sItem.quantity, lItem.quantity)),
      });
    } else {
      merged.push(sItem);
    }
  }

  for (const lItem of local) {
    if (seen.has(lItem.id) || serverDeleted.has(lItem.id)) continue;
    merged.push(lItem);
  }

  return normalizeCartItems(merged, validProductIds);
}

function mergeGarageLists(
  base: GarageCar[],
  local: GarageCar[],
  server: GarageCar[],
  cars: CarMake[],
): GarageCar[] {
  const baseIds = new Set(base.map((c) => c.id));
  const localIds = new Set(local.map((c) => c.id));
  const serverIds = new Set(server.map((c) => c.id));

  const localDeleted = new Set<string>();
  const serverDeleted = new Set<string>();

  for (const id of baseIds) {
    if (!localIds.has(id)) localDeleted.add(id);
    if (!serverIds.has(id)) serverDeleted.add(id);
  }

  const out: GarageCar[] = [];
  const seen = new Set<string>();

  for (const lCar of local) {
    if (serverDeleted.has(lCar.id)) continue;
    if (!baseIds.has(lCar.id) || lCar.id === local[0]?.id) {
      seen.add(lCar.id);
      out.push(lCar);
    }
  }

  for (const sCar of server) {
    if (localDeleted.has(sCar.id) || seen.has(sCar.id)) continue;
    seen.add(sCar.id);
    out.push(sCar);
  }

  for (const lCar of local) {
    if (serverDeleted.has(lCar.id) || seen.has(lCar.id)) continue;
    seen.add(lCar.id);
    out.push(lCar);
  }

  return normalizeGarageList(out, cars);
}

function mergeOrderLists(
  local: OrderHistoryEntry[],
  server: OrderHistoryEntry[],
): OrderHistoryEntry[] {
  const map = new Map<string, OrderHistoryEntry>();
  for (const entry of [...local, ...server]) {
    const prev = map.get(entry.id);
    if (!prev) {
      map.set(entry.id, entry);
      continue;
    }
    const preferNext =
      (entry.status === 'received' && prev.status !== 'received') ||
      (Boolean(entry.notificationDelivered) && !prev.notificationDelivered);
    if (preferNext) {
      map.set(entry.id, entry);
    }
  }
  return normalizeOrderHistory(
    [...map.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20),
  );
}

export function snapshotsEqual(a: ProfileSnapshot, b: ProfileSnapshot): boolean {
  return (
    JSON.stringify(a.garage) === JSON.stringify(b.garage) &&
    JSON.stringify(a.cart) === JSON.stringify(b.cart) &&
    JSON.stringify(a.orders) === JSON.stringify(b.orders)
  );
}

export function mergeProfileSnapshots(
  base: ProfileSnapshot,
  local: ProfileSnapshot,
  server: ProfileSnapshot,
  validProductIds: Set<string>,
  cars: CarMake[],
): ProfileSnapshot {
  return {
    garage: mergeGarageLists(base.garage, local.garage, server.garage, cars),
    cart: mergeCartLists(base.cart, local.cart, server.cart, validProductIds),
    orders: mergeOrderLists(local.orders, server.orders),
  };
}

export interface ReconcileResult {
  snapshot: ProfileSnapshot;
  needsUpload: boolean;
  meta: ProfileSyncMeta;
}

export function reconcileCloudProfile({
  authSub,
  prevMeta,
  local,
  server,
  serverVersion,
  validProductIds,
  cars,
}: {
  authSub: string;
  prevMeta: ProfileSyncMeta;
  local: ProfileSnapshot;
  server: ProfileSnapshot;
  serverVersion: number;
  validProductIds: Set<string>;
  cars: CarMake[];
}): ReconcileResult {
  const normalizedServer: ProfileSnapshot = {
    garage: normalizeGarageList(server.garage, cars),
    cart: normalizeCartItems(server.cart, validProductIds),
    orders: normalizeOrderHistory(server.orders),
  };

  // Different authenticated user: discard previous owner's local state completely
  if (prevMeta.ownerSub && prevMeta.ownerSub !== authSub) {
    return {
      snapshot: normalizedServer,
      needsUpload: false,
      meta: {
        ownerSub: authSub,
        baseVersion: serverVersion,
        dirty: false,
        baseSnapshot: normalizedServer,
      },
    };
  }

  // Same user without offline/unsaved edits: server state (even empty) is authoritative
  if (prevMeta.ownerSub === authSub && !prevMeta.dirty) {
    return {
      snapshot: normalizedServer,
      needsUpload: false,
      meta: {
        ownerSub: authSub,
        baseVersion: serverVersion,
        dirty: false,
        baseSnapshot: normalizedServer,
      },
    };
  }

  // First login from guest session, or same user with unsaved local edits
  const base = prevMeta.ownerSub === authSub ? prevMeta.baseSnapshot : EMPTY_PROFILE_SNAPSHOT;
  const normalizedLocal: ProfileSnapshot = {
    garage: normalizeGarageList(local.garage, cars),
    cart: normalizeCartItems(local.cart, validProductIds),
    orders: normalizeOrderHistory(local.orders),
  };

  // If server version hasn't moved since our offline edits began, keep our local edits pending upload
  if (
    prevMeta.ownerSub === authSub &&
    prevMeta.dirty &&
    serverVersion === prevMeta.baseVersion
  ) {
    const needsUpload = !snapshotsEqual(normalizedLocal, normalizedServer);
    return {
      snapshot: normalizedLocal,
      needsUpload,
      meta: {
        ownerSub: authSub,
        baseVersion: serverVersion,
        dirty: needsUpload,
        baseSnapshot: normalizedServer,
      },
    };
  }

  const merged = mergeProfileSnapshots(
    base,
    normalizedLocal,
    normalizedServer,
    validProductIds,
    cars,
  );
  const needsUpload = !snapshotsEqual(merged, normalizedServer);

  return {
    snapshot: merged,
    needsUpload,
    meta: {
      ownerSub: authSub,
      baseVersion: serverVersion,
      dirty: needsUpload,
      baseSnapshot: normalizedServer,
    },
  };
}

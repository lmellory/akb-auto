import assert from 'node:assert/strict';
import test from 'node:test';
import type { CarMake, GarageCar } from '../types/akb';
import {
  EMPTY_PROFILE_SNAPSHOT,
  mergeProfileSnapshots,
  reconcileCloudProfile,
  type ProfileSnapshot,
} from './profileSync';

const VALID_IDS = new Set(['p1', 'p2', 'p3']);
const CARS: CarMake[] = [
  {
    name: 'AUDI',
    path: '/tecdoc/makes/audi',
    models: [{ name: '80', path: '/tecdoc/model/1/0/AUDI-80/', years: '1991-1996' }],
  },
  {
    name: 'BMW',
    path: '/tecdoc/makes/bmw',
    models: [{ name: '3', path: '/tecdoc/model/2/0/BMW-3/', years: '2005-2012' }],
  },
];

const audi: GarageCar = {
  id: 'AUDI|/tecdoc/model/1/0/AUDI-80/|1993',
  brand: 'AUDI',
  modelName: '80',
  modelPath: '/tecdoc/model/1/0/AUDI-80/',
  year: '1993',
};

const bmw: GarageCar = {
  id: 'BMW|/tecdoc/model/2/0/BMW-3/|2008',
  brand: 'BMW',
  modelName: '3',
  modelPath: '/tecdoc/model/2/0/BMW-3/',
  year: '2008',
};

test('reconcileCloudProfile clears deleted items when other device emptied cloud state', () => {
  const local: ProfileSnapshot = {
    garage: [audi],
    cart: [{ id: 'p1', quantity: 1 }],
    orders: [],
  };

  const result = reconcileCloudProfile({
    authSub: 'user-1',
    prevMeta: {
      ownerSub: 'user-1',
      baseVersion: 2,
      dirty: false,
      baseSnapshot: local,
    },
    local,
    server: EMPTY_PROFILE_SNAPSHOT,
    serverVersion: 3,
    validProductIds: VALID_IDS,
    cars: CARS,
  });

  assert.equal(result.needsUpload, false);
  assert.deepEqual(result.snapshot.garage, []);
  assert.deepEqual(result.snapshot.cart, []);
  assert.equal(result.meta.baseVersion, 3);
  assert.equal(result.meta.dirty, false);
});

test('mergeProfileSnapshots keeps new local additions without resurrecting remotely deleted items', () => {
  const base: ProfileSnapshot = {
    garage: [audi, bmw],
    cart: [
      { id: 'p1', quantity: 1 },
      { id: 'p2', quantity: 1 },
    ],
    orders: [],
  };
  const server: ProfileSnapshot = {
    garage: [audi],
    cart: [{ id: 'p1', quantity: 1 }],
    orders: [],
  };
  const local: ProfileSnapshot = {
    garage: [audi, bmw],
    cart: [
      { id: 'p1', quantity: 1 },
      { id: 'p2', quantity: 1 },
      { id: 'p3', quantity: 2 },
    ],
    orders: [],
  };

  const merged = mergeProfileSnapshots(base, local, server, VALID_IDS, CARS);
  assert.deepEqual(
    merged.garage.map((c) => c.brand),
    ['AUDI'],
  );
  assert.deepEqual(merged.cart, [
    { id: 'p1', quantity: 1 },
    { id: 'p3', quantity: 2 },
  ]);
});

test('mergeProfileSnapshots respects local deletion when server updated a different item', () => {
  const base: ProfileSnapshot = {
    garage: [audi],
    cart: [
      { id: 'p1', quantity: 1 },
      { id: 'p2', quantity: 1 },
    ],
    orders: [],
  };
  const server: ProfileSnapshot = {
    garage: [audi],
    cart: [
      { id: 'p1', quantity: 1 },
      { id: 'p2', quantity: 1 },
      { id: 'p3', quantity: 1 },
    ],
    orders: [],
  };
  const local: ProfileSnapshot = {
    garage: [],
    cart: [{ id: 'p2', quantity: 1 }],
    orders: [],
  };

  const merged = mergeProfileSnapshots(base, local, server, VALID_IDS, CARS);
  assert.deepEqual(merged.garage, []);
  assert.deepEqual(merged.cart, [
    { id: 'p2', quantity: 1 },
    { id: 'p3', quantity: 1 },
  ]);
});

test('reconcileCloudProfile discards previous account data on account switch and merges guest cart', () => {
  const prevUserLocal: ProfileSnapshot = {
    garage: [audi],
    cart: [{ id: 'p1', quantity: 3 }],
    orders: [],
  };

  const switched = reconcileCloudProfile({
    authSub: 'user-2',
    prevMeta: {
      ownerSub: 'user-1',
      baseVersion: 4,
      dirty: true,
      baseSnapshot: EMPTY_PROFILE_SNAPSHOT,
    },
    local: prevUserLocal,
    server: EMPTY_PROFILE_SNAPSHOT,
    serverVersion: 0,
    validProductIds: VALID_IDS,
    cars: CARS,
  });

  assert.equal(switched.needsUpload, false);
  assert.deepEqual(switched.snapshot.cart, []);
  assert.equal(switched.meta.ownerSub, 'user-2');

  const guestLogin = reconcileCloudProfile({
    authSub: 'user-2',
    prevMeta: {
      ownerSub: null,
      baseVersion: 0,
      dirty: true,
      baseSnapshot: EMPTY_PROFILE_SNAPSHOT,
    },
    local: { garage: [], cart: [{ id: 'p2', quantity: 1 }], orders: [] },
    server: { garage: [bmw], cart: [{ id: 'p1', quantity: 1 }], orders: [] },
    serverVersion: 2,
    validProductIds: VALID_IDS,
    cars: CARS,
  });

  assert.equal(guestLogin.needsUpload, true);
  assert.deepEqual(guestLogin.snapshot.cart, [
    { id: 'p1', quantity: 1 },
    { id: 'p2', quantity: 1 },
  ]);
  assert.deepEqual(
    guestLogin.snapshot.garage.map((c) => c.brand),
    ['BMW'],
  );
});
